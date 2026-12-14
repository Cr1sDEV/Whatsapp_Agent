import type { StoreRecord, StoreWithCountRecord } from "@/lib/db/types";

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

function toIso(date: Date | string): string {
  return date instanceof Date ? date.toISOString() : new Date(date).toISOString();
}

export function serializeStore(
  store: StoreRecord | StoreWithCountRecord,
): PublicStoreDTO {
  const counts = "_count" in store ? store._count : undefined;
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
    createdAt: toIso(store.createdAt),
    updatedAt: toIso(store.updatedAt),
    ...(counts ? { _count: counts } : {}),
  };
}
