import { z } from "zod";

export const AI_PROVIDERS = ["auto", "gemini", "openai", "local"] as const;

export const createStoreSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "El slug solo admite minúsculas, números y guiones")
    .optional(),
  description: z.string().trim().max(500).default(""),
  currency: z.string().trim().min(3).max(3).toUpperCase().default("ARS"),
  locale: z.string().trim().min(2).max(16).default("es-AR"),
  businessHours: z.string().trim().max(300).default(""),
  shippingInfo: z.string().trim().max(400).default(""),
  paymentInfo: z.string().trim().max(400).default(""),
  tonePrompt: z.string().trim().max(600).default(""),
  aiProvider: z.enum(AI_PROVIDERS).default("auto"),
  aiModel: z.string().trim().max(80).default(""),
});

export const updateStoreSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  currency: z.string().trim().min(3).max(3).toUpperCase().optional(),
  locale: z.string().trim().min(2).max(16).optional(),
  businessHours: z.string().trim().max(300).optional(),
  shippingInfo: z.string().trim().max(400).optional(),
  paymentInfo: z.string().trim().max(400).optional(),
  tonePrompt: z.string().trim().max(600).optional(),
  aiProvider: z.enum(AI_PROVIDERS).optional(),
  aiModel: z.string().trim().max(80).optional(),
  geminiApiKey: z.string().trim().max(256).optional(),
  openaiApiKey: z.string().trim().max(256).optional(),
  clearGeminiApiKey: z.boolean().optional(),
  clearOpenaiApiKey: z.boolean().optional(),
  applyAiKeysToAllStores: z.boolean().optional(),
  whatsappPhoneNumberId: z.string().trim().max(80).nullable().optional(),
  whatsappAccessToken: z.string().trim().max(512).optional(),
  whatsappVerifyToken: z.string().trim().min(8).max(120).optional(),
  whatsappAppSecret: z.string().trim().max(256).optional(),
  clearWhatsappAccessToken: z.boolean().optional(),
  clearWhatsappAppSecret: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const variantInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  sku: z.string().trim().min(1, "El SKU es obligatorio").max(48),
  label: z.string().trim().min(1, "La etiqueta de variante es obligatoria").max(100),
  attributes: z.record(z.string().trim().max(40), z.string().trim().max(80)).optional(),
  priceCents: z.number().int().min(0).max(2_000_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  active: z.boolean().default(true),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(120),
  category: z.string().trim().min(1, "La categoría es obligatoria").max(60),
  description: z.string().trim().max(1000).default(""),
  basePriceCents: z.number().int().min(0).max(2_000_000_000),
  imageUrl: z
    .string()
    .trim()
    .url("La URL de imagen no es válida")
    .max(500)
    .nullable()
    .optional(),
  active: z.boolean().default(true),
  variants: z.array(variantInputSchema).min(1, "Agrega al menos una variante").max(50),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  description: z.string().trim().max(1000).optional(),
  basePriceCents: z.number().int().min(0).max(2_000_000_000).optional(),
  imageUrl: z.string().trim().url().max(500).nullable().optional(),
  active: z.boolean().optional(),
  variants: z.array(variantInputSchema).min(1).max(50).optional(),
});

export const simulatorMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Escribe un mensaje")
    .max(1500, "El mensaje no puede superar los 1500 caracteres"),
  customerName: z.string().trim().max(80).optional(),
});
