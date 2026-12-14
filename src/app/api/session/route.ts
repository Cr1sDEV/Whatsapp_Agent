import { NextResponse } from "next/server";
import { adminContext, endSession, isOwnerKey, startSession } from "@/lib/admin/session";

export async function POST(request: Request) {
  const context = await adminContext();
  if (!context.sameOrigin) return new Response(null, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > 1024) {
    return new Response(null, { status: 413 });
  }

  const body = await request.json().catch(() => null);
  if (!isOwnerKey(body?.key, context)) {
    return NextResponse.json({ error: "Clave incorrecta." }, { status: 401 });
  }
  await startSession(context);
  return new Response(null, { status: 204 });
}

export async function DELETE() {
  const context = await adminContext();
  if (!context.sameOrigin) return new Response(null, { status: 403 });
  await endSession(context);
  return new Response(null, { status: 204 });
}
