import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createStoreSchema } from "@/lib/validation";
import { generateVerifyToken, slugify } from "@/lib/format";
import { serializeStore } from "@/lib/redaction";

export async function GET() {
  try {
    const stores = await prisma.store.findMany({
      include: {
        _count: {
          select: {
            products: true,
            conversations: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      stores: stores.map(serializeStore),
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

    const data = parsed.data;
    const baseSlug = data.slug || slugify(data.name) || "tienda";
    let candidateSlug = baseSlug;
    let suffix = 2;

    while (
      await prisma.store.findUnique({
        where: { slug: candidateSlug },
        select: { id: true },
      })
    ) {
      candidateSlug = `${baseSlug}-${suffix++}`;
    }

    const store = await prisma.store.create({
      data: {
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
        active: true,
      },
      include: {
        _count: {
          select: {
            products: true,
            conversations: true,
          },
        },
      },
    });

    return NextResponse.json({ store: serializeStore(store) }, { status: 201 });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe una tienda con ese slug" },
        { status: 409 },
      );
    }
    console.error("[POST /api/stores]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "No se pudo crear la tienda" },
      { status: 500 },
    );
  }
}
