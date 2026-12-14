import { isFirestoreConfigured } from "@/lib/db/firestore-client";
import { firestoreRepo } from "@/lib/db/firestore-repo";
import { prismaRepo } from "@/lib/db/prisma-repo";
import type { DatabaseBackend, DatabaseRepository } from "@/lib/db/types";

export function getStorageBackend(): DatabaseBackend {
  return isFirestoreConfigured() ? "firestore" : "sqlite";
}

export function getDb(): DatabaseRepository {
  return isFirestoreConfigured() ? firestoreRepo : prismaRepo;
}
