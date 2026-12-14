import { NextResponse } from "next/server";
import { generateStoreReply } from "@/lib/agent/engine";
import { getDb } from "@/lib/db";
import { simulatorMessageSchema } from "@/lib/validation";

// The public preview only reads the sample catalog. It never uses a store's
// provider keys or the operator's conversation history.
export async function POST(request: Request) {
  const result = simulatorMessageSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) {
    return NextResponse.json({ error: "Escribe un mensaje de hasta 1500 caracteres." }, { status: 400 });
  }

  try {
    const store = await getDb().getStoreBySlug("calzado-sur");
    if (!store?.active) {
      return NextResponse.json({ error: "La tienda de ejemplo no está disponible." }, { status: 404 });
    }
    const { reply } = await generateStoreReply({
      store: { ...store, aiProvider: "local" },
      conversationHistory: [],
      userMessage: result.data.message,
    });
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: "No se pudo consultar el catálogo. Inténtalo de nuevo." }, { status: 503 });
  }
}
