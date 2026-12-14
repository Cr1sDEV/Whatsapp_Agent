import { requireAdmin } from "@/lib/admin/session";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  getEffectiveGeminiKey,
  getEffectiveOpenAiKey,
} from "@/lib/agent/engine";

type RouteContext = { params: Promise<{ storeId: string }> };

const testAiSchema = z.object({
  provider: z.enum(["auto", "gemini", "openai"]).default("auto"),
  model: z.string().trim().max(80).optional(),
});

function sanitizeProviderError(raw: string, secrets: string[]): string {
  let clean = raw;
  for (const s of secrets) {
    if (s && s.length >= 6) {
      clean = clean.split(s).join("[REDACTED]");
    }
  }
  return clean.slice(0, 220);
}

export async function POST(request: Request, context: RouteContext) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const startedAt = Date.now();
  try {
    const { storeId } = await context.params;
    const store = await getDb().getStoreById(storeId);
    if (!store) {
      return NextResponse.json({ error: "Tienda no encontrada" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = testAiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Parámetros de prueba inválidos" },
        { status: 400 },
      );
    }

    const geminiKey = getEffectiveGeminiKey(store);
    const openaiKey = getEffectiveOpenAiKey(store);
    const requested = parsed.data.provider;

    let chosen: "gemini" | "openai" | null = null;
    if (requested === "gemini") {
      chosen = geminiKey ? "gemini" : null;
    } else if (requested === "openai") {
      chosen = openaiKey ? "openai" : null;
    } else {
      if (store.aiProvider === "openai" && openaiKey) chosen = "openai";
      else if (geminiKey) chosen = "gemini";
      else if (openaiKey) chosen = "openai";
    }

    if (!chosen) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "No hay ninguna API key de Gemini ni OpenAI guardada todavía. Pega tu clave y pulsa Guardar cambios antes de probar.",
        },
        { status: 400 },
      );
    }

    if (chosen === "gemini") {
      const model =
        parsed.data.model?.trim() || store.aiModel.trim() || "gemini-2.5-flash";
      try {
        const ai = new GoogleGenAI({ apiKey: geminiKey });
        const resp = await ai.models.generateContent({
          model,
          contents: "Responde únicamente con: OK",
          config: { temperature: 0 },
        });
        const text = resp.text?.trim() || "OK";
        return NextResponse.json({
          ok: true,
          provider: "gemini",
          model,
          replyPreview: text.slice(0, 40),
          latencyMs: Date.now() - startedAt,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error de conexión con Gemini";
        return NextResponse.json(
          {
            ok: false,
            error: `Gemini (${model}) falló: ${sanitizeProviderError(msg, [geminiKey, openaiKey])}`,
          },
          { status: 502 },
        );
      }
    }

    const model =
      parsed.data.model?.trim() || store.aiModel.trim() || "gpt-4o-mini";
    try {
      const client = new OpenAI({ apiKey: openaiKey });
      const completion = await client.chat.completions.create({
        model,
        temperature: 0,
        max_tokens: 16,
        messages: [{ role: "user", content: "Responde únicamente con: OK" }],
      });
      const text = completion.choices[0]?.message?.content?.trim() || "OK";
      return NextResponse.json({
        ok: true,
        provider: "openai",
        model,
        replyPreview: text.slice(0, 40),
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error de conexión con OpenAI";
      return NextResponse.json(
        {
          ok: false,
          error: `OpenAI (${model}) falló: ${sanitizeProviderError(msg, [geminiKey, openaiKey])}`,
        },
        { status: 502 },
      );
    }
  } catch (err) {
    console.error(
      "[POST /api/stores/:id/test-ai]",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { ok: false, error: "Error interno al probar la conexión IA" },
      { status: 500 },
    );
  }
}
