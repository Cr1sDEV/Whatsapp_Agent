import { prisma } from "@/lib/prisma";
import { formatPriceCents, normalizeText } from "@/lib/format";

export interface VariantDTO {
  id: string;
  sku: string;
  label: string;
  attributes: Record<string, string>;
  priceCents: number;
  priceFormatted: string;
  stock: number;
  active: boolean;
}

export interface ProductCatalogItem {
  id: string;
  name: string;
  category: string;
  description: string;
  basePriceCents: number;
  basePriceFormatted: string;
  totalStock: number;
  variants: VariantDTO[];
}

function safeParseAttributes(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") out[k] = v;
      }
      return out;
    }
  } catch {
    // ignore malformed json
  }
  return {};
}

export async function searchCatalog(
  storeId: string,
  params: {
    query?: string;
    category?: string;
    inStockOnly?: boolean;
    maxPriceCents?: number;
  },
): Promise<{
  storeCurrency: string;
  items: ProductCatalogItem[];
  totalMatched: number;
}> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { currency: true, locale: true },
  });
  const currency = store?.currency ?? "ARS";
  const locale = store?.locale ?? "es-AR";

  const products = await prisma.product.findMany({
    where: {
      storeId,
      active: true,
    },
    include: {
      variants: {
        where: { active: true },
        orderBy: [{ priceCents: "asc" }, { label: "asc" }],
      },
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const normQuery = params.query ? normalizeText(params.query) : "";
  const queryTokens = normQuery
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const normCategory = params.category ? normalizeText(params.category) : "";

  const matched = products
    .map((product) => {
      const variants: VariantDTO[] = product.variants
        .filter((v) =>
          typeof params.maxPriceCents === "number"
            ? v.priceCents <= params.maxPriceCents
            : true,
        )
        .filter((v) => (params.inStockOnly ? v.stock > 0 : true))
        .map((v) => ({
          id: v.id,
          sku: v.sku,
          label: v.label,
          attributes: safeParseAttributes(v.attributesJson),
          priceCents: v.priceCents,
          priceFormatted: formatPriceCents(v.priceCents, locale, currency),
          stock: v.stock,
          active: v.active,
        }));

      const totalStock = variants.reduce((acc, v) => acc + v.stock, 0);
      return {
        id: product.id,
        name: product.name,
        category: product.category,
        description: product.description,
        basePriceCents: product.basePriceCents,
        basePriceFormatted: formatPriceCents(
          product.basePriceCents,
          locale,
          currency,
        ),
        totalStock,
        variants,
      };
    })
    .filter((item) => {
      if (params.inStockOnly && item.totalStock <= 0) return false;
      if (
        typeof params.maxPriceCents === "number" &&
        item.variants.length === 0 &&
        item.basePriceCents > params.maxPriceCents
      ) {
        return false;
      }
      if (normCategory) {
        const itemCat = normalizeText(item.category);
        if (!itemCat.includes(normCategory) && !normCategory.includes(itemCat)) {
          return false;
        }
      }
      if (queryTokens.length > 0) {
        const haystack = normalizeText(
          [
            item.name,
            item.category,
            item.description,
            ...item.variants.map(
              (v) =>
                `${v.sku} ${v.label} ${Object.values(v.attributes).join(" ")}`,
            ),
          ].join(" "),
        );
        return queryTokens.every((tok) => haystack.includes(tok));
      }
      return true;
    });

  return {
    storeCurrency: currency,
    items: matched.slice(0, 12),
    totalMatched: matched.length,
  };
}

export async function getProductDetails(
  storeId: string,
  params: { productIdOrSku: string },
): Promise<{
  found: boolean;
  product?: ProductCatalogItem;
}> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { currency: true, locale: true },
  });
  const currency = store?.currency ?? "ARS";
  const locale = store?.locale ?? "es-AR";
  const needle = params.productIdOrSku.trim();
  const normNeedle = normalizeText(needle);

  const products = await prisma.product.findMany({
    where: { storeId, active: true },
    include: {
      variants: {
        where: { active: true },
        orderBy: [{ priceCents: "asc" }, { label: "asc" }],
      },
    },
  });

  const found = products.find(
    (p) =>
      p.id === needle ||
      normalizeText(p.name) === normNeedle ||
      normalizeText(p.name).includes(normNeedle) ||
      p.variants.some((v) => normalizeText(v.sku) === normNeedle),
  );

  if (!found) {
    return { found: false };
  }

  const variants: VariantDTO[] = found.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    label: v.label,
    attributes: safeParseAttributes(v.attributesJson),
    priceCents: v.priceCents,
    priceFormatted: formatPriceCents(v.priceCents, locale, currency),
    stock: v.stock,
    active: v.active,
  }));

  return {
    found: true,
    product: {
      id: found.id,
      name: found.name,
      category: found.category,
      description: found.description,
      basePriceCents: found.basePriceCents,
      basePriceFormatted: formatPriceCents(
        found.basePriceCents,
        locale,
        currency,
      ),
      totalStock: variants.reduce((acc, v) => acc + v.stock, 0),
      variants,
    },
  };
}

export async function listCategories(storeId: string): Promise<{
  categories: Array<{
    category: string;
    productCount: number;
    inStockProducts: number;
    minPriceFormatted: string;
    maxPriceFormatted: string;
  }>;
}> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { currency: true, locale: true },
  });
  const currency = store?.currency ?? "ARS";
  const locale = store?.locale ?? "es-AR";

  const products = await prisma.product.findMany({
    where: { storeId, active: true },
    include: {
      variants: { where: { active: true } },
    },
  });

  const map = new Map<
    string,
    {
      productCount: number;
      inStockProducts: number;
      minPriceCents: number;
      maxPriceCents: number;
    }
  >();

  for (const p of products) {
    const prices = p.variants.length
      ? p.variants.map((v) => v.priceCents)
      : [p.basePriceCents];
    const hasStock = p.variants.some((v) => v.stock > 0);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const prev = map.get(p.category);
    if (!prev) {
      map.set(p.category, {
        productCount: 1,
        inStockProducts: hasStock ? 1 : 0,
        minPriceCents: minP,
        maxPriceCents: maxP,
      });
    } else {
      prev.productCount += 1;
      prev.inStockProducts += hasStock ? 1 : 0;
      prev.minPriceCents = Math.min(prev.minPriceCents, minP);
      prev.maxPriceCents = Math.max(prev.maxPriceCents, maxP);
    }
  }

  const categories = Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0], "es"))
    .map(([category, stats]) => ({
      category,
      productCount: stats.productCount,
      inStockProducts: stats.inStockProducts,
      minPriceFormatted: formatPriceCents(stats.minPriceCents, locale, currency),
      maxPriceFormatted: formatPriceCents(stats.maxPriceCents, locale, currency),
    }));

  return { categories };
}

export async function getStoreInfo(storeId: string): Promise<{
  name: string;
  description: string;
  currency: string;
  businessHours: string;
  shippingInfo: string;
  paymentInfo: string;
} | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      name: true,
      description: true,
      currency: true,
      businessHours: true,
      shippingInfo: true,
      paymentInfo: true,
    },
  });
  return store;
}
