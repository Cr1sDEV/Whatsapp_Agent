import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { DuplicateSkuError } from "@/lib/db/types";
import { updateProductSchema } from "@/lib/validation";

type RouteContext = {
  params: Promise<{ storeId: string; productId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId, productId } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
    }

    const parsed = updateProductSchema.safeParse(body);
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
    if (d.variants) {
      const skus = d.variants.map((v) => v.sku.toUpperCase());
      if (new Set(skus).size !== skus.length) {
        return NextResponse.json(
          { error: "Los SKUs dentro del producto no pueden repetirse" },
          { status: 400 },
        );
      }
    }

    const updated = await getDb().updateProduct(storeId, productId, {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.basePriceCents !== undefined
        ? { basePriceCents: d.basePriceCents }
        : {}),
      ...(d.imageUrl !== undefined ? { imageUrl: d.imageUrl } : {}),
      ...(d.active !== undefined ? { active: d.active } : {}),
      ...(d.variants
        ? {
            variants: d.variants.map((v) => ({
              sku: v.sku.toUpperCase(),
              label: v.label,
              attributesJson: JSON.stringify(v.attributes ?? {}),
              priceCents: v.priceCents,
              stock: v.stock,
              active: v.active,
            })),
          }
        : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Producto no encontrado en esta tienda" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      product: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        variants: updated.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          label: v.label,
          attributes: (() => {
            try {
              return JSON.parse(v.attributesJson) as Record<string, string>;
            } catch {
              return {};
            }
          })(),
          priceCents: v.priceCents,
          stock: v.stock,
          active: v.active,
        })),
      },
    });
  } catch (err) {
    if (err instanceof DuplicateSkuError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error(
      "[PATCH /api/stores/:id/products/:pid]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo actualizar el producto" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { storeId, productId } = await context.params;
    const deleted = await getDb().deleteProduct(storeId, productId);

    if (!deleted) {
      return NextResponse.json(
        { error: "Producto no encontrado en esta tienda" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      "[DELETE /api/stores/:id/products/:pid]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "No se pudo eliminar el producto" },
      { status: 500 },
    );
  }
}
