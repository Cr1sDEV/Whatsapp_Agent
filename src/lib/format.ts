import crypto from "node:crypto";

export function formatPriceCents(
  priceCents: number,
  locale = "es-AR",
  currency = "ARS",
): string {
  const amount = priceCents / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "ARS" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function generateVerifyToken(slug: string): string {
  const prefix = slug.slice(0, 16) || "tienda";
  return `mostrador_${prefix}_${crypto.randomBytes(12).toString("hex")}`;
}
