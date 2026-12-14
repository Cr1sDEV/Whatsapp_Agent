"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface StoreDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    currency: string;
    locale: string;
    businessHours: string;
    shippingInfo: string;
    paymentInfo: string;
    tonePrompt: string;
  }) => Promise<void>;
}

export function StoreDialog({ open, onClose, onSubmit }: StoreDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("ARS");
  const [locale, setLocale] = useState("es-AR");
  const [businessHours, setBusinessHours] = useState(
    "Lunes a sábados de 9:00 a 19:00 hs.",
  );
  const [shippingInfo, setShippingInfo] = useState(
    "Envíos en 24 a 72 hs hábiles.",
  );
  const [paymentInfo, setPaymentInfo] = useState(
    "Aceptamos transferencia, débito y crédito.",
  );
  const [tonePrompt, setTonePrompt] = useState(
    "Cordial, directo y orientado a resolver dudas de precio y stock.",
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      setErrorMsg(null);
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const handleClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener("click", handleClick);
    return () => dialog.removeEventListener("click", handleClick);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        currency,
        locale,
        businessHours: businessHours.trim(),
        shippingInfo: shippingInfo.trim(),
        paymentInfo: paymentInfo.trim(),
        tonePrompt: tonePrompt.trim(),
      });
      setName("");
      setDescription("");
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo crear la tienda",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="store-dialog-title"
      className="native-dialog"
      onClose={onClose}
    >
      <form className="dialog-inner" onSubmit={handleSubmit}>
        <div className="dialog-header">
          <h2 id="store-dialog-title">Agregar nueva tienda</h2>
          <button
            type="button"
            className="btn btn-ghost"
            aria-label="Cerrar ventana"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {errorMsg && (
          <div className="status-banner status-banner-err" role="alert">
            {errorMsg}
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label htmlFor="new-store-name">Nombre de la tienda</label>
            <input
              id="new-store-name"
              type="text"
              className="input"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Librería Central"
            />
          </div>

          <div className="field">
            <label htmlFor="new-store-currency">Moneda</label>
            <select
              id="new-store-currency"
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
              <option value="ARS">ARS (Peso argentino)</option>
              <option value="USD">USD (Dólar)</option>
              <option value="MXN">MXN (Peso mexicano)</option>
              <option value="CLP">CLP (Peso chileno)</option>
              <option value="EUR">EUR (Euro)</option>
            </select>
          </div>

          <div className="field field-full">
            <label htmlFor="new-store-desc">Descripción breve</label>
            <input
              id="new-store-desc"
              type="text"
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Qué vende la tienda y a qué público atiende"
            />
          </div>

          <div className="field field-full">
            <label htmlFor="new-store-hours">Horarios de atención</label>
            <input
              id="new-store-hours"
              type="text"
              className="input"
              value={businessHours}
              onChange={(e) => setBusinessHours(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="new-store-shipping">Envíos y entregas</label>
            <input
              id="new-store-shipping"
              type="text"
              className="input"
              value={shippingInfo}
              onChange={(e) => setShippingInfo(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="new-store-payments">Medios de pago</label>
            <input
              id="new-store-payments"
              type="text"
              className="input"
              value={paymentInfo}
              onChange={(e) => setPaymentInfo(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="new-store-tone">Tono del asistente</label>
            <textarea
              id="new-store-tone"
              className="textarea"
              value={tonePrompt}
              onChange={(e) => setTonePrompt(e.target.value)}
            />
          </div>
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Creando..." : "Crear tienda"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
