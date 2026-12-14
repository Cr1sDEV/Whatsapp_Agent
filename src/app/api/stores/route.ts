import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { DuplicateSlugError } from "@/lib/db/types";
import { createStoreSchema } from "@/lib/validation";
import { generateVerifyToken, slugify } from "@/lib/format";
import { serializeStore } from "@/lib/redaction";

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const db = getDb();
    const stores = await db.listStores();

    return NextResponse.json({
      stores: stores.map(serializeStore),
      storageBackend: db.backend,
      providersConfigured: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        local: true,
      },
    });
  } catch (err) {
    console.error("[GET /api/stores]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "No se pudieron obtener las tiendas" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
    }

    const parsed = createStoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de tienda inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const db = getDb();
    const data = parsed.data;
    const baseSlug = data.slug || slugify(data.name) || "tienda";
    const candidateSlug = data.slug
      ? data.slug
      : await db.findUniqueSlug(baseSlug);

    const store = await db.createStore({
      name: data.name,
      slug: candidateSlug,
      description: data.description,
      currency: data.currency,
      locale: data.locale,
      businessHours: data.businessHours,
      shippingInfo: data.shippingInfo,
      paymentInfo: data.paymentInfo,
      tonePrompt: data.tonePrompt,
      aiProvider: data.aiProvider,
      aiModel: data.aiModel,
      whatsappVerifyToken: generateVerifyToken(candidateSlug),
    });

    return NextResponse.json({ store: serializeStore(store) }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateSlugError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("[POST /api/stores]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "No se pudo crear la tienda" },
      { status: 500 },
    );
  }
}
