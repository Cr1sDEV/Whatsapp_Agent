"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { ProductItem, StoreItem } from "@/types/mostrador";
import { formatMoney } from "@/lib/client-format";

interface CatalogPanelProps {
  store: StoreItem;
  products: ProductItem[];
  loading: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: ProductItem) => void;
  onDeleteProduct: (product: ProductItem) => Promise<void>;
}

export function CatalogPanel({
  store,
  products,
  loading,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
}: CatalogPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in" | "out">("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const categories = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.category))).sort((a, b) =>
      a.localeCompare(b, "es"),
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter && p.category !== categoryFilter) return false;
      const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
      if (stockFilter === "in" && totalStock <= 0) return false;
      if (stockFilter === "out" && totalStock > 0) return false;
      if (q) {
        const hay = [
          p.name,
          p.category,
          p.description,
          ...p.variants.map((v) => `${v.sku} ${v.label}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, query, categoryFilter, stockFilter]);

  async function handleConfirmDelete(product: ProductItem) {
    setDeletingId(product.id);
    try {
      await onDeleteProduct(product);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-input-wrap">
            <Search size={16} aria-hidden="true" />
            <label htmlFor="catalog-search" className="visually-hidden">
              Buscar productos o SKU
            </label>
            <input
              id="catalog-search"
              type="search"
              className="input"
              placeholder="Buscar producto o SKU"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <label htmlFor="catalog-category" className="visually-hidden">
            Filtrar por categoría
          </label>
          <select
            id="catalog-category"
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">Categoría</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <label htmlFor="catalog-stock" className="visually-hidden">
            Filtrar por stock
          </label>
          <select
            id="catalog-stock"
            className="select"
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(e.target.value as "all" | "in" | "out")
            }
          >
            <option value="all">Todo el stock</option>
            <option value="in">Con stock</option>
            <option value="out">Sin stock</option>
          </select>
        </div>

        <button type="button" className="btn btn-primary" aria-label="Agregar producto" onClick={onAddProduct}>
          <Plus size={16} aria-hidden="true" />
          Producto
        </button>
      </div>

      {loading ? (
        <div className="panel-surface" style={{ padding: "2rem" }}>
          Cargando catálogo de {store.name}...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="panel-surface" style={{ padding: "2rem" }}>
          <p style={{ fontWeight: 600, marginBottom: "0.35rem" }}>
            {products.length === 0
              ? `Todavía no hay productos en ${store.name}`
              : "Ningún producto coincide con los filtros"}
          </p>
          <p style={{ color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
            {products.length === 0
              ? "Agrega tu primer producto con variantes y stock para que el asistente de WhatsApp pueda responder consultas."
              : "Prueba limpiar la búsqueda o cambiar la categoría seleccionada."}
          </p>
        </div>
      ) : (
        <div role="region" aria-label={`Catálogo de ${store.name}`} className="table-wrapper">
          <table className="catalog-table">
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col">Variantes</th>
                <th scope="col">Precio base</th>
                <th scope="col">Stock</th>
                <th scope="col" className="actions">Acciones</th>
              </tr>
            </thead>
            {filteredProducts.map(product => {
              const open = expandedId === product.id;
              const units = product.variants.reduce((total, v) => total + v.stock, 0);
              const detailId = "variants-" + product.id;
              const toggle = () => setExpandedId(open ? null : product.id);
              return (
                <tbody key={product.id}>
                  <tr>
                    <th scope="row">
                      <button className="product-name" type="button" onClick={toggle}
                        aria-expanded={open} aria-controls={detailId}>
                        <ChevronDown size={16} aria-hidden />
                        <span>{product.name}<small>{product.category}</small></span>
                      </button>
                    </th>
                    <td className="variant-count tabular">{product.variants.length}</td>
                    <td className="product-price tabular">
                      {formatMoney(product.basePriceCents, store.locale, store.currency)}
                    </td>
                    <td><StockBadge count={units} /></td>
                    <td className="actions">
                      {confirmDeleteId === product.id ? (
                        <>
                          <button type="button" className="btn btn-danger-ghost"
                            disabled={deletingId === product.id}
                            onClick={() => handleConfirmDelete(product)}>
                            {deletingId === product.id ? "Eliminando…" : "Confirmar"}
                          </button>
                          <button type="button" className="btn btn-ghost"
                            onClick={() => setConfirmDeleteId(null)}>Cancelar</button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn btn-ghost"
                            onClick={() => onEditProduct(product)} aria-label={`Editar ${product.name}`}>
                            <Pencil size={16} aria-hidden />
                          </button>
                          <button type="button" className="btn btn-danger-ghost"
                            onClick={() => setConfirmDeleteId(product.id)} aria-label={`Eliminar ${product.name}`}>
                            <Trash2 size={16} aria-hidden />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                  <tr className="product-details" id={detailId} hidden={!open}>
                    <td colSpan={5}>
                      {product.description && <p>{product.description}</p>}
                      {product.variants.map(v => (
                        <div className="variant-row" key={v.sku}>
                          <span className="sku-code">{v.sku}</span>
                          <span>{v.label}</span>
                          <strong className="tabular">{formatMoney(v.priceCents, store.locale, store.currency)}</strong>
                          <StockBadge count={v.stock} />
                        </div>
                      ))}
                    </td>
                  </tr>
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </div>
  );
}

function StockBadge({ count }: { count: number }) {
  const tone = count === 0 ? "out" : count <= 2 ? "low" : "ok";
  return (
    <span className={`stock-badge stock-${tone} tabular`}>
      {count === 0 ? "Agotado" : count + " u."}
    </span>
  );
}
