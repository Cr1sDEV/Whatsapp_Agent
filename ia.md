# Contexto del proyecto para IAs — Mostrador

> Este documento resume la arquitectura, entorno local, invariantes de seguridad y convenciones de **Mostrador** para que cualquier agente de IA pueda continuar el desarrollo sin re-descubrir decisiones previas.

---

## 1. Qué es este proyecto

**Mostrador** es una plataforma **multi-tienda (SaaS)** de agentes conversacionales de **WhatsApp** especializados en **catálogo inteligente para tiendas**. Soporta **almacenamiento dual automático** a través de `src/lib/db/index.ts`:
- **SQLite (Prisma)** en local cuando no hay credenciales de Firebase.
- **Cloud Firestore (`firebase-admin`)** en Vercel/producción en cuanto se configuran `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY` (o `FIREBASE_SERVICE_ACCOUNT_JSON`).

Cada tienda tiene su propio aislamiento en base de datos:
- Catálogo independiente (`Product` + `ProductVariant` con SKU único por tienda, precio en centavos y stock en vivo).
- Configuración comercial y de personalidad (`currency`, `locale`, `businessHours`, `shippingInfo`, `paymentInfo`, `tonePrompt`).
- Motor de IA configurable por tienda (`aiProvider`: `auto | gemini | openai | local`, `aiModel`, `geminiApiKey` y `openaiApiKey` editables desde **Configuración** o mediante `.env`).
- Credenciales y webhook dedicado de **WhatsApp Cloud API (Meta)**: `/api/webhooks/whatsapp/[storeSlug]`.
- Simulador estilo WhatsApp integrado en vivo en el panel derecho para probar el agente sin esperar verificación de Meta.

---

## 2. Entorno local y comandos (Windows)

- **SO:** Windows (PowerShell 5.1).
- **Node.js portátil:** Instalado en `%LOCALAPPDATA%\Programs\nodejs` (`node v22.24.0`, `npm 10.9.9`).
- **Regla crítica de PowerShell:** La política de ejecución local bloquea `npm.ps1` / `npx.ps1`. **Usa siempre `npm.cmd` y `npx.cmd`**, y antepón el directorio de Node al `PATH` si una sesión nueva no lo cargó:

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\nodejs;" + $env:Path
npm.cmd run dev
```

### Scripts principales (`package.json`)
- `npm.cmd run dev` — Inicia Next.js en desarrollo (`http://localhost:3000`).
- `npm.cmd run build` — Compila la build de producción.
- `npm.cmd run start` — Sirve la build de producción.
- `npm.cmd run start:render` — Ejecuta `prisma db push`, siembra si la BD está vacía (`SEED_ONLY_IF_EMPTY=true`) y arranca en `0.0.0.0:$PORT`.
- `npm.cmd run db:push` — Sincroniza `prisma/schema.prisma` contra SQLite (`prisma/dev.db`).
- `npm.cmd run db:seed` — Siembra las 2 tiendas de ejemplo de forma idempotente (`Calzado Sur` en ARS y `Café Origen` en USD).
- `npm.cmd run verify` — Ejecuta `scripts/verify.ts` contra un servidor corriendo en `http://127.0.0.1:3000` (o `VERIFY_BASE_URL`).

### Variables de entorno (`.env`)
- `DATABASE_URL="file:./dev.db"` (Prisma resuelve relativo a `prisma/`).
- `GEMINI_API_KEY=""` (opcional; si falta o falla, el agente usa `openai` o el modo catálogo local).
- `OPENAI_API_KEY=""` (opcional).
- `WHATSAPP_GRAPH_VERSION="v22.0"` (versión de Graph API usada en `src/lib/whatsapp/cloud-api.ts`).

---

## 3. Mapa de archivos clave

