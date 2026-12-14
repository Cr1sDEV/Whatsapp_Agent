"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, RotateCcw, Send } from "lucide-react";

type Message = { role: "user" | "agent" | "error"; text: string };

const greeting: Message = {
  role: "agent",
  text: "¡Hola! Soy el asistente de Calzado Sur. ¿Qué modelo o talla estás buscando?",
};

function Reply({ text, question }: { text: string; question?: string }) {
  const [summary, variants] = text.split("\nVariantes:\n");
  const size = question?.match(/\b\d{2}\b/)?.[0];
  return (
    <>
      {summary.split(/\*([^*\n]+)\*/).map((str, i) => i % 2 ? <strong key={i}>{str}</strong> : str)}
      {variants && (
        <div className="demo-variants">
          {variants.split("\n").map((line, i) => {
            const match = size && line.includes("Talle " + size);
            return (
              <span className={match ? "demo-variant demo-match" : "demo-variant"} key={i}>
                {line.replace(/^• /, "").replace(/ \(SKU [^)]+\): /, "\n")}
              </span>
            );
          })}
        </div>
      )}
    </>
  );
}

export function DemoChat() {
  const [messages, setMessages] = useState([greeting]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, busy]);

  async function ask(message: string) {
    const text = message.trim();
    if (busy || !text) return;
    setBusy(true);
    setDraft("");
    setMessages(prev => [...prev, { role: "user", text }]);
    input.current?.focus({ preventScroll: true });
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply) throw new Error(data.error);
      setMessages(prev => [...prev, { role: "agent", text: data.reply }]);
    } catch (error) {
      const reason = error instanceof Error && error.message.startsWith("La tienda")
        ? error.message : "No se pudo consultar el catálogo. Inténtalo de nuevo.";
      setMessages(prev => [...prev, { role: "error", text: reason }]);
      setDraft(current => current || text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="demo-content">
      <div className="demo-list" ref={list} role="log" aria-label="Mensajes de prueba">
        {messages.map(({ role, text }, index) => (
          <div key={index} className={"demo-message demo-" + role}>
            {role === "agent" ? <Reply text={text} question={messages[index - 1]?.text} /> : text}
            {role === "user" && <CheckCheck size={14} aria-hidden="true" />}
          </div>
        ))}
        {busy && <div className="demo-message demo-agent">Consultando el catálogo…</div>}
      </div>
      <div className="demo-quick">
        {["Andes talla 41", "Ver catálogo", "Envíos"].map(text => (
          <button key={text} type="button" disabled={busy} onClick={() => void ask(text)}>{text}</button>
        ))}
      </div>
      <form className="demo-composer" onSubmit={event => { event.preventDefault(); void ask(draft); }}>
        <button type="button" disabled={busy} aria-label="Reiniciar demo"
          onClick={() => { setMessages([greeting]); setDraft(""); input.current?.focus(); }}>
          <RotateCcw size={18} />
        </button>
        <input ref={input} type="text" value={draft} maxLength={1500} aria-label="Mensaje para Calzado Sur"
          placeholder="Escribe un mensaje…" onChange={event => setDraft(event.target.value)} />
        <button type="submit" aria-label="Enviar mensaje" disabled={!draft.trim() || busy}>
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
