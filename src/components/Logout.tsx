"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

export function Logout() {
  const [busy, setBusy] = useState(false);
  return (
    <button className="logout" type="button" aria-label="Cerrar sesión" title="Cerrar sesión"
      disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          const res = await fetch("/api/session", { method: "DELETE" });
          if (!res.ok) throw new Error();
          window.location.replace("/acceso");
        } catch {
          setBusy(false);
          window.alert("No se pudo cerrar la sesión. Revisa tu conexión e inténtalo otra vez.");
        }
      }}>
      <LogOut size={17} aria-hidden /> <span>Cerrar sesión</span>
    </button>
  );
}
