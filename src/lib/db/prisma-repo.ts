import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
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
} from "@/lib/db/types";

export const prismaRepo: DatabaseRepository = {
  backend: "sqlite",

  async listStores(): Promise<StoreWithCountRecord[]> {
    return prisma.store.findMany({
      include: {
        _count: {
          select: { products: true, conversations: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  async getStoreById(storeId: string): Promise<StoreWithCountRecord | null> {
    return prisma.store.findUnique({
      where: { id: storeId },
      include: {
        _count: {
          select: { products: true, conversations: true },
        },
      },
    });
  },

  async getStoreBySlug(slug: string): Promise<StoreRecord | null> {
    return prisma.store.findUnique({
      where: { slug },
    });
  },

  async findUniqueSlug(baseSlug: string): Promise<string> {
    let candidate = baseSlug;
    let suffix = 2;
    while (
      await prisma.store.findUnique({
        where: { slug: candidate },
        select: { id: true },
      })
    ) {
      candidate = `${baseSlug}-${suffix++}`;
    }
    return candidate;
  },

  async createStore(input: CreateStoreInput): Promise<StoreWithCountRecord> {
    try {
      return await prisma.store.create({
        data: {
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
          whatsappVerifyToken: input.whatsappVerifyToken,
          active: true,
        },
        include: {
          _count: {
            select: { products: true, conversations: true },
          },
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new DuplicateSlugError();
      }
      throw err;
    }
  },

  async updateStore(
    storeId: string,
    input: UpdateStoreInput,
    sharedAiKeys?: {
      geminiApiKey?: string | null;
      openaiApiKey?: string | null;
    },
  ): Promise<StoreWithCountRecord | null> {
    const existing = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!existing) return null;

    const updated = await prisma.store.update({
      where: { id: storeId },
      data: input,
      include: {
        _count: {
          select: { products: true, conversations: true },
        },
      },
    });

    if (sharedAiKeys && Object.keys(sharedAiKeys).length > 0) {
      await prisma.store.updateMany({
        where: { id: { not: storeId } },
        data: sharedAiKeys,
      });
    }

    return updated;
  },

  async deleteStore(storeId: string): Promise<boolean> {
    const deleted = await prisma.store.deleteMany({
      where: { id: storeId },
    });
    return deleted.count > 0;
  },

  async listProducts(
    storeId: string,
    options?: { activeOnly?: boolean },
  ): Promise<ProductRecord[]> {
    return prisma.product.findMany({
      where: {
        storeId,
        ...(options?.activeOnly ? { active: true } : {}),
      },
      include: {
        variants: {
          where: options?.activeOnly ? { active: true } : undefined,
          orderBy: [{ priceCents: "asc" }, { label: "asc" }],
        },
      },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
  },

  async createProduct(
    storeId: string,
    input: CreateProductInput,
  ): Promise<ProductRecord> {
    try {
      return await prisma.$transaction(async (tx) => {
        return tx.product.create({
          data: {
            storeId,
            name: input.name,
            category: input.category,
            description: input.description,
            basePriceCents: input.basePriceCents,
            imageUrl: input.imageUrl,
            active: input.active,
            variants: {
              create: input.variants.map((v) => ({
                storeId,
                sku: v.sku.toUpperCase(),
                label: v.label,
                attributesJson: v.attributesJson,
                priceCents: v.priceCents,
                stock: v.stock,
                active: v.active,
              })),
            },
          },
          include: {
            variants: {
              orderBy: [{ priceCents: "asc" }, { label: "asc" }],
            },
          },
        });
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new DuplicateSkuError();
      }
      throw err;
    }
  },

  async updateProduct(
    storeId: string,
    productId: string,
    input: UpdateProductInput,
  ): Promise<ProductRecord | null> {
    const existing = await prisma.product.findFirst({
      where: { id: productId, storeId },
      select: { id: true },
    });
    if (!existing) return null;

    try {
      return await prisma.$transaction(async (tx) => {
        if (input.variants) {
          await tx.productVariant.deleteMany({
            where: { productId: existing.id, storeId },
          });
        }

        return tx.product.update({
          where: { id: existing.id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
            ...(input.basePriceCents !== undefined
              ? { basePriceCents: input.basePriceCents }
              : {}),
            ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
            ...(input.variants
              ? {
                  variants: {
                    create: input.variants.map((v) => ({
                      storeId,
                      sku: v.sku.toUpperCase(),
                      label: v.label,
                      attributesJson: v.attributesJson,
                      priceCents: v.priceCents,
                      stock: v.stock,
                      active: v.active,
                    })),
                  },
                }
              : {}),
          },
          include: {
            variants: {
              orderBy: [{ priceCents: "asc" }, { label: "asc" }],
            },
          },
        });
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new DuplicateSkuError(
          "Ya existe otra variante con ese SKU en esta tienda",
        );
      }
      throw err;
    }
  },

  async deleteProduct(storeId: string, productId: string): Promise<boolean> {
    const deleted = await prisma.product.deleteMany({
      where: { id: productId, storeId },
    });
    return deleted.count > 0;
  },

  async getConversationWithMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
    limit = 50,
  ) {
    const conversation = await prisma.conversation.findUnique({
      where: {
        storeId_customerPhone_channel: {
          storeId,
          customerPhone,
          channel,
        },
      },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          take: limit,
        },
      },
    });
    return {
      conversation,
      messages: conversation?.messages ?? [],
    };
  },

  async upsertConversation(input: {
    storeId: string;
    customerPhone: string;
    customerName?: string | null;
    channel: string;
  }): Promise<ConversationRecord> {
    return prisma.conversation.upsert({
      where: {
        storeId_customerPhone_channel: {
          storeId: input.storeId,
          customerPhone: input.customerPhone,
          channel: input.channel,
        },
      },
      update: {
        ...(input.customerName !== undefined
          ? { customerName: input.customerName }
          : {}),
      },
      create: {
        storeId: input.storeId,
        customerPhone: input.customerPhone,
        customerName: input.customerName ?? null,
        channel: input.channel,
      },
    });
  },

  async listConversationMessages(
    _storeId: string,
    conversationId: string,
    limit = 16,
  ): Promise<MessageRecord[]> {
    return prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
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
    return prisma.message.create({
      data: {
        conversationId: input.conversationId,
        storeId: input.storeId,
        role: input.role,
        content: input.content,
        externalMessageId: input.externalMessageId ?? null,
        providerUsed: input.providerUsed ?? null,
        toolsUsedJson: input.toolsUsedJson ?? null,
      },
    });
  },

  async clearConversationMessages(
    storeId: string,
    customerPhone: string,
    channel: string,
  ): Promise<void> {
    const conversation = await prisma.conversation.findUnique({
      where: {
        storeId_customerPhone_channel: {
          storeId,
          customerPhone,
          channel,
        },
      },
      select: { id: true },
    });

    if (conversation) {
      await prisma.message.deleteMany({
        where: { conversationId: conversation.id, storeId },
      });
    }
  },

  async deleteConversationByPhone(
    storeId: string,
    customerPhone: string,
    channel = "whatsapp",
  ): Promise<void> {
    await prisma.conversation.deleteMany({
      where: { storeId, customerPhone, channel },
    });
  },

  async claimWhatsAppMessageId(storeId: string, wamid: string): Promise<boolean> {
    const duplicate = await prisma.message.findUnique({
      where: {
        storeId_externalMessageId: {
          storeId,
          externalMessageId: wamid,
        },
      },
      select: { id: true },
    });
    return !duplicate;
  },
};
