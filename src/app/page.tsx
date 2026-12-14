"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, Maximize2, Menu, MessageCircleMore, Play, X } from "lucide-react";
import { Brand } from "@/components/Brand";
import { AgentScene } from "@/components/home/AgentScene";
import { DemoChat } from "@/components/home/DemoChat";
import "./home.css";

const features = [
  { icon: "box", name: "Catálogo en tiempo real",
    copy: "Consulta precios, tallas, colores y stock directamente en tu catálogo." },
  { icon: "chat", name: "Respuestas inteligentes",
    copy: "El agente entiende cada consulta y recomienda productos disponibles." },
  { icon: "shop", name: "Gestión multitienda",
    copy: "Administra el catálogo, el número y el tono de cada tienda desde un solo panel." },
];

const steps = [
  ["Carga tu catálogo", "Agrega los productos de tu tienda con sus variantes, precios y unidades disponibles."],
  ["Configura el agente", "Elige un motor de IA, define el tono de las respuestas y prueba consultas en el simulador."],
  ["Conecta WhatsApp", "Vincula tu número con WhatsApp Cloud API para atender consultas desde el chat de tus clientes."],
];

const chatAlt = "Captura real de WhatsApp. El cliente consulta por las zapatillas Andes en talla 41 y el agente confirma disponibilidad en blanco por $98.000.";

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [preview, setPreview] = useState<"demo" | "capture" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  function openPreview(view: "demo" | "capture") {
    setMenuOpen(false);
    setPreview(view);
    dialog.current?.showModal();
  }

  return (
    <div id="inicio" className="home">
      <a className="skip-link visually-hidden" href="#contenido">Saltar al contenido</a>
      <header className="home-width home-header" onKeyDown={event => {
        if (event.key === "Escape") setMenuOpen(false);
      }}>
        <Brand />
        <nav aria-label="Navegación principal" id="main-nav" data-open={menuOpen}
          onClick={() => setMenuOpen(false)}>
          <a href="#inicio" aria-current="page">Inicio</a>
          <a href="#funciones">Funciones</a>
          <a href="#como-funciona">Cómo funciona</a>
          <button type="button" onClick={() => openPreview("capture")}>Chat real</button>
        </nav>
        <Link href="/panel" className="panel-link" prefetch={false}>
          Abrir panel <ArrowUpRight size={18} strokeWidth={2.2} />
        </Link>
        <button className="menu-button" type="button" aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <main id="contenido">
        <section className="home-width hero" aria-labelledby="headline">
          <div className="hero-copy">
            <div className="availability"><span /> Atención automática 24/7</div>
            <h1 id="headline">Tu agente de IA<br />para <span>WhatsApp</span></h1>
            <p>Responde consultas de precios y stock en tiempo real con el catálogo de tu tienda.</p>
            <div className="hero-actions">
              <button type="button" className="home-button action-primary" onClick={() => openPreview("demo")}>
                <Play size={18} fill="currentColor" /> Probar demo
              </button>
              <button type="button" className="home-button action-outline" onClick={() => openPreview("capture")}>
                <MessageCircleMore size={21} /> Ver chat real
              </button>
            </div>
            <div className="partners" aria-label="Integraciones disponibles">
              <span>Integrado con</span>
              <b><i className="openai" />OpenAI</b>
              <b><i className="gemini" />Gemini</b>
              <b><i className="meta" />Meta</b>
            </div>
          </div>
          <AgentScene suspended={preview !== null} />
        </section>

        <section className="home-width features" id="funciones" aria-label="Funciones de Mostrador">
          {features.map(feature => (
            <article key={feature.name}>
              <Image width={84} height={84} alt="" src={"/" + feature.icon + ".webp"} unoptimized />
              <h2>{feature.name}</h2>
              <p>{feature.copy}</p>
            </article>
          ))}
        </section>

        <section className="home-width process" id="como-funciona" aria-labelledby="process-title">
          <div className="process-copy">
            <h2 id="process-title">Cómo funciona</h2>
            <ol>
              {steps.map(([title, copy]) => (
                <li key={title}><h3>{title}</h3><p>{copy}</p></li>
              ))}
            </ol>
            <button type="button" className="home-button action-primary" onClick={() => openPreview("demo")}>
              <Play size={18} fill="currentColor" /> Probar demo
            </button>
          </div>
          <button type="button" className="capture" onClick={() => openPreview("capture")} aria-label="Ampliar captura real de WhatsApp">
            <span className="phone-frame">
              <Image src="/chat-calzado-sur.png" width={344} height={864} alt={chatAlt} unoptimized />
            </span>
            <span className="capture-label"><Maximize2 size={16} /> Ampliar chat real</span>
          </button>
        </section>
      </main>

      <footer className="home-footer home-width">
        <Brand />
        <a href="#inicio">Volver arriba <ArrowUp size={17} /></a>
      </footer>

      <dialog ref={dialog} className="preview" data-view={preview} aria-labelledby="preview-title"
        onClose={() => setPreview(null)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="preview-inner">
          <header>
            <span className="brand-icon" aria-hidden="true" />
            <div>
              <h2 id="preview-title">{preview === "demo" ? "Calzado Sur" : "Chat real de WhatsApp"}</h2>
              <p>{preview === "demo" ? "Demo con el motor local" : "Captura original de Calzado Sur"}</p>
            </div>
            <button type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={22} /></button>
          </header>
          {preview === "capture" && (
            <div className="full-chat" tabIndex={0} aria-label="Conversación completa">
              <Image src="/chat-calzado-sur.png" width={344} height={864} alt={chatAlt} unoptimized />
            </div>
          )}
          {preview === "demo" && <DemoChat />}
        </div>
      </dialog>
    </div>
  );
}