```text
render.yaml                             # Blueprint de despliegue para Render.com
README.md                               # Guía principal del repositorio en GitHub
prisma/
  schema.prisma                         # Modelos Store, Product, ProductVariant, Conversation, Message
  seed.ts                               # Seed idempotente (respeta SEED_ONLY_IF_EMPTY=true)
scripts/
  verify.ts                             # Suite de verificación de API, aislamiento multi-tenant y webhook HMAC
src/
  types/mostrador.ts                    # Tipos compartidos en el cliente
  lib/
    db/
      types.ts                          # Tipos unificados, errores tipados e interfaz DatabaseRepository
      seed-data.ts                      # Datos semilla compartidos (Calzado Sur y Café Origen)
      firestore-client.ts               # Inicialización singleton firebase-admin y detección de entorno
      firestore-repo.ts                 # Adaptador Cloud Firestore (auto-seed + idempotencia atómica wamid)
      prisma-repo.ts                    # Adaptador SQLite vía Prisma
      index.ts                          # getDb(): elige Firestore si está configurado o Prisma SQLite
    prisma.ts                           # Singleton de PrismaClient
    format.ts                           # formatPriceCents, slugify, normalizeText, generateVerifyToken
    client-format.ts                    # Formateadores seguros para componentes "use client"
    validation.ts                       # Esquemas Zod estrictos (stores, products, variants, simulator)
    redaction.ts                        # serializeStore(): redacta whatsappAccessToken y whatsappAppSecret
    agent/
      catalog-tools.ts                  # searchCatalog, getProductDetails, listCategories, getStoreInfo
      engine.ts                         # generateStoreReply(): Gemini (@google/genai), OpenAI y fallback local
    whatsapp/
      cloud-api.ts                      # verifyWebhookSignature, safeEqualToken, extractIncomingTextMessages, sendWhatsAppTextMessage
  app/
    layout.tsx                          # Fuente Bricolage_Grotesque + Plus_Jakarta_Sans, <html lang="es">
    globals.css                         # Tokens de diseño, layout 3 zonas, tabla responsiva, dialog y simulator
    page.tsx                            # Server Component inicial (carga tiendas y catálogo de la primera tienda)
    api/
      stores/route.ts                   # GET, POST
      stores/[storeId]/route.ts         # GET, PATCH, DELETE (incluye claves IA y replicación opcional)
      stores/[storeId]/test-ai/route.ts # POST (prueba conectividad real contra Gemini u OpenAI)
      stores/[storeId]/products/route.ts                # GET (filtros q/category/inStock), POST
      stores/[storeId]/products/[productId]/route.ts    # PATCH, DELETE (scoped por storeId)
      stores/[storeId]/simulator/route.ts               # GET, POST, DELETE
      webhooks/whatsapp/[storeSlug]/route.ts            # GET (verificación Meta), POST (mensajes + firma + idempotencia)
  components/
    MostradorApp.tsx                    # Orquestador de tiendas, pestañas, modales y simulador
    StoreRail.tsx                       # Rail izquierdo (#0E2A22) selector de tiendas
    CatalogPanel.tsx                    # Buscador, filtros y tabla responsiva de productos/variantes
    ProductDialog.tsx                   # <dialog> nativo para crear/editar producto y sus variantes
    StoreDialog.tsx                     # <dialog> nativo para crear tienda nueva
    StoreSettingsPanel.tsx              # Configuración comercial, tono y proveedor de IA
    WhatsAppSetupPanel.tsx              # URL webhook, Verify Token, credenciales redactadas y prueba GET local
    WhatsAppSimulator.tsx               # Chat simulador WhatsApp en vivo a la derecha
```

---

## 4. Decisiones de datos e invariantes

1. **Precios en centavos enteros (`Int`):** Tanto `Product.basePriceCents` como `ProductVariant.priceCents` se guardan en centavos para evitar errores de punto flotante. En la UI se dividen/multiplican por 100 al mostrar o editar.
2. **`storeId` denormalizado en tablas hijas:** `ProductVariant` y `Message` incluyen `storeId` directo además de su relación padre para garantizar aislamiento rápido por tienda e índices únicos por tenant:
   - `ProductVariant`: `@@unique([storeId, sku])` (un SKU no puede repetirse dentro de la misma tienda, pero dos tiendas distintas sí pueden tener el mismo SKU).
   - `Conversation`: `@@unique([storeId, customerPhone, channel])`.
   - `Message`: `@@unique([storeId, externalMessageId])` para idempotencia del `wamid` de WhatsApp.
3. **Motor de agente con herramientas reales:** En `src/lib/agent/engine.ts`, tanto Gemini (`@google/genai`), OpenAI (`openai`) y el motor local determinístico (`runLocalCatalogAgent`) consultan exclusivamente `src/lib/agent/catalog-tools.ts` filtrado por `store.id`. Si una API key falta o falla por red/cuota, cae a `local` / `local-fallback` sin romper el flujo.

