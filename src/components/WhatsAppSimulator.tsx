"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { RotateCcw, Send } from "lucide-react";
import type { ProductItem, SimulatorMessage, StoreItem } from "@/types/mostrador";
import { formatTimeShort } from "@/lib/client-format";

interface WhatsAppSimulatorProps {
  store: StoreItem;
  products: ProductItem[];
  mobileHidden?: boolean;
}

function getStoreInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function WhatsAppSimulator({
  store,
  products,
  mobileHidden,
}: WhatsAppSimulatorProps) {
  const [messages, setMessages] = useState<SimulatorMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingHistory(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/stores/${store.id}/simulator`);
        if (!res.ok) throw new Error("No se pudo cargar el chat");
        const data = (await res.json()) as { messages: SimulatorMessage[] };
        if (active) setMessages(data.messages);
      } catch {
        if (active) setErrorMsg("No se pudo cargar el historial del simulador.");
      } finally {
        if (active) setLoadingHistory(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [store.id]);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, mobileHidden]);

  const suggestions = (() => {
    const first = products[0];
    const list: string[] = ["Ver catálogo"];
    if (first) {
      list.push(`Stock de ${first.name}`);
    }
    list.push("Horarios y envíos");
    return list;
  })();

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;

    setSending(true);
    setErrorMsg(null);
    setDraft("");

    const optimisticUser: SimulatorMessage = {
      id: `tmp-${Date.now()}`,
      role: "user",
      content: clean,
      providerUsed: null,
      toolsUsed: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch(`/api/stores/${store.id}/simulator`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean }),
      });
      const data = (await res.json()) as {
        userMessage?: SimulatorMessage;
        assistantMessage?: SimulatorMessage;
        error?: string;
      };
      if (!res.ok || !data.userMessage || !data.assistantMessage) {
        throw new Error(data.error || "Error al responder");
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage!,
        data.assistantMessage!,
      ]);
      setLiveAnnouncement(
        `Respuesta del asistente de ${store.name}: ${data.assistantMessage.content}`,
      );
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo enviar el mensaje",
      );
    } finally {
      setSending(false);
    }
  }

  async function handleReset() {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/stores/${store.id}/simulator`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setMessages([]);
      setLiveAnnouncement(`Conversación reiniciada para ${store.name}`);
    } catch {
      setErrorMsg("No se pudo reiniciar la conversación.");
    }
  }

  return (
    <aside
      aria-label={`Simulador de WhatsApp de ${store.name}`}
      className={`simulator-aside ${mobileHidden ? "is-hidden-mobile" : ""}`}
    >
      <div className="wa-header">
        <div className="wa-header-info">
          <div className="wa-avatar" aria-hidden="true">
            {getStoreInitials(store.name)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="wa-title">{store.name}</div>
            <div className="wa-status">
              {sending ? "Escribiendo respuesta…" : "Simulador de WhatsApp"}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-rail-ghost"
          aria-label="Reiniciar chat del simulador"
          disabled={loadingHistory || sending}
          onClick={handleReset}
        >
          <RotateCcw size={15} aria-hidden="true" />
          Reiniciar
        </button>
      </div>

      <div className="visually-hidden" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div ref={listRef} className="wa-messages">
        {loadingHistory ? (
          <div className="wa-empty">Cargando conversación...</div>
        ) : messages.length === 0 ? (
          <div className="wa-empty">
            <Image src="/mostrador-3d.webp" alt="" width={158} height={133} unoptimized />
            <h2>Prueba tu agente</h2>
            <p>
              Pregunta por un producto de {store.name} o elige una consulta sugerida.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`wa-bubble ${
                msg.role === "user" ? "wa-bubble-user" : "wa-bubble-agent"
              }`}
            >
              <div>{msg.role === "assistant"
                ? msg.content.split(/\*{1,2}([^*\n]+)\*{1,2}/).map((str, i) => i % 2 ? <strong key={i}>{str}</strong> : str)
                : msg.content}</div>
              <div className="wa-bubble-meta">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                  {msg.toolsUsed.map((tool) => (
                    <span key={tool} className="wa-tool-pill">
                      {tool}
                    </span>
                  ))}
                  {msg.providerUsed && (
                    <span className="wa-tool-pill">{msg.providerUsed}</span>
                  )}
                </div>
                <span className="tabular">{formatTimeShort(msg.createdAt)}</span>
              </div>
            </div>
          ))
        )}

        {errorMsg && (
          <div className="status-banner status-banner-err" role="alert">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="wa-suggestions" aria-label="Consultas sugeridas">
        {suggestions.map((text) => (
          <button
            key={text}
            type="button"
            className="wa-chip"
            disabled={sending || loadingHistory}
            onClick={() => void sendMessage(text)}
          >
            {text}
          </button>
        ))}
      </div>

      <form
        className="wa-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(draft);
        }}
      >
        <label htmlFor="wa-sim-input" className="visually-hidden">
          Mensaje de prueba para {store.name}
        </label>
        <input
          id="wa-sim-input"
          type="text"
          placeholder={`Escribe a ${store.name}...`}
          value={draft}
          maxLength={1500}
          disabled={sending || loadingHistory}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="submit"
          className="wa-send-btn"
          aria-label="Enviar mensaje al simulador"
          disabled={sending || loadingHistory || !draft.trim()}
        >
          <Send size={16} aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}
