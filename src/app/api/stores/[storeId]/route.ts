import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { UpdateStoreInput } from "@/lib/db/types";
import { updateStoreSchema } from "@/lib/validation";
import { serializeStore } from "@/lib/redaction";

type RouteContext = { params: Promise<{ storeId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    const store = await getDb().getStoreById(storeId);

    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    return NextResponse.json({ store: serializeStore(store) });
  } catch (err) {
    console.error(
      "[GET /api/stores/:id]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo obtener la tienda" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    const db = getDb();
    const existing = await db.getStoreById(storeId);
    if (!existing) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
    }

    const parsed = updateStoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de actualización inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const updateData: UpdateStoreInput = {};

    if (d.name !== undefined) updateData.name = d.name;
    if (d.description !== undefined) updateData.description = d.description;
    if (d.currency !== undefined) updateData.currency = d.currency;
    if (d.locale !== undefined) updateData.locale = d.locale;
    if (d.businessHours !== undefined) updateData.businessHours = d.businessHours;
    if (d.shippingInfo !== undefined) updateData.shippingInfo = d.shippingInfo;
    if (d.paymentInfo !== undefined) updateData.paymentInfo = d.paymentInfo;
    if (d.tonePrompt !== undefined) updateData.tonePrompt = d.tonePrompt;
    if (d.aiProvider !== undefined) updateData.aiProvider = d.aiProvider;
    if (d.aiModel !== undefined) updateData.aiModel = d.aiModel;
    if (d.whatsappPhoneNumberId !== undefined) {
      updateData.whatsappPhoneNumberId = d.whatsappPhoneNumberId || null;
    }
    if (d.whatsappVerifyToken !== undefined) {
      updateData.whatsappVerifyToken = d.whatsappVerifyToken;
    }
    if (d.active !== undefined) updateData.active = d.active;

    if (d.clearWhatsappAccessToken) {
      updateData.whatsappAccessToken = null;
    } else if (d.whatsappAccessToken && d.whatsappAccessToken.length > 0) {
      updateData.whatsappAccessToken = d.whatsappAccessToken;
    }

    if (d.clearWhatsappAppSecret) {
      updateData.whatsappAppSecret = null;
    } else if (d.whatsappAppSecret && d.whatsappAppSecret.length > 0) {
      updateData.whatsappAppSecret = d.whatsappAppSecret;
    }

    const aiKeysSharedUpdate: {
      geminiApiKey?: string | null;
      openaiApiKey?: string | null;
    } = {};

    if (d.clearGeminiApiKey) {
      updateData.geminiApiKey = null;
      aiKeysSharedUpdate.geminiApiKey = null;
    } else if (d.geminiApiKey && d.geminiApiKey.length > 0) {
      updateData.geminiApiKey = d.geminiApiKey;
      aiKeysSharedUpdate.geminiApiKey = d.geminiApiKey;
    }

    if (d.clearOpenaiApiKey) {
      updateData.openaiApiKey = null;
      aiKeysSharedUpdate.openaiApiKey = null;
    } else if (d.openaiApiKey && d.openaiApiKey.length > 0) {
      updateData.openaiApiKey = d.openaiApiKey;
      aiKeysSharedUpdate.openaiApiKey = d.openaiApiKey;
    }

    const updated = await db.updateStore(
      storeId,
      updateData,
      d.applyAiKeysToAllStores && Object.keys(aiKeysSharedUpdate).length > 0
        ? aiKeysSharedUpdate
        : undefined,
    );

    if (!updated) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    return NextResponse.json({ store: serializeStore(updated) });
  } catch (err) {
    console.error(
      "[PATCH /api/stores/:id]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo actualizar la tienda" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    const deleted = await getDb().deleteStore(storeId);

    if (!deleted) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      "[DELETE /api/stores/:id]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo eliminar la tienda" },
      { status: 500 },
    );
  }
}
