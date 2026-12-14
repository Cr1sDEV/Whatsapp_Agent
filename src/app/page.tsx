import { prisma } from "@/lib/prisma";
import { serializeStore } from "@/lib/redaction";
import { MostradorApp } from "@/components/MostradorApp";
import type { ProductItem } from "@/types/mostrador";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  const firstStore = stores[0] ?? null;

  const rawProducts = firstStore
    ? await prisma.product.findMany({
        where: { storeId: firstStore.id },
        include: {
          variants: {
            orderBy: [{ priceCents: "asc" }, { label: "asc" }],
          },
        },
        orderBy: [{ category: "asc" }, { name: "asc" }],
      })
    : [];

  const initialProducts: ProductItem[] = rawProducts.map((p) => ({
    id: p.id,
    storeId: p.storeId,
    name: p.name,
    category: p.category,
    description: p.description,
    basePriceCents: p.basePriceCents,
    imageUrl: p.imageUrl,
    active: p.active,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    variants: p.variants.map((v) => {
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
  }));

  return (
    <MostradorApp
      initialStores={stores.map(serializeStore)}
      initialProducts={initialProducts}
      providersConfigured={{
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        local: true,
      }}
    />
  );
}
