import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createProductSchema } from "@/lib/validation";
import { normalizeText } from "@/lib/format";

type RouteContext = { params: Promise<{ storeId: string }> };

function serializeProduct(
  product: {
    id: string;
    storeId: string;
    name: string;
    category: string;
    description: string;
    basePriceCents: number;
    imageUrl: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    variants: Array<{
      id: string;
      productId: string;
      storeId: string;
      sku: string;
      label: string;
      attributesJson: string;
      priceCents: number;
      stock: number;
      active: boolean;
    }>;
  },
) {
  return {
    ...product,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    variants: product.variants.map((v) => {
      let attributes: Record<string, string> = {};
      try {
        attributes = JSON.parse(v.attributesJson) as Record<string, string>;
      } catch {
        attributes = {};
      }
      return {
        id: v.id,
        sku: v.sku,
        label: v.label,
        attributes,
        priceCents: v.priceCents,
        stock: v.stock,
        active: v.active,
      };
    }),
  };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const url = new URL(request.url);
    const q = normalizeText(url.searchParams.get("q") ?? "");
    const category = normalizeText(url.searchParams.get("category") ?? "");
    const inStockParam = url.searchParams.get("inStock");

    const products = await prisma.product.findMany({
      where: { storeId },
      include: {
        variants: {
          orderBy: [{ priceCents: "asc" }, { label: "asc" }],
        },
      },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });

    const filtered = products.filter((p) => {
      if (category && normalizeText(p.category) !== category) {
        return false;
      }
      if (inStockParam === "true") {
        const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
        if (totalStock <= 0) return false;
      }
      if (inStockParam === "false") {
        const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
        if (totalStock > 0) return false;
      }
      if (q) {
        const haystack = normalizeText(
          [
            p.name,
            p.category,
            p.description,
            ...p.variants.map((v) => `${v.sku} ${v.label}`),
          ].join(" "),
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json({
      products: filtered.map(serializeProduct),
    });
  } catch (err) {
    console.error(
      "[GET /api/stores/:id/products]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudieron obtener los productos" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { storeId } = await context.params;
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
    }

    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de producto inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const skus = d.variants.map((v) => v.sku.toUpperCase());
    if (new Set(skus).size !== skus.length) {
      return NextResponse.json(
        { error: "Los SKUs dentro del producto no pueden repetirse" },
        { status: 400 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      return tx.product.create({
        data: {
          storeId,
          name: d.name,
          category: d.category,
          description: d.description,
          basePriceCents: d.basePriceCents,
          imageUrl: d.imageUrl ?? null,
          active: d.active,
          variants: {
            create: d.variants.map((v) => ({
              storeId,
              sku: v.sku.toUpperCase(),
              label: v.label,
              attributesJson: JSON.stringify(v.attributes ?? {}),
              priceCents: v.priceCents,
              stock: v.stock,
              active: v.active,
            })),
          },
        },
        include: {
          variants: {
            orderBy: [{ priceCents: "asc" }, { label: "asc" }],
          },
        },
      });
    });

    return NextResponse.json(
      { product: serializeProduct(created) },
      { status: 201 },
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe una variante con ese SKU en esta tienda" },
        { status: 409 },
      );
    }
    console.error(
      "[POST /api/stores/:id/products]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo crear el producto" },
      { status: 500 },
    );
  }
}
