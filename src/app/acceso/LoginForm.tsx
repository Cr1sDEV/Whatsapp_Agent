"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export function LoginForm() {
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  return (
    <form className="login-form" method="post" action="/api/session" onSubmit={async event => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      const key = String(new FormData(form).get("key") ?? "").trim();
      setPending(true);
      setError("");
      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key }),
        });
        if (response.ok) {
          form.reset();
          window.location.replace("/panel");
          return;
        }
        setError(response.status === 401 ? "La clave no es correcta. Revisa la clave e inténtalo otra vez."
          : "No se pudo iniciar sesión. Inténtalo de nuevo.");
      } catch {
        setError("No se pudo conectar. Revisa tu conexión e inténtalo otra vez.");
      }
      setPending(false);
    }}>
      <input type="hidden" name="username" autoComplete="username" value="administrador" />
      <label htmlFor="key">Clave de administrador</label>
      <div className="login-input">
        <input type={show ? "text" : "password"} id="key" className="input" name="key"
          placeholder="Tu clave de acceso" autoComplete="current-password" autoCapitalize="none"
          spellCheck={false} required maxLength={128} aria-invalid={!!error} />
        <button type="button" aria-label={show ? "Ocultar clave" : "Mostrar clave"}
          onClick={() => setShow(!show)}>
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        <LockKeyhole size={17} /> {pending ? "Verificando…" : "Entrar al panel"}
      </button>
    </form>
  );
}
