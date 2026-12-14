import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { updateProductSchema } from "@/lib/validation";

type RouteContext = {
  params: Promise<{ storeId: string; productId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { storeId, productId } = await context.params;
    const existing = await prisma.product.findFirst({
      where: { id: productId, storeId },
      include: { variants: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Producto no encontrado en esta tienda" },
        { status: 404 },
      );
    }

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

    const updated = await prisma.$transaction(async (tx) => {
      if (d.variants) {
        await tx.productVariant.deleteMany({
          where: { productId: existing.id, storeId },
        });
      }

      return tx.product.update({
        where: { id: existing.id },
        data: {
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
              }
            : {}),
        },
        include: {
          variants: {
            orderBy: [{ priceCents: "asc" }, { label: "asc" }],
          },
        },
      });
    });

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
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe otra variante con ese SKU en esta tienda" },
        { status: 409 },
      );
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

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { storeId, productId } = await context.params;
    const deleted = await prisma.product.deleteMany({
      where: { id: productId, storeId },
    });

    if (deleted.count === 0) {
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
