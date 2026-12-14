"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Boxes, Layers, MessageSquare, Package, Settings, Webhook } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Logout } from "@/components/Logout";
import type {
  ProductItem,
  ProvidersConfigured,
  StorageBackend,
  StoreItem,
} from "@/types/mostrador";
import { StoreRail } from "@/components/StoreRail";
import { CatalogPanel } from "@/components/CatalogPanel";
import { StoreSettingsPanel } from "@/components/StoreSettingsPanel";
import { WhatsAppSetupPanel } from "@/components/WhatsAppSetupPanel";
import { WhatsAppSimulator } from "@/components/WhatsAppSimulator";
import { ProductDialog } from "@/components/ProductDialog";
import { StoreDialog } from "@/components/StoreDialog";

interface MostradorAppProps {
  initialStores: StoreItem[];
  initialProducts: ProductItem[];
  storageBackend: StorageBackend;
  providersConfigured: ProvidersConfigured;
}

type WorkspaceTab = "catalog" | "settings" | "whatsapp";
type MobileView = "stores" | "workspace" | "simulator";

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "catalog", label: "Catálogo" },
  { id: "settings", label: "Configuración" },
  { id: "whatsapp", label: "WhatsApp" },
];

export function MostradorApp({
  initialStores,
  initialProducts,
  storageBackend,
  providersConfigured,
}: MostradorAppProps) {
  const [stores, setStores] = useState<StoreItem[]>(initialStores);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(
    initialStores[0]?.id ?? null,
  );
  const [products, setProducts] = useState<ProductItem[]>(initialProducts);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("catalog");
  const [mobileView, setMobileView] = useState<MobileView>("workspace");

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(
    null,
  );
  const [storeDialogOpen, setStoreDialogOpen] = useState(false);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentCatalog = useRef(activeStoreId);

  const activeStore = stores.find((s) => s.id === activeStoreId) ?? null;

  useEffect(() => {
    const checkRestore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", checkRestore);
    return () => window.removeEventListener("pageshow", checkRestore);
  }, []);

  const fetchProducts = useCallback(async (storeId: string) => {
    if (storeId !== currentCatalog.current) return;
    setLoadingProducts(true);
    try {
      const res = await fetch(`/api/stores/${storeId}/products`);
      if (!res.ok) return;
      const data = (await res.json()) as { products: ProductItem[] };
      if (storeId === currentCatalog.current) setProducts(data.products);
    } finally {
      if (storeId === currentCatalog.current) setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    if (currentCatalog.current === activeStoreId) return;
    currentCatalog.current = activeStoreId;
    setProducts([]);
    if (activeStoreId) {
      void fetchProducts(activeStoreId);
    }
  }, [activeStoreId, fetchProducts]);

  async function refreshStores() {
    const res = await fetch("/api/stores");
    if (!res.ok) return;
    const data = (await res.json()) as { stores: StoreItem[] };
    setStores(data.stores);
  }

  async function handleSaveProduct(payload: {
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
  }) {
    if (!activeStoreId) return;
    const url = editingProduct
      ? `/api/stores/${activeStoreId}/products/${editingProduct.id}`
      : `/api/stores/${activeStoreId}/products`;
    const method = editingProduct ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { product?: ProductItem; error?: string };
    if (!res.ok || !data.product) {
      throw new Error(data.error || "No se pudo guardar el producto");
    }

    await Promise.all([fetchProducts(activeStoreId), refreshStores()]);
  }

  async function handleDeleteProduct(product: ProductItem) {
    if (!activeStoreId) return;
    const res = await fetch(
      `/api/stores/${activeStoreId}/products/${product.id}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      throw new Error("No se pudo eliminar el producto");
    }
    await Promise.all([fetchProducts(activeStoreId), refreshStores()]);
  }

  async function handleSaveStore(payload: Record<string, unknown>) {
    if (!activeStoreId) return;
    const res = await fetch(`/api/stores/${activeStoreId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { store?: StoreItem; error?: string };
    if (!res.ok || !data.store) {
      throw new Error(data.error || "No se pudo actualizar la tienda");
    }
    setStores((prev) =>
      prev.map((s) => (s.id === data.store!.id ? data.store! : s)),
    );
    if (payload.applyAiKeysToAllStores) {
      await refreshStores();
    }
  }

  async function handleCreateStore(payload: {
    name: string;
    description: string;
    currency: string;
    locale: string;
    businessHours: string;
    shippingInfo: string;
    paymentInfo: string;
    tonePrompt: string;
  }) {
    const res = await fetch("/api/stores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { store?: StoreItem; error?: string };
    if (!res.ok || !data.store) {
      throw new Error(data.error || "No se pudo crear la tienda");
    }
    setStores((prev) => [...prev, data.store!]);
    setActiveStoreId(data.store.id);
    setActiveTab("catalog");
    setMobileView("workspace");
  }

  function handleTabKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      e.key === "ArrowRight"
        ? (idx + 1) % TABS.length
        : (idx - 1 + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  }

  const totalUnits = products.reduce(
    (sum, p) => sum + p.variants.reduce((vSum, v) => vSum + v.stock, 0),
    0,
  );
  const totalVariants = products.reduce((sum, p) => sum + p.variants.length, 0);

  return (
    <>
      <a href="#main-workspace" className="skip-link visually-hidden">
        Saltar al espacio de trabajo
      </a>

      <div className="mobile-view-bar" role="navigation" aria-label="Vistas móviles">
        <Brand />
        <button
          type="button"
          className="mobile-view-btn"
          aria-pressed={mobileView === "stores"}
          onClick={() => setMobileView("stores")}
        >
          Tiendas
        </button>
        <button
          type="button"
          className="mobile-view-btn"
          aria-pressed={mobileView === "workspace"}
          onClick={() => setMobileView("workspace")}
        >
          Panel
        </button>
        <button
          type="button"
          className="mobile-view-btn"
          aria-pressed={mobileView === "simulator"}
          disabled={!activeStore}
          onClick={() => setMobileView("simulator")}
        >
          Simulador
        </button>
        <Logout />
      </div>

      <div className="app-shell">
        <StoreRail
          stores={stores}
          activeStoreId={activeStoreId}
          storageBackend={storageBackend}
          providersConfigured={providersConfigured}
          onSelectStore={(id) => {
            setActiveStoreId(id);
            setMobileView("workspace");
          }}
          onOpenNewStore={() => setStoreDialogOpen(true)}
          mobileHidden={mobileView !== "stores"}
        />

        <main
          id="main-workspace"
          className={`workspace-main ${
            mobileView !== "workspace" ? "is-hidden-mobile" : ""
          }`}
        >
          {activeStore ? (
            <>
              <header className="workspace-header">
                <div className="workspace-title-row">
                  <div>
                    <h1 className="workspace-title">{activeStore.name}</h1>
                    {activeStore.description && (
                      <p className="workspace-desc">
                        {activeStore.description}
                      </p>
                    )}
                  </div>

                  <div className="workspace-stats">
                    <span className="stat-chip tabular">
                      <Package size={16} aria-hidden />
                      <strong>{products.length}</strong> productos
                    </span>
                    <span className="stat-chip tabular">
                      <Layers size={16} aria-hidden />
                      <strong>{totalVariants}</strong> variantes
                    </span>
                    <span className="stat-chip tabular">
                      <Boxes size={16} aria-hidden />
                      <strong>{totalUnits}</strong> en stock
                    </span>
                  </div>
                </div>

                <div
                  role="tablist"
                  aria-label="Secciones de la tienda"
                  className="tablist"
                >
                  {TABS.map((tab, idx) => {
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[idx] = el;
                        }}
                        id={`tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className="tab-btn"
                        onClick={() => setActiveTab(tab.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      >
                        {tab.id === "catalog" && (
                          <Package size={16} aria-hidden="true" />
                        )}
                        {tab.id === "settings" && (
                          <Settings size={16} aria-hidden="true" />
                        )}
                        {tab.id === "whatsapp" && (
                          <Webhook size={16} aria-hidden="true" />
                        )}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </header>

              <div className="workspace-body">
                <div
                  role="tabpanel"
                  aria-labelledby="tab-catalog"
                  hidden={activeTab !== "catalog"}
                >
                  {activeTab === "catalog" && (
                    <CatalogPanel
                      key={activeStore.id}
                      store={activeStore}
                      products={products}
                      loading={loadingProducts}
                      onAddProduct={() => {
                        setEditingProduct(null);
                        setProductDialogOpen(true);
                      }}
                      onEditProduct={(p) => {
                        setEditingProduct(p);
                        setProductDialogOpen(true);
                      }}
                      onDeleteProduct={handleDeleteProduct}
                    />
                  )}
                </div>

                <div
                  role="tabpanel"
                  aria-labelledby="tab-settings"
                  hidden={activeTab !== "settings"}
                >
                  {activeTab === "settings" && (
                    <StoreSettingsPanel
                      store={activeStore}
                      providersConfigured={providersConfigured}
                      onSave={handleSaveStore}
                    />
                  )}
                </div>

                <div
                  role="tabpanel"
                  aria-labelledby="tab-whatsapp"
                  hidden={activeTab !== "whatsapp"}
                >
                  {activeTab === "whatsapp" && (
                    <WhatsAppSetupPanel
                      store={activeStore}
                      onSave={handleSaveStore}
                    />
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="workspace-body">
              <div className="panel-surface" style={{ padding: "2rem" }}>
                <h1>Bienvenido a Mostrador</h1>
                <p style={{ color: "var(--ink-secondary)", marginTop: "0.5rem" }}>
                  Crea tu primera tienda para cargar productos y probar el agente de WhatsApp.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: "1rem" }}
                  onClick={() => setStoreDialogOpen(true)}
                >
                  <MessageSquare size={16} aria-hidden="true" />
                  Agregar tienda
                </button>
              </div>
            </div>
          )}
        </main>

        {activeStore && (
          <WhatsAppSimulator
            key={activeStore.id}
            store={activeStore}
            products={products}
            mobileHidden={mobileView !== "simulator"}
          />
        )}
      </div>

      <ProductDialog
        open={productDialogOpen}
        currency={activeStore?.currency ?? "ARS"}
        initialProduct={editingProduct}
        onClose={() => setProductDialogOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <StoreDialog
        open={storeDialogOpen}
        onClose={() => setStoreDialogOpen(false)}
        onSubmit={handleCreateStore}
      />
    </>
  );
}
