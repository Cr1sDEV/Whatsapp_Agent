import assert from "node:assert/strict";
import crypto from "node:crypto";
import { getDb } from "../src/lib/db";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const db = getDb();
const origin = new URL(BASE_URL).origin;
let cookie = "";

async function adminFetch(url: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set("origin", origin);
  headers.set("cookie", cookie);
  return fetch(url, { ...options, headers, redirect: "error" });
}

function signBody(rawBody: string, secret: string): string {
  return `sha256=${crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex")}`;
}

async function main() {
  console.log(`Ejecutando verificación integral contra ${BASE_URL}...`);

  const adminKey = process.env.VERIFY_ADMIN_KEY;
  assert.ok(adminKey, "Define VERIFY_ADMIN_KEY con la clave del entorno de prueba.");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(BASE_URL).hostname),
    "La verificación que modifica productos y credenciales solo admite un servidor local de prueba.");
  const anonymous = await fetch(`${BASE_URL}/api/stores`);
  assert.equal(anonymous.status, 401);
  const login = await fetch(`${BASE_URL}/api/session`, {
    method: "POST", redirect: "error",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ key: adminKey }),
  });
  assert.equal(login.status, 204);
  cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
  assert.ok(cookie);
  const invalidOrigin = await fetch(`${BASE_URL}/api/session`, {
    method: "DELETE", headers: { origin: "https://example.invalid", cookie },
  });
  assert.equal(invalidOrigin.status, 403);
  console.log("✔ 0. Acceso privado y validación de origen verificados.");

  // 1. GET /api/stores y verificación de redacción de secretos
  const storesRes = await adminFetch(`${BASE_URL}/api/stores`);
  assert.equal(storesRes.status, 200, "GET /api/stores debe devolver 200");
  const storesJson = (await storesRes.json()) as {
    stores: Array<Record<string, unknown>>;
  };
  assert.ok(storesJson.stores.length >= 2, "Debe haber al menos 2 tiendas semilla");

  const storeA = storesJson.stores.find((s) => s.slug === "calzado-sur");
  const storeB = storesJson.stores.find((s) => s.slug === "cafe-origen");
  assert.ok(storeA && storeB, "Deben existir calzado-sur y cafe-origen");

  for (const s of storesJson.stores) {
    assert.equal(
      "whatsappAccessToken" in s,
      false,
      "whatsappAccessToken nunca debe exponerse en la respuesta pública",
    );
    assert.equal(
      "whatsappAppSecret" in s,
      false,
      "whatsappAppSecret nunca debe exponerse en la respuesta pública",
    );
    assert.equal(
      "geminiApiKey" in s,
      false,
      "geminiApiKey nunca debe exponerse en la respuesta pública",
    );
    assert.equal(
      "openaiApiKey" in s,
      false,
      "openaiApiKey nunca debe exponerse en la respuesta pública",
    );
  }
  console.log("✔ 1. Redacción de secretos y tiendas semilla verificadas.");

  const storeAId = String(storeA.id);
  const storeBId = String(storeB.id);
  const verifyTokenA = String(storeA.whatsappVerifyToken);

  // 1b. Verificar guardado y redacción de geminiApiKey desde el endpoint PATCH
  const fakeAiKey = "AIzaTestMostradorSecret1234";
  const saveKeyRes = await adminFetch(`${BASE_URL}/api/stores/${storeAId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ geminiApiKey: fakeAiKey }),
  });
  assert.equal(saveKeyRes.status, 200);
  const saveKeyJson = (await saveKeyRes.json()) as {
    store: Record<string, unknown>;
  };
  assert.equal("geminiApiKey" in saveKeyJson.store, false);
  assert.equal(saveKeyJson.store.hasGeminiApiKey, true);
  assert.equal(saveKeyJson.store.geminiApiKeyPreview, "••••1234");

  await adminFetch(`${BASE_URL}/api/stores/${storeAId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clearGeminiApiKey: true }),
  });
  console.log("✔ 1b. Guardado y redacción de API key de IA verificados.");

  // 2. Crear producto temporal en tienda A y verificar aislamiento multi-tenant
  const testSku = `TST-${Date.now()}`;
  const createProdRes = await adminFetch(`${BASE_URL}/api/stores/${storeAId}/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Mocasín Prueba Verificación",
      category: "Zapatos",
      description: "Producto temporal para prueba de aislamiento.",
      basePriceCents: 8500000,
      variants: [
        {
          sku: testSku,
          label: "Marrón · Talle 41",
          priceCents: 8500000,
          stock: 4,
          active: true,
        },
      ],
    }),
  });
  assert.equal(createProdRes.status, 201, "POST producto debe devolver 201");
  const createdProd = (await createProdRes.json()) as {
    product: { id: string; name: string };
  };
  const testProductId = createdProd.product.id;

  // Intentar PATCH y DELETE del producto de tienda A desde la ruta de tienda B (OWASP API1)
  const crossPatch = await adminFetch(
    `${BASE_URL}/api/stores/${storeBId}/products/${testProductId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Hackeado" }),
    },
  );
  assert.equal(crossPatch.status, 404, "PATCH cross-tenant debe devolver 404");

  const crossDelete = await adminFetch(
    `${BASE_URL}/api/stores/${storeBId}/products/${testProductId}`,
    { method: "DELETE" },
  );
  assert.equal(crossDelete.status, 404, "DELETE cross-tenant debe devolver 404");

  // Verificar que el producto sigue intacto en tienda A
  const listARes = await adminFetch(`${BASE_URL}/api/stores/${storeAId}/products?q=${testSku}`);
  assert.equal(listARes.status, 200);
  const listAJson = (await listARes.json()) as {
    products: Array<{ id: string; name: string }>;
  };
  assert.equal(listAJson.products.length, 1);
  assert.equal(listAJson.products[0].name, "Mocasín Prueba Verificación");
  console.log("✔ 2. CRUD de productos y aislamiento multi-tenant (OWASP API1) verificados.");

  // 3. Prueba del agente en el simulador
  const simRes = await adminFetch(`${BASE_URL}/api/stores/${storeAId}/simulator`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "¿Tienen Zapatilla Urbana Andes en talle 41?",
    }),
  });
  assert.equal(simRes.status, 200, "POST simulador debe devolver 200");
  const simJson = (await simRes.json()) as {
    assistantMessage: { content: string; toolsUsed: string[]; providerUsed: string };
  };
  assert.ok(
    simJson.assistantMessage.toolsUsed.length > 0,
    "El agente debe invocar herramientas de catálogo",
  );
  assert.ok(
    /Andes/i.test(simJson.assistantMessage.content) &&
      /98\.?000/.test(simJson.assistantMessage.content),
    "La respuesta debe reflejar el producto y precio real del catálogo",
  );
  console.log(
    `✔ 3. Simulador verificado (motor: ${simJson.assistantMessage.providerUsed}, tools: ${simJson.assistantMessage.toolsUsed.join(", ")}).`,
  );

  // 4. Pruebas de seguridad del webhook de WhatsApp (GET + POST HMAC + Idempotencia wamid)
  const badVerify = await fetch(
    `${BASE_URL}/api/webhooks/whatsapp/calzado-sur?hub.mode=subscribe&hub.verify_token=token_invalido&hub.challenge=12345`,
  );
  assert.equal(badVerify.status, 403, "GET webhook con token inválido debe devolver 403");

  const challenge = `challenge_${Date.now()}`;
  const goodVerify = await fetch(
    `${BASE_URL}/api/webhooks/whatsapp/calzado-sur?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(
      verifyTokenA,
    )}&hub.challenge=${challenge}`,
  );
  assert.equal(goodVerify.status, 200, "GET webhook con token válido debe devolver 200");
  assert.equal(await goodVerify.text(), challenge);

  // Configurar App Secret temporal para probar firma HMAC-SHA256
  const tempSecret = "verify_secret_mostrador_12345";
  const patchSecretRes = await adminFetch(`${BASE_URL}/api/stores/${storeAId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ whatsappAppSecret: tempSecret }),
  });
  assert.equal(patchSecretRes.status, 200);

  const wamid = `wamid.verify.${Date.now()}`;
  const testPhone = "5491100009999";
  const webhookPayload = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        id: "123456789",
        changes: [
          {
            field: "messages",
            value: {
              contacts: [{ wa_id: testPhone, profile: { name: "Test Bot" } }],
              messages: [
                {
                  id: wamid,
                  from: testPhone,
                  type: "text",
                  text: { body: "¿Cuánto sale el Kit Limpieza Gamuza?" },
                },
              ],
            },
          },
        ],
      },
    ],
  });

  const badSigRes = await fetch(`${BASE_URL}/api/webhooks/whatsapp/calzado-sur`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hub-signature-256": "sha256=0000000000000000000000000000000000000000000000000000000000000000",
    },
    body: webhookPayload,
  });
  assert.equal(badSigRes.status, 401, "POST webhook con firma inválida debe devolver 401");

  const validSig = signBody(webhookPayload, tempSecret);
  const firstPostRes = await fetch(`${BASE_URL}/api/webhooks/whatsapp/calzado-sur`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hub-signature-256": validSig,
    },
    body: webhookPayload,
  });
  assert.equal(firstPostRes.status, 200);
  const firstPostJson = (await firstPostRes.json()) as {
    processed: number;
    skippedDuplicates: number;
  };
  assert.equal(firstPostJson.processed, 1);
  assert.equal(firstPostJson.skippedDuplicates, 0);

  const afterFirst = await db.getConversationWithMessages(
    storeAId,
    testPhone,
    "whatsapp",
  );
  assert.equal(
    afterFirst.messages.length,
    2,
    "Debe persistir mensaje entrante + respuesta",
  );

  // Reenvío duplicado con mismo wamid -> idempotencia
  const dupPostRes = await fetch(`${BASE_URL}/api/webhooks/whatsapp/calzado-sur`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hub-signature-256": validSig,
    },
    body: webhookPayload,
  });
  assert.equal(dupPostRes.status, 200);
  const dupPostJson = (await dupPostRes.json()) as {
    processed: number;
    skippedDuplicates: number;
  };
  assert.equal(dupPostJson.processed, 0);
  assert.equal(dupPostJson.skippedDuplicates, 1);

  const afterDup = await db.getConversationWithMessages(
    storeAId,
    testPhone,
    "whatsapp",
  );
  assert.equal(
    afterDup.messages.length,
    2,
    "Un wamid duplicado no debe generar una segunda respuesta",
  );
  console.log("✔ 4. Webhook WhatsApp (verify token, HMAC-SHA256 e idempotencia wamid) verificado.");

  // 5. Limpieza de datos temporales de prueba
  await adminFetch(`${BASE_URL}/api/stores/${storeAId}/products/${testProductId}`, {
    method: "DELETE",
  });
  await adminFetch(`${BASE_URL}/api/stores/${storeAId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clearWhatsappAppSecret: true }),
  });
  await adminFetch(`${BASE_URL}/api/stores/${storeAId}/simulator`, {
    method: "DELETE",
  });
  await db.deleteConversationByPhone(storeAId, testPhone, "whatsapp");
  const logout = await adminFetch(`${BASE_URL}/api/session`, { method: "DELETE" });
  assert.equal(logout.status, 204);
  assert.equal((await adminFetch(`${BASE_URL}/api/stores`)).status, 401);
  console.log("✔ 5. Limpieza y revocación de la sesión verificadas.");
}

main().catch((err) => {
  console.error("✖ Error en verificación:", err);
  process.exit(1);
});
