import crypto from "node:crypto";
import { z } from "zod";

export interface IncomingWhatsAppTextMessage {
  wamid: string;
  from: string;
  contactName?: string;
  text: string;
}

const webhookPayloadSchema = z.object({
  object: z.string().optional(),
  entry: z
    .array(
      z.object({
        id: z.string().optional(),
        changes: z
          .array(
            z.object({
              field: z.string().optional(),
              value: z
                .object({
                  contacts: z
                    .array(
                      z.object({
                        wa_id: z.string().optional(),
                        profile: z
                          .object({
                            name: z.string().optional(),
                          })
                          .optional(),
                      }),
                    )
                    .optional(),
                  messages: z
                    .array(
                      z.object({
                        id: z.string().min(1),
                        from: z.string().min(1),
                        type: z.string(),
                        text: z
                          .object({
                            body: z.string(),
                          })
                          .optional(),
                      }),
                    )
                    .optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

export function safeEqualToken(
  provided: string | null,
  expected: string,
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!signatureHeader || !appSecret) return false;
  const expected = `sha256=${crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex")}`;

  const a = Buffer.from(signatureHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractIncomingTextMessages(
  payload: unknown,
): IncomingWhatsAppTextMessage[] {
  const parsed = webhookPayloadSchema.safeParse(payload);
  if (!parsed.success || !parsed.data.entry) {
    return [];
  }

  const out: IncomingWhatsAppTextMessage[] = [];

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value?.messages) continue;

      const contactNames = new Map<string, string>();
      for (const c of value.contacts ?? []) {
        if (c.wa_id && c.profile?.name) {
          contactNames.set(c.wa_id, c.profile.name);
        }
      }

      for (const msg of value.messages) {
        if (msg.type === "text" && msg.text?.body?.trim()) {
          out.push({
            wamid: msg.id,
            from: msg.from,
            contactName: contactNames.get(msg.from),
            text: msg.text.body.trim(),
          });
        }
      }
    }
  }

  return out;
}

export async function sendWhatsAppTextMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  body: string;
}): Promise<{ ok: boolean; status: number }> {
  const version = process.env.WHATSAPP_GRAPH_VERSION?.trim() || "v22.0";
  const url = `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(params.phoneNumberId)}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.to,
      type: "text",
      text: {
        preview_url: false,
        body: params.body.slice(0, 4096),
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.error(
      `[WhatsApp Cloud API] Fallo al enviar mensaje (HTTP ${response.status})`,
    );
    return { ok: false, status: response.status };
  }

  return { ok: true, status: response.status };
}
