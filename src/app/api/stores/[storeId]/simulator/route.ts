import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { simulatorMessageSchema } from "@/lib/validation";
import { generateStoreReply } from "@/lib/agent/engine";

type RouteContext = { params: Promise<{ storeId: string }> };

const SIMULATOR_PHONE = "simulator-local";

function serializeMessage(m: {
  id: string;
  role: string;
  content: string;
  providerUsed: string | null;
  toolsUsedJson: string | null;
  createdAt: Date;
}) {
  let toolsUsed: string[] = [];
  if (m.toolsUsedJson) {
    try {
      const parsed = JSON.parse(m.toolsUsedJson) as unknown;
      if (Array.isArray(parsed)) {
        toolsUsed = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      toolsUsed = [];
    }
  }
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    providerUsed: m.providerUsed,
    toolsUsed,
    createdAt: m.createdAt.toISOString(),
  };
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        storeId_customerPhone_channel: {
          storeId,
          customerPhone: SIMULATOR_PHONE,
          channel: "simulator",
        },
      },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          take: 50,
        },
      },
    });

    return NextResponse.json({
      messages: (conversation?.messages ?? []).map(serializeMessage),
    });
  } catch (err) {
    console.error(
      "[GET /api/stores/:id/simulator]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo cargar el historial del simulador" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const startedAt = Date.now();
  try {
    const { storeId } = await context.params;
    const store = await prisma.store.findUnique({ where: { id: storeId } });
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
    }

    const parsed = simulatorMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Mensaje inválido",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const conversation = await prisma.conversation.upsert({
      where: {
        storeId_customerPhone_channel: {
          storeId,
          customerPhone: SIMULATOR_PHONE,
          channel: "simulator",
        },
      },
      update: {
        customerName: parsed.data.customerName ?? "Cliente de prueba",
      },
      create: {
        storeId,
        customerPhone: SIMULATOR_PHONE,
        customerName: parsed.data.customerName ?? "Cliente de prueba",
        channel: "simulator",
      },
    });

    const previousMessages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "asc" },
      take: 16,
    });

    const userMsg = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        storeId,
        role: "user",
        content: parsed.data.message,
      },
    });

    const agentResult = await generateStoreReply({
      store,
      conversationHistory: previousMessages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      userMessage: parsed.data.message,
    });

    const assistantMsg = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        storeId,
        role: "assistant",
        content: agentResult.reply,
        providerUsed: agentResult.providerUsed,
        toolsUsedJson: JSON.stringify(agentResult.toolsUsed),
      },
    });

    return NextResponse.json({
      userMessage: serializeMessage(userMsg),
      assistantMessage: serializeMessage(assistantMsg),
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    console.error(
      "[POST /api/stores/:id/simulator]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo procesar la consulta en el simulador" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const conversation = await prisma.conversation.findUnique({
      where: {
        storeId_customerPhone_channel: {
          storeId,
          customerPhone: SIMULATOR_PHONE,
          channel: "simulator",
        },
      },
      select: { id: true },
    });

    if (conversation) {
      await prisma.message.deleteMany({
        where: { conversationId: conversation.id, storeId },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      "[DELETE /api/stores/:id/simulator]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo reiniciar la conversación" },
      { status: 500 },
    );
  }
}
