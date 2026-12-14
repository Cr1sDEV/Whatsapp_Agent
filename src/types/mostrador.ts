export type StorageBackend = "firestore" | "sqlite";

export interface ProvidersConfigured {
  gemini: boolean;
  openai: boolean;
  local: boolean;
}

export interface StoreItem {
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
  aiProvider: "auto" | "gemini" | "openai" | "local" | string;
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

export interface VariantItem {
  id?: string;
  sku: string;
  label: string;
  attributes: Record<string, string>;
  priceCents: number;
  stock: number;
  active: boolean;
}

export interface ProductItem {
  id: string;
  storeId: string;
  name: string;
  category: string;
  description: string;
  basePriceCents: number;
  imageUrl: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  variants: VariantItem[];
}

export interface SimulatorMessage {
  id: string;
  role: "user" | "assistant" | string;
  content: string;
  providerUsed: string | null;
  toolsUsed: string[];
  createdAt: string;
}
