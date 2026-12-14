import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateStoreReply } from "@/lib/agent/engine";
import {
  extractIncomingTextMessages,
  safeEqualToken,
  sendWhatsAppTextMessage,
  verifyWebhookSignature,
} from "@/lib/whatsapp/cloud-api";

type RouteContext = { params: Promise<{ storeSlug: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { storeSlug } = await context.params;
    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
      select: { id: true, whatsappVerifyToken: true, active: true },
    });

    if (!store || !store.active) {
      return new Response("Store not found", { status: 404 });
    }

    const url = new URL(request.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    if (
      mode === "subscribe" &&
      challenge &&
      safeEqualToken(token, store.whatsappVerifyToken)
    ) {
      return new Response(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    return new Response("Forbidden", { status: 403 });
  } catch (err) {
    console.error(
      "[GET /api/webhooks/whatsapp/:slug]",
      err instanceof Error ? err.message : err,
    );
    return new Response("Internal error", { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { storeSlug } = await context.params;
    const rawBody = await request.text();

    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
    });

    if (!store || !store.active) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    if (store.whatsappAppSecret) {
      const signature = request.headers.get("x-hub-signature-256");
      const valid = verifyWebhookSignature(
        rawBody,
        signature,
        store.whatsappAppSecret,
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Firma de webhook inválida" },
          { status: 401 },
        );
      }
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
    }

    const incomingMessages = extractIncomingTextMessages(payload);
    let processedCount = 0;
    let skippedDuplicates = 0;

    for (const incoming of incomingMessages) {
      // Idempotencia estricta por (storeId, externalMessageId / wamid)
      const duplicate = await prisma.message.findUnique({
        where: {
          storeId_externalMessageId: {
            storeId: store.id,
            externalMessageId: incoming.wamid,
          },
        },
        select: { id: true },
      });

      if (duplicate) {
        skippedDuplicates += 1;
        continue;
      }

      const conversation = await prisma.conversation.upsert({
        where: {
          storeId_customerPhone_channel: {
            storeId: store.id,
            customerPhone: incoming.from,
            channel: "whatsapp",
          },
        },
        update: {
          ...(incoming.contactName ? { customerName: incoming.contactName } : {}),
        },
        create: {
          storeId: store.id,
          customerPhone: incoming.from,
          customerName: incoming.contactName ?? null,
          channel: "whatsapp",
        },
      });

      const history = await prisma.message.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: "asc" },
        take: 16,
      });

      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          storeId: store.id,
          role: "user",
          content: incoming.text,
          externalMessageId: incoming.wamid,
        },
      });

      const agentResult = await generateStoreReply({
        store,
        conversationHistory: history.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        })),
        userMessage: incoming.text,
      });

      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          storeId: store.id,
          role: "assistant",
          content: agentResult.reply,
          providerUsed: agentResult.providerUsed,
          toolsUsedJson: JSON.stringify(agentResult.toolsUsed),
        },
      });

      if (store.whatsappPhoneNumberId && store.whatsappAccessToken) {
        await sendWhatsAppTextMessage({
          phoneNumberId: store.whatsappPhoneNumberId,
          accessToken: store.whatsappAccessToken,
          to: incoming.from,
          body: agentResult.reply,
        });
      }

      processedCount += 1;
    }

    return NextResponse.json({
      ok: true,
      processed: processedCount,
      skippedDuplicates,
    });
  } catch (err) {
    console.error(
      "[POST /api/webhooks/whatsapp/:slug]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "Error procesando webhook de WhatsApp" },
      { status: 500 },
    );
  }
}
