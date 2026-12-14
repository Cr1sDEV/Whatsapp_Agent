import type { Store } from "@prisma/client";

export interface PublicStoreDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  currency: string;
  locale: string;
  businessHours: string;
  shippingInfo: string;
  paymentInfo: string;
  tonePrompt: string;
  aiProvider: string;
  aiModel: string;
  hasGeminiApiKey: boolean;
  geminiApiKeyPreview: string | null;
  hasOpenaiApiKey: boolean;
  openaiApiKeyPreview: string | null;
  whatsappPhoneNumberId: string | null;
  whatsappVerifyToken: string;
  hasWhatsappAccessToken: boolean;
  whatsappAccessTokenPreview: string | null;
  hasWhatsappAppSecret: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
    conversations: number;
  };
}

function maskToken(token: string | null): string | null {
  if (!token || token.length === 0) return null;
  const tail = token.slice(-4);
  return `••••${tail}`;
}

export function serializeStore(
  store: Store & { _count?: { products: number; conversations: number } },
): PublicStoreDTO {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    description: store.description,
    currency: store.currency,
    locale: store.locale,
    businessHours: store.businessHours,
    shippingInfo: store.shippingInfo,
    paymentInfo: store.paymentInfo,
    tonePrompt: store.tonePrompt,
    aiProvider: store.aiProvider,
    aiModel: store.aiModel,
    hasGeminiApiKey: Boolean(store.geminiApiKey),
    geminiApiKeyPreview: maskToken(store.geminiApiKey),
    hasOpenaiApiKey: Boolean(store.openaiApiKey),
    openaiApiKeyPreview: maskToken(store.openaiApiKey),
    whatsappPhoneNumberId: store.whatsappPhoneNumberId,
    whatsappVerifyToken: store.whatsappVerifyToken,
    hasWhatsappAccessToken: Boolean(store.whatsappAccessToken),
    whatsappAccessTokenPreview: maskToken(store.whatsappAccessToken),
    hasWhatsappAppSecret: Boolean(store.whatsappAppSecret),
    active: store.active,
    createdAt: store.createdAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
    ...(store._count ? { _count: store._count } : {}),
  };
}
