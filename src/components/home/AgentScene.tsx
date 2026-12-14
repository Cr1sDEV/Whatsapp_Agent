"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function AgentScene({ suspended }: { suspended: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const suspendedRef = useRef(false);

  useEffect(() => {
    suspendedRef.current = suspended || paused;
  }, [paused, suspended]);

  useEffect(() => {
    const surface = canvas.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: ReturnType<typeof import("./scene").createScene> | undefined;
    let frame = 0, elapsed = 0, last = 0;
    let x = 0, y = 0, aimX = 0, aimY = 0;
    let disposed = false, visible = false, loading = false;

    const move = (event: PointerEvent) => {
      const rect = surface.getBoundingClientRect();
      aimX = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      aimY = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    };
    const reset = () => { aimX = aimY = 0; };

    function animate(now: number) {
      if (!scene || disposed || !visible || motion.matches) return;
      frame = requestAnimationFrame(animate);
      if (suspendedRef.current || now - last < 1000 / 32) return;
      elapsed += Math.min(0.065, (now - last) / 1000);
      last = now;
      x += 0.09 * (aimX - x);
      y += 0.09 * (aimY - y);
      scene.draw(elapsed, x, y);
    }

    async function sync() {
      cancelAnimationFrame(frame);
      if (!visible || motion.matches || disposed || loading) return;
      if (!scene) {
        loading = true;
        try {
          if (!window.WebGL2RenderingContext) return;
          const { createScene } = await import("./scene");
          if (disposed || !visible || motion.matches) return;
          scene = createScene(surface);
          scene.draw(0);
          setReady(true);
        } catch {
          // The pre-rendered pose stays visible when WebGL isn't available.
          return;
        } finally {
          loading = false;
        }
      }
      frame = requestAnimationFrame(animate);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void sync();
    });
    const hideCanvas = () => setReady(false);
    const revealCanvas = () => {
      scene?.draw(elapsed, x, y);
      setReady(true);
    };
    observer.observe(surface);
    surface.addEventListener("webglcontextlost", hideCanvas);
    surface.addEventListener("webglcontextrestored", revealCanvas);
    motion.addEventListener("change", sync);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerleave", reset);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      surface.removeEventListener("webglcontextlost", hideCanvas);
      surface.removeEventListener("webglcontextrestored", revealCanvas);
      motion.removeEventListener("change", sync);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerleave", reset);
      scene?.dispose();
    };
  }, []);

  return (
    <div className="agent-art">
      <div className="agent-orbit" aria-hidden="true" />
      <div className="agent-shadow" aria-hidden="true" />
      <Image alt="Robot de Mostrador con el ícono de WhatsApp y un globo de chat"
        className="agent-poster" src="/mostrador-3d.webp" width={1280} height={1080} priority unoptimized />
      <canvas ref={canvas} aria-hidden="true" className="agent-canvas" data-ready={ready} />
      {ready && (
        <button type="button" className="motion-button" onClick={() => setPaused(!paused)}
          aria-label={paused ? "Reanudar animación" : "Pausar animación"}>
          {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
        </button>
      )}
    </div>
  );
}
