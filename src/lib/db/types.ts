export type DatabaseBackend = "firestore" | "sqlite";

export interface StoreRecord {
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
  geminiApiKey: string | null;
  openaiApiKey: string | null;
  whatsappPhoneNumberId: string | null;
  whatsappAccessToken: string | null;
  whatsappVerifyToken: string;
  whatsappAppSecret: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreWithCountRecord extends StoreRecord {
  _count: {
    products: number;
    conversations: number;
  };
}

export interface VariantRecord {
  id: string;
  productId: string;
  storeId: string;
  sku: string;
  label: string;
  attributesJson: string;
  priceCents: number;
  stock: number;
  active: boolean;
}

export interface ProductRecord {
  id: string;
  storeId: string;
  name: string;
  category: string;
  description: string;
  basePriceCents: number;
  imageUrl: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  variants: VariantRecord[];
}

export interface ConversationRecord {
  id: string;
  storeId: string;
  customerPhone: string;
  customerName: string | null;
  channel: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  storeId: string;
  role: string;
  content: string;
  externalMessageId: string | null;
  providerUsed: string | null;
  toolsUsedJson: string | null;
  createdAt: Date;
}

export interface CreateStoreInput {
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
  whatsappVerifyToken: string;
}

export interface UpdateStoreInput {
  name?: string;
  description?: string;
  currency?: string;
  locale?: string;
  businessHours?: string;
  shippingInfo?: string;
  paymentInfo?: string;
  tonePrompt?: string;
  aiProvider?: string;
  aiModel?: string;
  geminiApiKey?: string | null;
  openaiApiKey?: string | null;
  whatsappPhoneNumberId?: string | null;
  whatsappAccessToken?: string | null;
  whatsappVerifyToken?: string;
  whatsappAppSecret?: string | null;
  active?: boolean;
}

export interface VariantWriteInput {
  sku: string;
  label: string;
  attributesJson: string;
  priceCents: number;
  stock: number;
  active: boolean;
}

export interface CreateProductInput {
  name: string;
  category: string;
  description: string;
  basePriceCents: number;
  imageUrl: string | null;
  active: boolean;
  variants: VariantWriteInput[];
}

export interface UpdateProductInput {
  name?: string;
  category?: string;
  description?: string;
  basePriceCents?: number;
  imageUrl?: string | null;
  active?: boolean;
  variants?: VariantWriteInput[];
}

export class DuplicateSkuError extends Error {
  constructor(message = "Ya existe una variante con ese SKU en esta tienda") {
    super(message);
    this.name = "DuplicateSkuError";
  }
}

export class DuplicateSlugError extends Error {
  constructor(message = "Ya existe una tienda con ese slug") {
    super(message);
    this.name = "DuplicateSlugError";
  }
}

export interface DatabaseRepository {
  readonly backend: DatabaseBackend;

  listStores(): Promise<StoreWithCountRecord[]>;
  getStoreById(storeId: string): Promise<StoreWithCountRecord | null>;
  getStoreBySlug(slug: string): Promise<StoreRecord | null>;
  findUniqueSlug(baseSlug: string): Promise<string>;
  createStore(input: CreateStoreInput): Promise<StoreWithCountRecord>;
  updateStore(
    storeId: string,
    input: UpdateStoreInput,
    sharedAiKeys?: {
      geminiApiKey?: string | null;
      openaiApiKey?: string | null;
    },
  ): Promise<StoreWithCountRecord | null>;
  deleteStore(storeId: string): Promise<boolean>;

  listProducts(
    storeId: string,
    options?: { activeOnly?: boolean },
  ): Promise<ProductRecord[]>;
  createProduct(
    storeId: string,
    input: CreateProductInput,
  ): Promise<ProductRecord>;
  updateProduct(
    storeId: string,
    productId: string,
    input: UpdateProductInput,
  ): Promise<ProductRecord | null>;
  deleteProduct(storeId: string, productId: string): Promise<boolean>;

  getConversationWithMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
    limit?: number,
  ): Promise<{
    conversation: ConversationRecord | null;
    messages: MessageRecord[];
  }>;
  upsertConversation(input: {
    storeId: string;
    customerPhone: string;
    customerName?: string | null;
    channel: string;
  }): Promise<ConversationRecord>;
  listConversationMessages(
    storeId: string,
    conversationId: string,
    limit?: number,
  ): Promise<MessageRecord[]>;
  appendMessage(input: {
    storeId: string;
    conversationId: string;
    role: string;
    content: string;
    externalMessageId?: string | null;
    providerUsed?: string | null;
    toolsUsedJson?: string | null;
  }): Promise<MessageRecord>;
  clearConversationMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
  ): Promise<void>;
  deleteConversationByPhone(
    storeId: string,
    customerPhone: string,
    channel?: string,
  ): Promise<void>;

  claimWhatsAppMessageId(storeId: string, wamid: string): Promise<boolean>;
}
