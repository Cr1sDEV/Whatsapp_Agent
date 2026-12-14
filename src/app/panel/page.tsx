import { getDb } from "@/lib/db";
import { redirect } from "next/navigation";
import { adminContext, isAdmin } from "@/lib/admin/session";
import { serializeStore } from "@/lib/redaction";
import { MostradorApp } from "@/components/MostradorApp";
import type { ProductItem } from "@/types/mostrador";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Panel de tiendas | Mostrador",
  robots: { index: false, follow: false },
};

export default async function PanelPage() {
  if (!await isAdmin(await adminContext())) redirect("/acceso");
  const db = getDb();
  const stores = await db.listStores();
  const firstStore = stores[0] ?? null;

  const rawProducts = firstStore ? await db.listProducts(firstStore.id) : [];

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
      storageBackend={db.backend}
      providersConfigured={{
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        local: true,
      }}
    />
  );
}
