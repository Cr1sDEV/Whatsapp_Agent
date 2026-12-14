import crypto from "node:crypto";
import type { DocumentData, Timestamp } from "firebase-admin/firestore";
import { getFirestoreDb } from "@/lib/db/firestore-client";
import { INITIAL_SEED_STORES } from "@/lib/db/seed-data";
import { generateVerifyToken } from "@/lib/format";
import {
  DuplicateSkuError,
  DuplicateSlugError,
  type ConversationRecord,
  type CreateProductInput,
  type CreateStoreInput,
  type DatabaseRepository,
  type MessageRecord,
  type ProductRecord,
  type StoreRecord,
  type StoreWithCountRecord,
  type UpdateProductInput,
  type UpdateStoreInput,
  type VariantRecord,
} from "@/lib/db/types";

function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as Timestamp).toDate === "function"
  ) {
    return (value as Timestamp).toDate();
  }
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function conversationDocId(channel: string, customerPhone: string): string {
  return `${encodeURIComponent(channel)}__${encodeURIComponent(customerPhone)}`;
}

function mapStore(id: string, data: DocumentData): StoreRecord {
  return {
    id,
    name: String(data.name ?? ""),
    slug: String(data.slug ?? ""),
    description: String(data.description ?? ""),
    currency: String(data.currency ?? "ARS"),
    locale: String(data.locale ?? "es-AR"),
    businessHours: String(data.businessHours ?? ""),
    shippingInfo: String(data.shippingInfo ?? ""),
    paymentInfo: String(data.paymentInfo ?? ""),
    tonePrompt: String(data.tonePrompt ?? ""),
    aiProvider: String(data.aiProvider ?? "auto"),
    aiModel: String(data.aiModel ?? ""),
    geminiApiKey:
      typeof data.geminiApiKey === "string" ? data.geminiApiKey : null,
    openaiApiKey:
      typeof data.openaiApiKey === "string" ? data.openaiApiKey : null,
    whatsappPhoneNumberId:
      typeof data.whatsappPhoneNumberId === "string"
        ? data.whatsappPhoneNumberId
        : null,
    whatsappAccessToken:
      typeof data.whatsappAccessToken === "string"
        ? data.whatsappAccessToken
        : null,
    whatsappVerifyToken: String(data.whatsappVerifyToken ?? ""),
    whatsappAppSecret:
      typeof data.whatsappAppSecret === "string"
        ? data.whatsappAppSecret
        : null,
    active: data.active !== false,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapProduct(
  id: string,
  storeId: string,
  data: DocumentData,
): ProductRecord {
  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const variants: VariantRecord[] = rawVariants
    .map((v: DocumentData) => ({
      id: String(v.id ?? crypto.randomUUID()),
      productId: id,
      storeId,
      sku: String(v.sku ?? ""),
      label: String(v.label ?? ""),
      attributesJson: String(v.attributesJson ?? "{}"),
      priceCents: Number(v.priceCents ?? 0),
      stock: Number(v.stock ?? 0),
      active: v.active !== false,
    }))
    .sort((a, b) => a.priceCents - b.priceCents || a.label.localeCompare(b.label, "es"));

  return {
    id,
    storeId,
    name: String(data.name ?? ""),
    category: String(data.category ?? ""),
    description: String(data.description ?? ""),
    basePriceCents: Number(data.basePriceCents ?? 0),
    imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : null,
    active: data.active !== false,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    variants,
  };
}

function mapConversation(
  id: string,
  storeId: string,
  data: DocumentData,
): ConversationRecord {
  return {
    id,
    storeId,
    customerPhone: String(data.customerPhone ?? ""),
    customerName:
      typeof data.customerName === "string" ? data.customerName : null,
    channel: String(data.channel ?? "simulator"),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapMessage(
  id: string,
  conversationId: string,
  storeId: string,
  data: DocumentData,
): MessageRecord {
  return {
    id,
    conversationId,
    storeId,
    role: String(data.role ?? "user"),
    content: String(data.content ?? ""),
    externalMessageId:
      typeof data.externalMessageId === "string" ? data.externalMessageId : null,
    providerUsed:
      typeof data.providerUsed === "string" ? data.providerUsed : null,
    toolsUsedJson:
      typeof data.toolsUsedJson === "string" ? data.toolsUsedJson : null,
    createdAt: toDate(data.createdAt),
  };
}

let seedPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const db = getFirestoreDb();
      const snap = await db.collection("stores").limit(1).get();
      if (!snap.empty) return;

      const lockRef = db.collection("_meta").doc("initial_seed");
      try {
        await lockRef.create({ createdAt: new Date() });
      } catch (err) {
        const code =
          err && typeof err === "object" && "code" in err
            ? (err as { code: unknown }).code
            : null;
        if (code === 6 || code === "ALREADY_EXISTS") return;
        throw err;
      }

      for (const seedStore of INITIAL_SEED_STORES) {
        const now = new Date();
        const storeRef = db.collection("stores").doc(`seed-${seedStore.slug}`);
        await storeRef.set({
          name: seedStore.name,
          slug: seedStore.slug,
          description: seedStore.description,
          currency: seedStore.currency,
          locale: seedStore.locale,
          businessHours: seedStore.businessHours,
          shippingInfo: seedStore.shippingInfo,
          paymentInfo: seedStore.paymentInfo,
          tonePrompt: seedStore.tonePrompt,
          aiProvider: seedStore.aiProvider,
          aiModel: "",
          geminiApiKey: null,
          openaiApiKey: null,
          whatsappPhoneNumberId: null,
          whatsappAccessToken: null,
          whatsappVerifyToken: generateVerifyToken(seedStore.slug),
          whatsappAppSecret: null,
          active: true,
          createdAt: now,
          updatedAt: now,
        });

        for (let idx = 0; idx < seedStore.products.length; idx++) {
          const prod = seedStore.products[idx];
          const prodRef = storeRef
            .collection("products")
            .doc(`seed-${seedStore.slug}-${idx}`);
          await prodRef.set({
            storeId: storeRef.id,
            name: prod.name,
            category: prod.category,
            description: prod.description,
            basePriceCents: prod.basePriceCents,
            imageUrl: null,
            active: true,
            createdAt: now,
            updatedAt: now,
            variants: prod.variants.map((v) => ({
              id: crypto.randomUUID(),
              productId: prodRef.id,
              storeId: storeRef.id,
              sku: v.sku.toUpperCase(),
              label: v.label,
              attributesJson: JSON.stringify(v.attributes),
              priceCents: v.priceCents,
              stock: v.stock,
              active: true,
            })),
          });
        }
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

async function countStoreCollections(storeId: string): Promise<{
  products: number;
  conversations: number;
}> {
  const db = getFirestoreDb();
  const storeRef = db.collection("stores").doc(storeId);
  const [prodCountSnap, convCountSnap] = await Promise.all([
    storeRef.collection("products").count().get(),
    storeRef.collection("conversations").count().get(),
  ]);
  return {
    products: prodCountSnap.data().count,
    conversations: convCountSnap.data().count,
  };
}

async function assertSkusAvailable(
  storeId: string,
  skus: string[],
  excludeProductId?: string,
): Promise<void> {
  const db = getFirestoreDb();
  const snap = await db
    .collection("stores")
    .doc(storeId)
    .collection("products")
    .get();

  const upperRequested = new Set(skus.map((s) => s.toUpperCase()));
  for (const doc of snap.docs) {
    if (excludeProductId && doc.id === excludeProductId) continue;
    const rawVariants = Array.isArray(doc.data().variants)
      ? (doc.data().variants as Array<{ sku?: string }>)
      : [];
    for (const v of rawVariants) {
      if (v.sku && upperRequested.has(String(v.sku).toUpperCase())) {
        throw new DuplicateSkuError();
      }
    }
  }
}

export const firestoreRepo: DatabaseRepository = {
  backend: "firestore",

  async listStores(): Promise<StoreWithCountRecord[]> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const snap = await db.collection("stores").get();
    const stores = snap.docs
      .map((doc) => mapStore(doc.id, doc.data()))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    return Promise.all(
      stores.map(async (s) => ({
        ...s,
        _count: await countStoreCollections(s.id),
      })),
    );
  },

  async getStoreById(storeId: string): Promise<StoreWithCountRecord | null> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const doc = await db.collection("stores").doc(storeId).get();
    if (!doc.exists || !doc.data()) return null;
    const store = mapStore(doc.id, doc.data()!);
    return {
      ...store,
      _count: await countStoreCollections(store.id),
    };
  },

  async getStoreBySlug(slug: string): Promise<StoreRecord | null> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const snap = await db
      .collection("stores")
      .where("slug", "==", slug)
      .limit(1)
      .get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return mapStore(doc.id, doc.data());
  },

  async findUniqueSlug(baseSlug: string): Promise<string> {
    await ensureSeeded();
    const db = getFirestoreDb();
    let candidate = baseSlug;
    let suffix = 2;
    while (true) {
      const snap = await db
        .collection("stores")
        .where("slug", "==", candidate)
        .limit(1)
        .get();
      if (snap.empty) return candidate;
      candidate = `${baseSlug}-${suffix++}`;
    }
  },

  async createStore(input: CreateStoreInput): Promise<StoreWithCountRecord> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const existing = await db
      .collection("stores")
      .where("slug", "==", input.slug)
      .limit(1)
      .get();
    if (!existing.empty) {
      throw new DuplicateSlugError();
    }

    const now = new Date();
    const ref = db.collection("stores").doc();
    const data = {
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
      aiModel: input.aiModel,
      geminiApiKey: null,
      openaiApiKey: null,
      whatsappPhoneNumberId: null,
      whatsappAccessToken: null,
      whatsappVerifyToken: input.whatsappVerifyToken,
      whatsappAppSecret: null,
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(data);
    const store = mapStore(ref.id, data);
    return { ...store, _count: { products: 0, conversations: 0 } };
  },

  async updateStore(
    storeId: string,
    input: UpdateStoreInput,
    sharedAiKeys?: {
      geminiApiKey?: string | null;
      openaiApiKey?: string | null;
    },
  ): Promise<StoreWithCountRecord | null> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const ref = db.collection("stores").doc(storeId);
    const snap = await ref.get();
    if (!snap.exists || !snap.data()) return null;

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    for (const [key, val] of Object.entries(input)) {
      if (val !== undefined) {
        patch[key] = val;
      }
    }

    await ref.update(patch);

    if (sharedAiKeys && Object.keys(sharedAiKeys).length > 0) {
      const allStores = await db.collection("stores").get();
      const batch = db.batch();
      let hasBatchWrites = false;
      for (const doc of allStores.docs) {
        if (doc.id === storeId) continue;
        batch.update(doc.ref, {
          ...sharedAiKeys,
          updatedAt: new Date(),
        });
        hasBatchWrites = true;
      }
      if (hasBatchWrites) {
        await batch.commit();
      }
    }

    return this.getStoreById(storeId);
  },

  async deleteStore(storeId: string): Promise<boolean> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const ref = db.collection("stores").doc(storeId);
    const snap = await ref.get();
    if (!snap.exists) return false;
    await db.recursiveDelete(ref);
    return true;
  },

  async listProducts(
    storeId: string,
    options?: { activeOnly?: boolean },
  ): Promise<ProductRecord[]> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const snap = await db
      .collection("stores")
      .doc(storeId)
      .collection("products")
      .get();

    const products = snap.docs
      .map((doc) => mapProduct(doc.id, storeId, doc.data()))
      .filter((p) => (options?.activeOnly ? p.active : true))
      .map((p) =>
        options?.activeOnly
          ? { ...p, variants: p.variants.filter((v) => v.active) }
          : p,
      )
      .sort(
        (a, b) =>
          a.category.localeCompare(b.category, "es") ||
          a.name.localeCompare(b.name, "es"),
      );

    return products;
  },

  async createProduct(
    storeId: string,
    input: CreateProductInput,
  ): Promise<ProductRecord> {
    await ensureSeeded();
    await assertSkusAvailable(
      storeId,
      input.variants.map((v) => v.sku),
    );

    const db = getFirestoreDb();
    const prodRef = db
      .collection("stores")
      .doc(storeId)
      .collection("products")
      .doc();
    const now = new Date();
    const data = {
      storeId,
      name: input.name,
      category: input.category,
      description: input.description,
      basePriceCents: input.basePriceCents,
      imageUrl: input.imageUrl,
      active: input.active,
      createdAt: now,
      updatedAt: now,
      variants: input.variants.map((v) => ({
        id: crypto.randomUUID(),
        productId: prodRef.id,
        storeId,
        sku: v.sku.toUpperCase(),
        label: v.label,
        attributesJson: v.attributesJson,
        priceCents: v.priceCents,
        stock: v.stock,
        active: v.active,
      })),
    };

    await prodRef.set(data);
    return mapProduct(prodRef.id, storeId, data);
  },

  async updateProduct(
    storeId: string,
    productId: string,
    input: UpdateProductInput,
  ): Promise<ProductRecord | null> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const ref = db
      .collection("stores")
      .doc(storeId)
      .collection("products")
      .doc(productId);
    const snap = await ref.get();
    if (!snap.exists || !snap.data()) return null;

    if (input.variants) {
      await assertSkusAvailable(
        storeId,
        input.variants.map((v) => v.sku),
        productId,
      );
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) patch.name = input.name;
    if (input.category !== undefined) patch.category = input.category;
    if (input.description !== undefined) patch.description = input.description;
    if (input.basePriceCents !== undefined)
      patch.basePriceCents = input.basePriceCents;
    if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl;
    if (input.active !== undefined) patch.active = input.active;
    if (input.variants !== undefined) {
      patch.variants = input.variants.map((v) => ({
        id: crypto.randomUUID(),
        productId,
        storeId,
        sku: v.sku.toUpperCase(),
        label: v.label,
        attributesJson: v.attributesJson,
        priceCents: v.priceCents,
        stock: v.stock,
        active: v.active,
      }));
    }

    await ref.update(patch);
    const updatedSnap = await ref.get();
    return mapProduct(updatedSnap.id, storeId, updatedSnap.data()!);
  },

  async deleteProduct(storeId: string, productId: string): Promise<boolean> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const ref = db
      .collection("stores")
      .doc(storeId)
      .collection("products")
      .doc(productId);
    const snap = await ref.get();
    if (!snap.exists) return false;
    await ref.delete();
    return true;
  },

  async getConversationWithMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
    limit = 50,
  ) {
    await ensureSeeded();
    const db = getFirestoreDb();
    const convId = conversationDocId(channel, customerPhone);
    const convRef = db
      .collection("stores")
      .doc(storeId)
      .collection("conversations")
      .doc(convId);
    const convSnap = await convRef.get();
    if (!convSnap.exists || !convSnap.data()) {
      return { conversation: null, messages: [] };
    }

    const msgSnap = await convRef.collection("messages").get();
    const messages = msgSnap.docs
      .map((d) => mapMessage(d.id, convId, storeId, d.data()))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(-limit);

    return {
      conversation: mapConversation(convId, storeId, convSnap.data()!),
      messages,
    };
  },

  async upsertConversation(input: {
    storeId: string;
    customerPhone: string;
    customerName?: string | null;
    channel: string;
  }): Promise<ConversationRecord> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const convId = conversationDocId(input.channel, input.customerPhone);
    const convRef = db
      .collection("stores")
      .doc(input.storeId)
      .collection("conversations")
      .doc(convId);
    const snap = await convRef.get();
    const now = new Date();

    if (!snap.exists || !snap.data()) {
      const data = {
        storeId: input.storeId,
        customerPhone: input.customerPhone,
        customerName: input.customerName ?? null,
        channel: input.channel,
        createdAt: now,
        updatedAt: now,
      };
      await convRef.set(data);
      return mapConversation(convId, input.storeId, data);
    }

    const updatePatch: Record<string, unknown> = { updatedAt: now };
    if (input.customerName !== undefined) {
      updatePatch.customerName = input.customerName;
    }
    await convRef.update(updatePatch);
    const updatedSnap = await convRef.get();
    return mapConversation(convId, input.storeId, updatedSnap.data()!);
  },

  async listConversationMessages(
    storeId: string,
    conversationId: string,
    limit = 16,
  ): Promise<MessageRecord[]> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const snap = await db
      .collection("stores")
      .doc(storeId)
      .collection("conversations")
      .doc(conversationId)
      .collection("messages")
      .get();

    return snap.docs
      .map((d) => mapMessage(d.id, conversationId, storeId, d.data()))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(-limit);
  },

  async appendMessage(input: {
    storeId: string;
    conversationId: string;
    role: string;
    content: string;
    externalMessageId?: string | null;
    providerUsed?: string | null;
    toolsUsedJson?: string | null;
  }): Promise<MessageRecord> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const msgRef = db
      .collection("stores")
      .doc(input.storeId)
      .collection("conversations")
      .doc(input.conversationId)
      .collection("messages")
      .doc();
    const now = new Date();
    const data = {
      conversationId: input.conversationId,
      storeId: input.storeId,
      role: input.role,
      content: input.content,
      externalMessageId: input.externalMessageId ?? null,
      providerUsed: input.providerUsed ?? null,
      toolsUsedJson: input.toolsUsedJson ?? null,
      createdAt: now,
    };
    await msgRef.set(data);
    return mapMessage(msgRef.id, input.conversationId, input.storeId, data);
  },

  async clearConversationMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
  ): Promise<void> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const convId = conversationDocId(channel, customerPhone);
    const msgsCol = db
      .collection("stores")
      .doc(storeId)
      .collection("conversations")
      .doc(convId)
      .collection("messages");
    const snap = await msgsCol.get();
    if (snap.empty) return;
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  },

  async deleteConversationByPhone(
    storeId: string,
    customerPhone: string,
    channel = "whatsapp",
  ): Promise<void> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const convId = conversationDocId(channel, customerPhone);
    const convRef = db
      .collection("stores")
      .doc(storeId)
      .collection("conversations")
      .doc(convId);
    const snap = await convRef.get();
    if (snap.exists) {
      await db.recursiveDelete(convRef);
    }
  },

  async claimWhatsAppMessageId(storeId: string, wamid: string): Promise<boolean> {
    await ensureSeeded();
    const db = getFirestoreDb();
    const ref = db
      .collection("stores")
      .doc(storeId)
      .collection("processedWamids")
      .doc(encodeURIComponent(wamid));
    try {
      await ref.create({ wamid, createdAt: new Date() });
      return true;
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code: unknown }).code
          : null;
      if (code === 6 || code === "ALREADY_EXISTS") {
        return false;
      }
      throw err;
    }
  },
};
