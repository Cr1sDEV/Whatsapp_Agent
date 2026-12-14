"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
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
              placeholder="Buscar producto o SKU..."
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
            <option value="">Todas las categorías</option>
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
            <option value="in">Con stock disponible</option>
            <option value="out">Sin stock</option>
          </select>
        </div>

        <button type="button" className="btn btn-primary" onClick={onAddProduct}>
          <Plus size={16} aria-hidden="true" />
          Agregar producto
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
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="catalog-table-caption"
          className="table-wrapper"
        >
          <table className="catalog-table">
            <caption id="catalog-table-caption" className="visually-hidden">
              Catálogo de productos y variantes de {store.name}
            </caption>
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col">Categoría</th>
                <th scope="col">Variantes y stock</th>
                <th scope="col">Precio base</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const isConfirming = confirmDeleteId === product.id;
                return (
                  <tr key={product.id}>
                    <th scope="row">
                      <div>{product.name}</div>
                      {product.description && (
                        <p className="product-desc-cell">
                          {product.description}
                        </p>
                      )}
                    </th>
                    <td>
                      <span className="category-tag">{product.category}</span>
                    </td>
                    <td>
                      <div className="variant-list">
                        {product.variants.map((v) => {
                          const badgeClass =
                            v.stock === 0
                              ? "stock-badge stock-out"
                              : v.stock <= 2
                                ? "stock-badge stock-low"
                                : "stock-badge stock-ok";
                          return (
                            <div key={v.sku} className="variant-row">
                              <span className="sku-code">{v.sku}</span>
                              <span>{v.label}</span>
                              <span className="tabular" style={{ fontWeight: 600 }}>
                                {formatMoney(
                                  v.priceCents,
                                  store.locale,
                                  store.currency,
                                )}
                              </span>
                              <span className={`${badgeClass} tabular`}>
                                {v.stock === 0 ? "Agotado" : `${v.stock} u.`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                    <td className="tabular" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                      {formatMoney(
                        product.basePriceCents,
                        store.locale,
                        store.currency,
                      )}
                    </td>
                    <td>
                      {isConfirming ? (
                        <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-danger-ghost"
                            disabled={deletingId === product.id}
                            onClick={() => handleConfirmDelete(product)}
                          >
                            {deletingId === product.id
                              ? "Eliminando..."
                              : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: "0.25rem" }}>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            aria-label={`Editar ${product.name}`}
                            onClick={() => onEditProduct(product)}
                          >
                            <Pencil size={15} aria-hidden="true" />
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost"
                            aria-label={`Eliminar ${product.name}`}
                            onClick={() => setConfirmDeleteId(product.id)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
