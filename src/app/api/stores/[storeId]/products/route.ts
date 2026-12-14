import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { DuplicateSkuError, type ProductRecord } from "@/lib/db/types";
import { createProductSchema } from "@/lib/validation";
import { normalizeText } from "@/lib/format";

type RouteContext = { params: Promise<{ storeId: string }> };

function serializeProduct(product: ProductRecord) {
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
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId } = await context.params;
    const db = getDb();
    const store = await db.getStoreById(storeId);
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const url = new URL(request.url);
    const q = normalizeText(url.searchParams.get("q") ?? "");
    const category = normalizeText(url.searchParams.get("category") ?? "");
    const inStockParam = url.searchParams.get("inStock");

    const products = await db.listProducts(storeId);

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
  const denied = await requireAdmin(request);
  if (denied) return denied;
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

    const created = await db.createProduct(storeId, {
      name: d.name,
      category: d.category,
      description: d.description,
      basePriceCents: d.basePriceCents,
      imageUrl: d.imageUrl ?? null,
      active: d.active,
      variants: d.variants.map((v) => ({
        sku: v.sku.toUpperCase(),
        label: v.label,
        attributesJson: JSON.stringify(v.attributes ?? {}),
        priceCents: v.priceCents,
        stock: v.stock,
        active: v.active,
      })),
    });

    return NextResponse.json(
      { product: serializeProduct(created) },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DuplicateSkuError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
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