---

## 5. Controles de seguridad implementados (OWASP / API)

- **Aislamiento multi-tenant (API1 / A01):** Toda lectura, edición o borrado de producto valida pertenencia (`where: { id: productId, storeId }` o `deleteMany({ where: { id: productId, storeId } })`), devolviendo `404` si un producto pertenece a otra tienda.
- **Redacción de secretos (API3 / A02):** `serializeStore()` en `src/lib/redaction.ts` **nunca** devuelve `whatsappAccessToken`, `whatsappAppSecret`, `geminiApiKey` ni `openaiApiKey` en respuestas API ni props SSR; solo expone flags `has*` y vistas previas `••••XXXX`.
- **Validación estricta de entrada (API3 / API4 / A05):** Todos los endpoints validan con `zod` (`src/lib/validation.ts`), aceptando listas explícitas de campos permitidos y límites de longitud/cantidad.
- **Firma de webhook Meta (A08):** `POST /api/webhooks/whatsapp/[storeSlug]` lee el `rawBody` (`request.text()`) y, si `store.whatsappAppSecret` está configurado, exige `X-Hub-Signature-256` validado con `crypto.timingSafeEqual` (`verifyWebhookSignature`). En `GET`, `hub.verify_token` también se compara con `crypto.timingSafeEqual` (`safeEqualToken`).
- **Idempotencia de mensajes (API6):** Cada `wamid` entrante se busca por `storeId_externalMessageId`; si ya existe, se omite (`skippedDuplicates`) para evitar respuestas duplicadas cuando Meta reintenta entregas.
- **Cabeceras HTTP de seguridad (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.

---

## 6. Convenciones de interfaz (`frontend-design` + `modern-web-guidance`)

- **Estética:** Layout asimétrico de 3 columnas en desktop (`Rail #0E2A22` | `Panel de trabajo #F5F7F5` | `Simulador WhatsApp #EAE5DC`), sin tarjetas repetitivas con sombras genéricas ni etiquetas ALL-CAPS decorativas.
- **Diálogos nativos:** Se usa `<dialog closedby="any" ...>` abierto con `.showModal()` más el fallback JS de click-outside para navegadores sin soporte de `closedby`.
- **Tablas responsivas:** `.table-wrapper` usa `container-type: inline-size` y `@container (width < 600px)` para pasar a vista apilada con encabezados sticky y `tabular-nums`.
- **Accesibilidad:** Pestañas con `role="tablist"`, `role="tab"`, navegación por flechas (`ArrowLeft`/`ArrowRight`), indicador inferior dibujado con `border-block-end` (compatible con forced colors), `aria-live="polite"` para anunciar respuestas del simulador y respeto a `prefers-reduced-motion`.

---

## 7. Próximos pasos recomendados (Roadmap)

Si el usuario pide expandir **Mostrador**, estos son los siguientes módulos naturales sobre la base actual:
1. **Autenticación y roles de usuario:** Agregar `User` y `StoreMember` (ej. Auth.js / sesión con cookie `HttpOnly`) y proteger `/api/stores/*` y el panel web por usuario autenticado (manteniendo públicos solo `/api/webhooks/whatsapp/[storeSlug]`).
2. **Toma de pedidos y carrito por chat:** Modelos `Cart`, `Order` y `OrderItem`, más herramientas nuevas en `catalog-tools.ts` (`add_to_cart`, `create_order`, `get_order_status`) con descuento atómico de `ProductVariant.stock` dentro de `prisma.$transaction`.
3. **Links de pago y notificaciones:** Integración con Mercado Pago / Stripe para generar preferencias de pago y webhooks de confirmación que actualicen el estado del pedido y notifiquen por WhatsApp.
4. **Inbox de conversaciones y derivación humana (Handoff):** Pestaña para ver chats reales de `channel: "whatsapp"` y pausar/reanudar la respuesta automática de la IA cuando atiende un humano.
5. **Despliegue en producción:** Migrar `datasource db` de `sqlite` a `postgresql` en `prisma/schema.prisma`, cifrar `whatsappAccessToken` y `whatsappAppSecret` en reposo con clave KMS/AES-GCM, y activar rate limiting en el webhook y simulador.
