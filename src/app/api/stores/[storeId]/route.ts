import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateStoreSchema } from "@/lib/validation";
import { serializeStore } from "@/lib/redaction";

type RouteContext = { params: Promise<{ storeId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      include: {
        _count: {
          select: { products: true, conversations: true },
        },
      },
    });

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
  try {
    const { storeId } = await context.params;
    const existing = await prisma.store.findUnique({ where: { id: storeId } });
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
    const updateData: Record<string, unknown> = {};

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

    const aiKeysSharedUpdate: Record<string, string | null> = {};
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

    const updated = await prisma.store.update({
      where: { id: storeId },
      data: updateData,
      include: {
        _count: {
          select: { products: true, conversations: true },
        },
      },
    });

    if (
      d.applyAiKeysToAllStores &&
      Object.keys(aiKeysSharedUpdate).length > 0
    ) {
      await prisma.store.updateMany({
        where: { id: { not: storeId } },
        data: aiKeysSharedUpdate,
      });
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

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const deleted = await prisma.store.deleteMany({
      where: { id: storeId },
    });

    if (deleted.count === 0) {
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
