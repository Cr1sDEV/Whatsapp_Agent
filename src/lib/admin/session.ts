import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getFirestoreDb, isFirestoreConfigured } from "@/lib/db/firestore-client";
import { prisma } from "@/lib/prisma";
import owner from "./owner.json";

const lifetime = 8 * 60 * 60;
const keyFormat = /^[A-Za-z0-9_-]{43}$/;
const digest = (text: string) => createHash("sha256").update(text).digest("hex");

export async function adminContext() {
  const h = await headers();
  const host = h.get("host")?.toLowerCase() ?? "";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const origin = (local ? "http://" : "https://") + host;
  const keyHash = process.env.ADMIN_KEY_SHA256?.trim() ||
    (host === owner.host && process.env.VERCEL_ENV === "production" ? owner.sha256 : "");
  return {
    origin,
    sameOrigin: Boolean(host) && h.get("origin") === origin,
    keyHash: /^[0-9a-f]{64}$/.test(keyHash) ? keyHash : "",
    name: local ? "mostrador_local" : "__Host-mostrador",
    options: { secure: !local, sameSite: "strict" as const, httpOnly: true, path: "/" },
  };
}

type AdminContext = Awaited<ReturnType<typeof adminContext>>;

// The owner credential is 32 random bytes, never a human-chosen password.
// Only its digest is needed on the host. Rotation invalidates earlier sessions.
export function isOwnerKey(key: unknown, context: AdminContext) {
  if (!context.keyHash || typeof key !== "string" || !keyFormat.test(key)) return false;
  return timingSafeEqual(Buffer.from(digest(key), "hex"), Buffer.from(context.keyHash, "hex"));
}

function sessionId(token: string, context: AdminContext) {
  return digest([context.origin, context.keyHash, token].join("\n"));
}

async function currentId(context: AdminContext) {
  const token = (await cookies()).get(context.name)?.value;
  return context.keyHash && token && keyFormat.test(token) ? sessionId(token, context) : null;
}

async function removeSession(id: string) {
  if (isFirestoreConfigured()) {
    await getFirestoreDb().collection("adminSessions").doc(id).delete();
  } else {
    await prisma.adminSession.deleteMany({ where: { id } });
  }
}

export async function endSession(context: AdminContext) {
  const id = await currentId(context);
  if (id) await removeSession(id);
  (await cookies()).set(context.name, "", { ...context.options, maxAge: 0 });
}

export async function startSession(context: AdminContext) {
  const previous = await currentId(context);
  if (previous) await removeSession(previous);
  const token = randomBytes(32).toString("base64url");
  const id = sessionId(token, context);
  const expiresAt = new Date(Date.now() + lifetime * 1000);
  if (isFirestoreConfigured()) {
    const sessions = getFirestoreDb().collection("adminSessions");
    const expired = await sessions.where("expiresAt", "<=", new Date()).limit(50).get();
    const batch = getFirestoreDb().batch();
    expired.forEach(doc => batch.delete(doc.ref));
    batch.create(sessions.doc(id), { expiresAt });
    await batch.commit();
  } else {
    await prisma.$transaction([
      prisma.adminSession.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
      prisma.adminSession.create({ data: { id, expiresAt } }),
    ]);
  }
  (await cookies()).set(context.name, token, { ...context.options, maxAge: lifetime });
}

export async function isAdmin(context: AdminContext) {
  const id = await currentId(context);
  if (!id) return false;
  if (isFirestoreConfigured()) {
    const session = await getFirestoreDb().collection("adminSessions").doc(id).get();
    return session.exists && session.get("expiresAt")?.toMillis() > Date.now();
  }
  const session = await prisma.adminSession.findUnique({ where: { id } });
  return Boolean(session && session.expiresAt.getTime() > Date.now());
}

export async function requireAdmin(request: Request) {
  const context = await adminContext();
  if (!await isAdmin(context)) {
    return NextResponse.json({ error: "Inicia sesión para acceder al panel." }, { status: 401 });
  }
  if (request.method !== "GET" && request.method !== "HEAD" && !context.sameOrigin) {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
  }
  return null;
}
