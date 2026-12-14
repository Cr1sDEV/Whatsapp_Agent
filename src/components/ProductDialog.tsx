"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { ProductItem } from "@/types/mostrador";

interface ProductDialogProps {
  open: boolean;
  currency: string;
  initialProduct: ProductItem | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    category: string;
    description: string;
    basePriceCents: number;
    variants: Array<{
      sku: string;
      label: string;
      priceCents: number;
      stock: number;
      active: boolean;
    }>;
  }) => Promise<void>;
}

interface DraftVariant {
  sku: string;
  label: string;
  priceDecimal: string;
  stock: string;
}

export function ProductDialog({
  open,
  currency,
  initialProduct,
  onClose,
  onSubmit,
}: ProductDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [basePriceDecimal, setBasePriceDecimal] = useState("0");
  const [variants, setVariants] = useState<DraftVariant[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      if (initialProduct) {
        setName(initialProduct.name);
        setCategory(initialProduct.category);
        setDescription(initialProduct.description);
        setBasePriceDecimal((initialProduct.basePriceCents / 100).toString());
        setVariants(
          initialProduct.variants.map((v) => ({
            sku: v.sku,
            label: v.label,
            priceDecimal: (v.priceCents / 100).toString(),
            stock: v.stock.toString(),
          })),
        );
      } else {
        setName("");
        setCategory("");
        setDescription("");
        setBasePriceDecimal("0");
        setVariants([
          { sku: "", label: "Estándar", priceDecimal: "0", stock: "5" },
        ]);
      }

      const el = dialogRef.current;
      if (el && !el.open) {
        el.showModal();
      }
    } else {
      const el = dialogRef.current;
      if (el && el.open) {
        el.close();
      }
    }
  }, [open, initialProduct]);

  // Fallback obligatorio de Modern Web Guidance para navegadores sin <dialog closedby="any">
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

  function addVariantRow() {
    setVariants((prev) => [
      ...prev,
      {
        sku: "",
        label: "",
        priceDecimal: basePriceDecimal || "0",
        stock: "1",
      },
    ]);
  }

  function removeVariantRow(index: number) {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  }

  function updateVariantField(
    index: number,
    field: keyof DraftVariant,
    value: string,
  ) {
    setVariants((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const parsedBase = Math.round(Number(basePriceDecimal) * 100);
    if (!Number.isFinite(parsedBase) || parsedBase < 0) {
      setErrorMsg("El precio base debe ser un número válido mayor o igual a 0.");
      return;
    }

    if (variants.length === 0) {
      setErrorMsg("Agrega al menos una variante con SKU y stock.");
      return;
    }

    const mappedVariants = variants.map((v) => ({
      sku: v.sku.trim().toUpperCase(),
      label: v.label.trim(),
      priceCents: Math.round(Number(v.priceDecimal) * 100),
      stock: Math.max(0, Math.floor(Number(v.stock))),
      active: true,
    }));

    for (const v of mappedVariants) {
      if (!v.sku || !v.label || !Number.isFinite(v.priceCents)) {
        setErrorMsg("Completa SKU, etiqueta y precio válido en todas las variantes.");
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        category: category.trim(),
        description: description.trim(),
        basePriceCents: parsedBase,
        variants: mappedVariants,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo guardar el producto",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="product-dialog-title"
      className="native-dialog"
      onClose={onClose}
    >
      <form className="dialog-inner" onSubmit={handleFormSubmit}>
        <div className="dialog-header">
          <h2 id="product-dialog-title">
            {initialProduct ? "Editar producto" : "Nuevo producto"}
          </h2>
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
            <label htmlFor="prod-name">Nombre del producto</label>
            <input
              id="prod-name"
              type="text"
              className="input"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Zapatilla Urbana Andes"
            />
          </div>

          <div className="field">
            <label htmlFor="prod-category">Categoría</label>
            <input
              id="prod-category"
              type="text"
              className="input"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ej. Zapatillas"
            />
          </div>

          <div className="field">
            <label htmlFor="prod-price">Precio base ({currency})</label>
            <span id="prod-price-hint" className="hint">
              Usa el valor en {currency} (ej. 98000 o 16.50).
            </span>
            <input
              id="prod-price"
              type="number"
              step="0.01"
              min="0"
              className="input tabular"
              required
              aria-describedby="prod-price-hint"
              value={basePriceDecimal}
              onChange={(e) => setBasePriceDecimal(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="prod-desc">Descripción</label>
            <textarea
              id="prod-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Materiales, detalles, notas de uso que el asistente puede citar."
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <h3 style={{ fontSize: "0.95rem" }}>Variantes y stock</h3>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={addVariantRow}
            >
              <Plus size={14} aria-hidden="true" />
              Agregar variante
            </button>
          </div>

          {variants.map((variant, idx) => (
            <div key={idx} className="variant-editor-row">
              <input
                type="text"
                className="input"
                aria-label={`SKU variante ${idx + 1}`}
                placeholder="SKU"
                required
                value={variant.sku}
                onChange={(e) => updateVariantField(idx, "sku", e.target.value)}
              />
              <input
                type="text"
                className="input"
                aria-label={`Etiqueta variante ${idx + 1}`}
                placeholder="Ej. Blanco · Talle 41"
                required
                value={variant.label}
                onChange={(e) =>
                  updateVariantField(idx, "label", e.target.value)
                }
              />
              <input
                type="number"
                step="0.01"
                min="0"
                className="input tabular"
                aria-label={`Precio variante ${idx + 1}`}
                placeholder="Precio"
                required
                value={variant.priceDecimal}
                onChange={(e) =>
                  updateVariantField(idx, "priceDecimal", e.target.value)
                }
              />
              <input
                type="number"
                step="1"
                min="0"
                className="input tabular"
                aria-label={`Stock variante ${idx + 1}`}
                placeholder="Stock"
                required
                value={variant.stock}
                onChange={(e) =>
                  updateVariantField(idx, "stock", e.target.value)
                }
              />
              <button
                type="button"
                className="btn btn-danger-ghost"
                aria-label={`Quitar variante ${idx + 1}`}
                disabled={variants.length <= 1}
                onClick={() => removeVariantRow(idx)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Guardando..." : "Guardar producto"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
