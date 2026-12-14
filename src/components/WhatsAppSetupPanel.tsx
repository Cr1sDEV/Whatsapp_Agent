"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ShieldCheck } from "lucide-react";
import type { StoreItem } from "@/types/mostrador";

interface WhatsAppSetupPanelProps {
  store: StoreItem;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function WhatsAppSetupPanel({ store, onSave }: WhatsAppSetupPanelProps) {
  const [origin, setOrigin] = useState("https://tu-dominio.com");
  const [phoneNumberId, setPhoneNumberId] = useState(
    store.whatsappPhoneNumberId ?? "",
  );
  const [verifyToken, setVerifyToken] = useState(store.whatsappVerifyToken);
  const [accessToken, setAccessToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setPhoneNumberId(store.whatsappPhoneNumberId ?? "");
    setVerifyToken(store.whatsappVerifyToken);
    setAccessToken("");
    setAppSecret("");
    setFeedback(null);
  }, [store]);

  const webhookUrl = `${origin}/api/webhooks/whatsapp/${store.slug}`;

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        whatsappPhoneNumberId: phoneNumberId.trim() || null,
        whatsappVerifyToken: verifyToken.trim(),
      };
      if (accessToken.trim()) {
        payload.whatsappAccessToken = accessToken.trim();
      }
      if (appSecret.trim()) {
        payload.whatsappAppSecret = appSecret.trim();
      }
      await onSave(payload);
      setAccessToken("");
      setAppSecret("");
      setFeedback({
        type: "ok",
        text: "Credenciales de WhatsApp Cloud API actualizadas.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Error al guardar credenciales de WhatsApp",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWebhook() {
    setTesting(true);
    setFeedback(null);
    try {
      const challenge = "mostrador_ok_123";
      const url = `/api/webhooks/whatsapp/${encodeURIComponent(
        store.slug,
      )}?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(
        verifyToken.trim(),
      )}&hub.challenge=${challenge}`;
      const res = await fetch(url);
      const body = await res.text();
      if (res.ok && body === challenge) {
        setFeedback({
          type: "ok",
          text: `Verificación exitosa (HTTP 200): el webhook respondió el challenge "${body}".`,
        });
      } else {
        setFeedback({
          type: "err",
          text: `La verificación devolvió HTTP ${res.status}. Guarda el Verify Token si lo modificaste.`,
        });
      }
    } catch {
      setFeedback({
        type: "err",
        text: "No se pudo conectar con el endpoint local del webhook.",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <form className="form-panel" onSubmit={handleSave}>
      <div>
        <h2 style={{ fontSize: "1.15rem" }}>Conexión WhatsApp Cloud API (Meta)</h2>
        <p style={{ color: "var(--ink-secondary)", fontSize: "0.88rem", marginTop: "0.2rem" }}>
          Cada tienda tiene su propio webhook aislado. Copia esta URL en Meta Developers bajo WhatsApp → Configuración → Webhook.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`status-banner ${
            feedback.type === "ok" ? "status-banner-ok" : "status-banner-err"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="field">
        <label>URL de Callback del Webhook</label>
        <div className="code-box">
          <span>{webhookUrl}</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => copyText("url", webhookUrl)}
          >
            {copiedField === "url" ? <Check size={15} /> : <Copy size={15} />}
            {copiedField === "url" ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="wa-verify-token">Token de verificación (Verify Token)</label>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            id="wa-verify-token"
            type="text"
            className="input"
            style={{ flex: 1 }}
            required
            minLength={8}
            value={verifyToken}
            onChange={(e) => setVerifyToken(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => copyText("token", verifyToken)}
          >
            {copiedField === "token" ? <Check size={15} /> : <Copy size={15} />}
            {copiedField === "token" ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="wa-phone-id">Phone Number ID</label>
          <span id="wa-phone-hint" className="hint">
            Identificador numérico del teléfono en Meta.
          </span>
          <input
            id="wa-phone-id"
            type="text"
            className="input tabular"
            aria-describedby="wa-phone-hint"
            value={phoneNumberId}
            onChange={(e) => setPhoneNumberId(e.target.value)}
            placeholder="Ej. 518934011294810"
          />
        </div>

        <div className="field">
          <label htmlFor="wa-access-token">
            Access Token {store.hasWhatsappAccessToken ? `(guardado ${store.whatsappAccessTokenPreview})` : ""}
          </label>
          <span id="wa-access-hint" className="hint">
            Déjalo vacío para conservar el token actual.
          </span>
          <input
            id="wa-access-token"
            type="password"
            className="input"
            aria-describedby="wa-access-hint"
            autoComplete="off"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder={
              store.hasWhatsappAccessToken
                ? "Token protegido guardado"
                : "EAA..."
            }
          />
        </div>

        <div className="field field-full">
          <label htmlFor="wa-app-secret">
            App Secret de Meta {store.hasWhatsappAppSecret ? "(firma HMAC activa)" : "(opcional, recomendado en producción)"}
          </label>
          <span id="wa-secret-hint" className="hint">
            Cuando está configurado, el webhook valida X-Hub-Signature-256 con HMAC-SHA256 en cada mensaje entrante.
          </span>
          <input
            id="wa-app-secret"
            type="password"
            className="input"
            aria-describedby="wa-secret-hint"
            autoComplete="off"
            value={appSecret}
            onChange={(e) => setAppSecret(e.target.value)}
            placeholder={
              store.hasWhatsappAppSecret
                ? "Secreto protegido guardado"
                : "App Secret de Meta Developers"
            }
          />
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", justifyContent: "space-between" }}>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={testing}
          onClick={handleTestWebhook}
        >
          <ShieldCheck size={16} aria-hidden="true" />
          {testing ? "Verificando..." : "Probar verificación del webhook"}
        </button>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Guardando..." : "Guardar credenciales"}
        </button>
      </div>
    </form>
  );
}
