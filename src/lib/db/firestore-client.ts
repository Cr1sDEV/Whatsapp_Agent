import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

interface ParsedServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function normalizePrivateKey(raw: string): string {
  const trimmed = raw.trim().replace(/^"(.*)"$/s, "$1");
  return trimmed.replace(/\\n/g, "\n");
}

function readServiceAccountFromEnv(): ParsedServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        projectId?: string;
        client_email?: string;
        clientEmail?: string;
        private_key?: string;
        privateKey?: string;
      };
      const projectId = (parsed.project_id || parsed.projectId || "").trim();
      const clientEmail = (
        parsed.client_email ||
        parsed.clientEmail ||
        ""
      ).trim();
      const privateKey = normalizePrivateKey(
        parsed.private_key || parsed.privateKey || "",
      );
      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() ?? "";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() ?? "";
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY)
    : "";

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

export function isFirestoreConfigured(): boolean {
  return readServiceAccountFromEnv() !== null;
}

const globalForFirestore = globalThis as unknown as {
  firestoreDb?: Firestore;
};

export function getFirestoreDb(): Firestore {
  if (globalForFirestore.firestoreDb) {
    return globalForFirestore.firestoreDb;
  }

  const creds = readServiceAccountFromEnv();
  if (!creds) {
    throw new Error(
      "Cloud Firestore no está configurado en variables de entorno.",
    );
  }

  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: creds.projectId,
        clientEmail: creds.clientEmail,
        privateKey: creds.privateKey,
      }),
    });

  const db = getFirestore(app);
  globalForFirestore.firestoreDb = db;
  return db;
}
