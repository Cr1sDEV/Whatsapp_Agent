"use client";

import { useEffect, useState } from "react";
import { KeyRound, Sparkles, Trash2 } from "lucide-react";
import type { ProvidersConfigured, StoreItem } from "@/types/mostrador";

interface StoreSettingsPanelProps {
  store: StoreItem;
  providersConfigured: ProvidersConfigured;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function StoreSettingsPanel({
  store,
  providersConfigured,
  onSave,
}: StoreSettingsPanelProps) {
  const [name, setName] = useState(store.name);
  const [description, setDescription] = useState(store.description);
  const [currency, setCurrency] = useState(store.currency);
  const [locale, setLocale] = useState(store.locale);
  const [businessHours, setBusinessHours] = useState(store.businessHours);
  const [shippingInfo, setShippingInfo] = useState(store.shippingInfo);
  const [paymentInfo, setPaymentInfo] = useState(store.paymentInfo);
  const [tonePrompt, setTonePrompt] = useState(store.tonePrompt);
  const [aiProvider, setAiProvider] = useState(store.aiProvider);
  const [aiModel, setAiModel] = useState(store.aiModel);

  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [applyToAllStores, setApplyToAllStores] = useState(true);

  const [saving, setSaving] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    setName(store.name);
    setDescription(store.description);
    setCurrency(store.currency);
    setLocale(store.locale);
    setBusinessHours(store.businessHours);
    setShippingInfo(store.shippingInfo);
    setPaymentInfo(store.paymentInfo);
    setTonePrompt(store.tonePrompt);
    setAiProvider(store.aiProvider);
    setAiModel(store.aiModel);
    setGeminiApiKey("");
    setOpenaiApiKey("");
    setFeedback(null);
  }, [store]);

  const geminiAvailable =
    providersConfigured.gemini ||
    store.hasGeminiApiKey ||
    geminiApiKey.trim().length > 0;
  const openaiAvailable =
    providersConfigured.openai ||
    store.hasOpenaiApiKey ||
    openaiApiKey.trim().length > 0;

  function buildPayload(overrides?: Record<string, unknown>) {
    const payload: Record<string, unknown> = {
      name: name.trim(),
      description: description.trim(),
      currency,
      locale,
      businessHours: businessHours.trim(),
      shippingInfo: shippingInfo.trim(),
      paymentInfo: paymentInfo.trim(),
      tonePrompt: tonePrompt.trim(),
      aiProvider,
      aiModel: aiModel.trim(),
      applyAiKeysToAllStores: applyToAllStores,
      ...overrides,
    };

    if (geminiApiKey.trim()) {
      payload.geminiApiKey = geminiApiKey.trim();
    }
    if (openaiApiKey.trim()) {
      payload.openaiApiKey = openaiApiKey.trim();
    }
    return payload;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await onSave(buildPayload());
      setGeminiApiKey("");
      setOpenaiApiKey("");
      setFeedback({
        type: "ok",
        text: "Configuración y claves guardadas correctamente.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "No se pudieron guardar los cambios",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleClearKey(kind: "gemini" | "openai") {
    setFeedback(null);
    setSaving(true);
    try {
      await onSave(
        buildPayload(
          kind === "gemini"
            ? { clearGeminiApiKey: true }
            : { clearOpenaiApiKey: true },
        ),
      );
      setFeedback({
        type: "ok",
        text:
          kind === "gemini"
            ? "Se quitó la API key de Gemini."
            : "Se quitó la API key de OpenAI.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof Error ? err.message : "No se pudo quitar la API key",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestAi() {
    setFeedback(null);
    setTestingAi(true);
    try {
      if (geminiApiKey.trim() || openaiApiKey.trim()) {
        await onSave(buildPayload());
        setGeminiApiKey("");
        setOpenaiApiKey("");
      }

      const testProvider =
        aiProvider === "gemini" || aiProvider === "openai"
          ? aiProvider
          : "auto";

      const res = await fetch(`/api/stores/${store.id}/test-ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: testProvider,
          model: aiModel.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        provider?: string;
        model?: string;
        latencyMs?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "err",
          text: data.error || "No se pudo conectar con el proveedor de IA.",
        });
      } else {
        setFeedback({
          type: "ok",
          text: `Conexión exitosa con ${data.provider} (${data.model}) en ${data.latencyMs} ms.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Error de red al probar la conexión IA",
      });
    } finally {
      setTestingAi(false);
    }
  }

  return (
    <form className="form-panel" onSubmit={handleSubmit}>
      <div>
        <h2 style={{ fontSize: "1.15rem" }}>Identidad, claves de IA y negocio</h2>
        <p
          style={{
            color: "var(--ink-secondary)",
            fontSize: "0.88rem",
            marginTop: "0.2rem",
          }}
        >
          Pega aquí tu API Key de Gemini o OpenAI y configura los datos comerciales que usa el agente de {store.name}.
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

      <div
        style={{
          background: "var(--surface-subtle)",
          border: "1px solid var(--border-hairline)",
          borderRadius: "8px",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.85rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <KeyRound size={16} aria-hidden="true" />
          <h3 style={{ fontSize: "0.98rem" }}>
            Claves de API de IA (Gemini / OpenAI)
          </h3>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="cfg-gemini-key">
              Gemini API Key{" "}
              {store.hasGeminiApiKey
                ? `(guardada ${store.geminiApiKeyPreview})`
                : providersConfigured.gemini
                  ? "(activa en .env)"
                  : ""}
            </label>
            <span id="cfg-gemini-hint" className="hint">
              Obtén una clave en Google AI Studio (aistudio.google.com).
            </span>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <input
                id="cfg-gemini-key"
                type="password"
                className="input"
                style={{ flex: 1 }}
                autoComplete="off"
                aria-describedby="cfg-gemini-hint"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder={
                  store.hasGeminiApiKey
                    ? "Clave guardada (déjalo vacío para mantener)"
                    : "AIza..."
                }
              />
              {store.hasGeminiApiKey && (
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  aria-label="Quitar Gemini API Key"
                  disabled={saving}
                  onClick={() => void handleClearKey("gemini")}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="cfg-openai-key">
              OpenAI API Key{" "}
              {store.hasOpenaiApiKey
                ? `(guardada ${store.openaiApiKeyPreview})`
                : providersConfigured.openai
                  ? "(activa en .env)"
                  : ""}
            </label>
            <span id="cfg-openai-hint" className="hint">
              Opcional si prefieres usar GPT (platform.openai.com).
            </span>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <input
                id="cfg-openai-key"
                type="password"
                className="input"
                style={{ flex: 1 }}
                autoComplete="off"
                aria-describedby="cfg-openai-hint"
                value={openaiApiKey}
                onChange={(e) => setOpenaiApiKey(e.target.value)}
                placeholder={
                  store.hasOpenaiApiKey
                    ? "Clave guardada (déjalo vacío para mantener)"
                    : "sk-..."
                }
              />
              {store.hasOpenaiApiKey && (
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  aria-label="Quitar OpenAI API Key"
                  disabled={saving}
                  onClick={() => void handleClearKey("openai")}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="cfg-provider">Proveedor de IA</label>
            <select
              id="cfg-provider"
              className="select"
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value)}
            >
              <option value="auto">Automático (Gemini → OpenAI → Local)</option>
              <option value="gemini" disabled={!geminiAvailable}>
                Gemini{" "}
                {geminiAvailable
                  ? "(disponible)"
                  : "(pega arriba tu Gemini API Key)"}
              </option>
              <option value="openai" disabled={!openaiAvailable}>
                OpenAI{" "}
                {openaiAvailable
                  ? "(disponible)"
                  : "(pega arriba tu OpenAI API Key)"}
              </option>
              <option value="local">Modo catálogo local (sin API key)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="cfg-model">Modelo opcional</label>
            <span id="cfg-model-hint" className="hint">
              Vacío usa gemini-2.5-flash o gpt-4o-mini según proveedor.
            </span>
            <input
              id="cfg-model"
              type="text"
              className="input"
              aria-describedby="cfg-model-hint"
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="Por defecto del proveedor"
            />
          </div>
        </div>

        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.85rem",
            color: "var(--ink-primary)",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={applyToAllStores}
            onChange={(e) => setApplyToAllStores(e.target.checked)}
          />
          Aplicar estas claves de API a todas mis tiendas del panel
        </label>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="cfg-name">Nombre de la tienda</label>
          <input
            id="cfg-name"
            type="text"
            className="input"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-error="cfg-name-err"
          />
          <div id="cfg-name-err" className="error-msg">
            Ingresa un nombre de al menos 2 caracteres.
          </div>
        </div>

        <div className="field">
          <label htmlFor="cfg-currency">Moneda y formato</label>
          <select
            id="cfg-currency"
            className="select"
            value={currency}
            onChange={(e) => {
              const next = e.target.value;
              setCurrency(next);
              setLocale(
                next === "USD"
                  ? "es-ES"
                  : next === "MXN"
                    ? "es-MX"
                    : next === "CLP"
                      ? "es-CL"
                      : "es-AR",
              );
            }}
          >
            <option value="ARS">ARS (es-AR)</option>
            <option value="USD">USD (es-ES)</option>
            <option value="MXN">MXN (es-MX)</option>
            <option value="CLP">CLP (es-CL)</option>
            <option value="EUR">EUR (es-ES)</option>
          </select>
        </div>

        <div className="field field-full">
          <label htmlFor="cfg-desc">Descripción comercial</label>
          <input
            id="cfg-desc"
            type="text"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="field field-full">
          <label htmlFor="cfg-hours">Horarios de atención</label>
          <input
            id="cfg-hours"
            type="text"
            className="input"
            value={businessHours}
            onChange={(e) => setBusinessHours(e.target.value)}
          />
        </div>

        <div className="field field-full">
          <label htmlFor="cfg-shipping">Política de envíos</label>
          <input
            id="cfg-shipping"
            type="text"
            className="input"
            value={shippingInfo}
            onChange={(e) => setShippingInfo(e.target.value)}
          />
        </div>

        <div className="field field-full">
          <label htmlFor="cfg-payment">Medios de pago</label>
          <input
            id="cfg-payment"
            type="text"
            className="input"
            value={paymentInfo}
            onChange={(e) => setPaymentInfo(e.target.value)}
          />
        </div>

        <div className="field field-full">
          <label htmlFor="cfg-tone">Personalidad y tono del asistente</label>
          <span id="cfg-tone-hint" className="hint">
            Instrucciones de estilo aplicadas al prompt del sistema de esta tienda.
          </span>
          <textarea
            id="cfg-tone"
            className="textarea"
            aria-describedby="cfg-tone-hint"
            value={tonePrompt}
            onChange={(e) => setTonePrompt(e.target.value)}
          />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.65rem",
          justifyContent: "space-between",
        }}
      >
        <button
          type="button"
          className="btn btn-secondary"
          disabled={saving || testingAi}
          onClick={() => void handleTestAi()}
        >
          <Sparkles size={15} aria-hidden="true" />
          {testingAi ? "Probando IA..." : "Probar conexión IA"}
        </button>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving || testingAi}
        >
          {saving ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
