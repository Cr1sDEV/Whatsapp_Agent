import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";
import {
  INITIAL_SEED_STORES,
  type SeedStoreDefinition,
} from "../src/lib/db/seed-data";

const prisma = new PrismaClient();

async function seedStoreWithCatalog(input: SeedStoreDefinition) {
  const existing = await prisma.store.findUnique({
    where: { slug: input.slug },
  });

  const verifyToken =
    existing?.whatsappVerifyToken ??
    `mostrador_${input.slug}_${crypto.randomBytes(8).toString("hex")}`;

  const store = await prisma.store.upsert({
    where: { slug: input.slug },
    update: {
      name: input.name,
      description: input.description,
      currency: input.currency,
      locale: input.locale,
      businessHours: input.businessHours,
      shippingInfo: input.shippingInfo,
      paymentInfo: input.paymentInfo,
      tonePrompt: input.tonePrompt,
      aiProvider: input.aiProvider,
      active: true,
    },
    create: {
      name: input.name,
      slug: input.slug,
      description: input.description,
      currency: input.currency,
      locale: input.locale,
      businessHours: input.businessHours,
      shippingInfo: input.shippingInfo,
      paymentInfo: input.paymentInfo,
      tonePrompt: input.tonePrompt,
      aiProvider: input.aiProvider,
      whatsappVerifyToken: verifyToken,
      active: true,
    },
  });

  await prisma.product.deleteMany({ where: { storeId: store.id } });

  for (const prod of input.products) {
    await prisma.product.create({
      data: {
        storeId: store.id,
        name: prod.name,
        category: prod.category,
        description: prod.description,
        basePriceCents: prod.basePriceCents,
        active: true,
        variants: {
          create: prod.variants.map((v) => ({
            storeId: store.id,
            sku: v.sku,
            label: v.label,
            attributesJson: JSON.stringify(v.attributes),
            priceCents: v.priceCents,
            stock: v.stock,
            active: true,
          })),
        },
      },
    });
  }

  return store;
}

async function main() {
  if (process.env.SEED_ONLY_IF_EMPTY === "true") {
    const existingCount = await prisma.store.count();
    if (existingCount > 0) {
      console.log(
        `Seed omitido: ya existen ${existingCount} tiendas en la base de datos.`,
      );
      return;
    }
  }

  for (const store of INITIAL_SEED_STORES) {
    await seedStoreWithCatalog(store);
  }

  console.log("Seed completado: Calzado Sur y Café Origen listos.");
}

main()
  .catch((err) => {
    console.error("Error ejecutando seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
