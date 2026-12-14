"use client";

import { Plus, Store as StoreIcon } from "lucide-react";
import type {
  ProvidersConfigured,
  StorageBackend,
  StoreItem,
} from "@/types/mostrador";

interface StoreRailProps {
  stores: StoreItem[];
  activeStoreId: string | null;
  storageBackend: StorageBackend;
  providersConfigured: ProvidersConfigured;
  onSelectStore: (storeId: string) => void;
  onOpenNewStore: () => void;
  mobileHidden?: boolean;
}

function resolveProviderBadge(
  store: StoreItem,
  providers: ProvidersConfigured,
): string {
  const hasGemini = providers.gemini || store.hasGeminiApiKey;
  const hasOpenai = providers.openai || store.hasOpenaiApiKey;

  if (store.aiProvider === "gemini" && hasGemini) return "Gemini";
  if (store.aiProvider === "openai" && hasOpenai) return "OpenAI";
  if (store.aiProvider === "auto") {
    if (hasGemini) return "Auto (Gemini)";
    if (hasOpenai) return "Auto (OpenAI)";
  }
  return "Modo local";
}

export function StoreRail({
  stores,
  activeStoreId,
  storageBackend,
  providersConfigured,
  onSelectStore,
  onOpenNewStore,
  mobileHidden,
}: StoreRailProps) {
  return (
    <aside
      aria-label="Tiendas registradas"
      className={`store-rail ${mobileHidden ? "is-hidden-mobile" : ""}`}
    >
      <div className="brand-mark">
        <div className="brand-badge" aria-hidden="true">
          <StoreIcon size={18} />
        </div>
        <div>
          <div className="brand-title">Mostrador</div>
          <div className="brand-subtitle">Agentes WhatsApp para tiendas</div>
        </div>
      </div>

      <div className="rail-section-header">
        <span>Tiendas ({stores.length})</span>
      </div>

      <nav aria-label="Selector de tiendas">
        <ul className="store-list">
          {stores.map((store) => {
            const isSelected = store.id === activeStoreId;
            return (
              <li key={store.id}>
                <button
                  type="button"
                  className="store-btn"
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelectStore(store.id)}
                >
                  <span className="store-btn-top">
                    <span>{store.name}</span>
                    <span className="tabular">{store.currency}</span>
                  </span>
                  <span className="store-btn-meta">
                    <span className="tabular">
                      {store._count?.products ?? 0} productos
                    </span>
                    <span>{resolveProviderBadge(store, providersConfigured)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        className="rail-new-btn"
        onClick={onOpenNewStore}
      >
        <Plus size={16} aria-hidden="true" />
        Agregar tienda
      </button>

      <div className="rail-footer">
        <div>Motores de IA detectados:</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          <span className="provider-pill">
            {storageBackend === "firestore"
              ? "Base: Cloud Firestore"
              : "Base: SQLite local"}
          </span>
          <span className="provider-pill">Catálogo local activo</span>
          {(providersConfigured.gemini ||
            stores.some((s) => s.hasGeminiApiKey)) && (
            <span className="provider-pill">Gemini API</span>
          )}
          {(providersConfigured.openai ||
            stores.some((s) => s.hasOpenaiApiKey)) && (
            <span className="provider-pill">OpenAI API</span>
          )}
        </div>
      </div>
    </aside>
  );
}
