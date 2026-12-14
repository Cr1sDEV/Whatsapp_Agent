import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { MessageRecord } from "@/lib/db/types";
import { simulatorMessageSchema } from "@/lib/validation";
import { generateStoreReply } from "@/lib/agent/engine";

type RouteContext = { params: Promise<{ storeId: string }> };

const SIMULATOR_PHONE = "simulator-local";

function serializeMessage(m: MessageRecord) {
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

export async function GET(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    const db = getDb();
    const store = await db.getStoreById(storeId);
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const { messages } = await db.getConversationWithMessages(
      storeId,
      SIMULATOR_PHONE,
      "simulator",
      50,
    );

    return NextResponse.json({
      messages: messages.map(serializeMessage),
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
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const startedAt = Date.now();
  try {
    const { storeId } = await context.params;
    const db = getDb();
    const store = await db.getStoreById(storeId);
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

    const conversation = await db.upsertConversation({
      storeId,
      customerPhone: SIMULATOR_PHONE,
      customerName: parsed.data.customerName ?? "Cliente de prueba",
      channel: "simulator",
    });

    const previousMessages = await db.listConversationMessages(
      storeId,
      conversation.id,
      16,
    );

    const userMsg = await db.appendMessage({
      storeId,
      conversationId: conversation.id,
      role: "user",
      content: parsed.data.message,
    });

    const agentResult = await generateStoreReply({
      store,
      conversationHistory: previousMessages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      userMessage: parsed.data.message,
    });

    const assistantMsg = await db.appendMessage({
      storeId,
      conversationId: conversation.id,
      role: "assistant",
      content: agentResult.reply,
      providerUsed: agentResult.providerUsed,
      toolsUsedJson: JSON.stringify(agentResult.toolsUsed),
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

export async function DELETE(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    await getDb().clearConversationMessages(
      storeId,
      SIMULATOR_PHONE,
      "simulator",
    );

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
