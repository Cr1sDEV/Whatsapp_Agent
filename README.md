# Mostrador — Agente de WhatsApp para Tiendas (Multi-tienda SaaS)

Plataforma web **multi-tienda** para conectar el catálogo real de cada negocio (productos, variantes, precios y stock) a **WhatsApp Cloud API (Meta)** y probar las respuestas del agente en tiempo real desde un simulador integrado.

[Probar la demo](https://whatsapp-agent-olive-gamma.vercel.app/) · [Chat real en WhatsApp](portafolio/04-chat-real.png) · [Panel y simulador](portafolio/06-simulador.png)

![Portada de Mostrador con su asistente 3D](portafolio/01-portada.png)

---

## Capacidades principales

- **Multi-tienda (SaaS):** cada tienda tiene su catálogo aislado, moneda (`ARS`, `USD`, `MXN`, `CLP`, `EUR`), horarios, política de envíos, medios de pago, tono del agente y webhook propio.
- **Catálogo inteligente con herramientas reales:** el agente consulta en vivo `search_catalog`, `get_product_details`, `list_categories` y `get_store_info` en la base de datos de la tienda (sin inventar precios ni stock).
- **Múltiples motores de IA + modo local:** compatible con **Google Gemini** (`@google/genai`), **OpenAI** (`openai`) y un **motor local determinístico** para probar sin API key. Puedes pegar tu API Key directamente desde la pestaña **Configuración** del panel o usar variables de entorno.
- **Webhook oficial de Meta WhatsApp Cloud API:**
  - Endpoint por tienda: `/api/webhooks/whatsapp/[storeSlug]`
  - Verificación `GET` (`hub.verify_token` comparado en tiempo constante)
  - Validación de firma `X-Hub-Signature-256` (`HMAC-SHA256` con `crypto.timingSafeEqual`)
  - Idempotencia por `wamid` (`storeId_externalMessageId`) para evitar respuestas duplicadas.
- **Simulador de WhatsApp integrado:** prueba consultas de clientes en vivo antes de conectar un número real.

---

## Inicio rápido en local

### Linux / macOS
```bash
npm install
cp .env.example .env
npx prisma db push
npm run db:seed
npm run dev
```

### Windows (PowerShell)
> Si PowerShell bloquea `npm.ps1`, usa `npm.cmd` y `npx.cmd`.
```powershell
npm.cmd install
Copy-Item .env.example .env
npx.cmd prisma db push
npm.cmd run db:seed
npm.cmd run dev
```

Abre `http://localhost:3000` para ver la portada interactiva. **Probar demo** consulta el catálogo de Calzado Sur con el motor local, sin guardar mensajes ni utilizar claves de IA. **Ver chat real** abre la captura original de WhatsApp. La animación de Three.js se puede pausar y tiene una versión estática para navegadores sin WebGL o con movimiento reducido.

Entra a `http://localhost:3000/panel` para administrar **Calzado Sur** y **Café Origen**. Pulsa el nombre de un producto para desplegar sus variantes, precios y stock. Puedes configurar Gemini u OpenAI en **Configuración → Claves de API de IA**.

## Acceso de administrador

La portada y la demo de Calzado Sur son públicas. El panel y las rutas de tiendas requieren una sesión de administrador. La sesión dura ocho horas. **Cerrar sesión** la revoca en el servidor.

Para configurar una instalación propia, ejecuta `node scripts/admin-key.mjs` una sola vez. El script guarda la clave aleatoria en `~/.mostrador/clave-panel.txt` y muestra la línea `ADMIN_KEY_SHA256`. Copia esa línea en `.env.local` o en el entorno del servidor. Reinicia el servidor y utiliza la clave del archivo en `/acceso`. Nunca subas la clave privada al repositorio.

La huella de `src/lib/admin/owner.json` se utiliza exclusivamente para el dominio original de producción en Vercel. `ADMIN_KEY_SHA256` tiene prioridad y permite cambiar la clave sin modificar código. Sin una huella configurada para el entorno, el panel permanece cerrado. El webhook de WhatsApp requiere el **App Secret** de Meta para procesar mensajes firmados.

---

## Despliegue en producción (con Webhook real de WhatsApp)

> **¿Por qué no GitHub Pages?** GitHub Pages solo sirve archivos estáticos y no puede ejecutar Node.js, Prisma ni recibir peticiones `POST` de webhooks de Meta. Para que el bot responda en WhatsApp necesitas un hosting con servidor Node.js.

### Opción 1: Render (incluye `render.yaml`)
1. Crea una cuenta en [Render](https://render.com) y conecta este repositorio.
2. Elige **New → Blueprint** (detecta automáticamente `render.yaml`) o **Web Service**:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start:render`
3. *(Opcional)* Agrega `GEMINI_API_KEY` u `OPENAI_API_KEY` en **Environment**, o cárgala luego desde la pestaña **Configuración** de la web.
4. Al finalizar tendrás una URL pública `https://tu-app.onrender.com` lista para pegar en Meta Developers.

> **Nota sobre SQLite vs PostgreSQL:** en el plan gratuito de Render el disco local es efímero (si se reinicia el servicio, SQLite vuelve al seed inicial). Para persistencia permanente en Render o para desplegar en **Vercel**, conecta una base **PostgreSQL** en `DATABASE_URL` y cambia `provider = "postgresql"` en `prisma/schema.prisma`.

### Opción 2: Vercel + Firebase Cloud Firestore (recomendado si ya tienes ambos)
El proyecto detecta automáticamente si hay credenciales de Firebase configuradas:
- **Sin variables de Firebase (local):** usa **SQLite** con Prisma.
- **Con variables de Firebase (Vercel o local):** cambia automáticamente a **Cloud Firestore** (`firebase-admin`) y siembra las 2 tiendas iniciales si la base está vacía.

1. En **Firebase Console** → tu proyecto → **Configuración del proyecto (engranaje) → Cuentas de servicio**, haz clic en **Generar nueva clave privada** (descarga un `.json`).
2. Importa este repositorio en [Vercel](https://vercel.com) y en **Settings → Environment Variables** agrega estas 3 variables tomadas de ese JSON:
   - `FIREBASE_PROJECT_ID` = `project_id`
   - `FIREBASE_CLIENT_EMAIL` = `client_email`
   - `FIREBASE_PRIVATE_KEY` = `private_key` (tal cual aparece, incluyendo `-----BEGIN PRIVATE KEY-----...`)
   *(Alternativa: pega todo el JSON en una sola variable `FIREBASE_SERVICE_ACCOUNT_JSON`.)*
3. *(Opcional)* Agrega `GEMINI_API_KEY` u `OPENAI_API_KEY`, o cárgala luego desde la pestaña **Configuración** de tu web desplegada.
4. Haz **Redeploy** en Vercel; en el pie del panel izquierdo verás el indicador `Base: Cloud Firestore`.

---

## Conectar WhatsApp Cloud API (Meta)

1. En [Meta for Developers](https://developers.facebook.com/apps), crea una app de tipo **Negocios** y agrega el producto **WhatsApp**.
2. En **Abrir panel → WhatsApp**, copia:
   - **URL de Callback del Webhook:** `https://TU-DOMINIO/api/webhooks/whatsapp/<slug-de-tu-tienda>`
   - **Verify Token:** generado automáticamente para tu tienda.
3. En Meta → **WhatsApp → Configuración → Webhook**, pega ambos valores, verifica y **suscribe el campo `messages`**.
4. Pega tu **Phone Number ID**, **Access Token** y **App Secret** en Mostrador y guarda.

---

## Verificación automatizada

Usa un servidor local con una base de pruebas independiente y las dos tiendas de ejemplo. Define `VERIFY_ADMIN_KEY` con la clave de prueba y, si el servidor usa otro puerto, indica su URL en `VERIFY_BASE_URL`. El verificador modifica temporalmente productos, credenciales y conversaciones de prueba.

```bash
npm run verify
```

Ejecuta `scripts/verify.ts` para comprobar redacción de secretos, aislamiento multi-tenant entre tiendas, simulador y verificación/firma/idempotencia del webhook.
