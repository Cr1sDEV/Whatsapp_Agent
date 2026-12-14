import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/Brand";
import { adminContext, isAdmin } from "@/lib/admin/session";
import { LoginForm } from "./LoginForm";
import "./login.css";

export const metadata = {
  title: "Acceso al panel | Mostrador",
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  if (await isAdmin(await adminContext())) redirect("/panel");
  return (
    <main className="login-page">
      <div className="login-section">
        <Brand />
        <div className="login-card">
          <Image alt="" src="/mostrador-3d.webp" width={166} height={140} priority unoptimized />
          <h1>Acceso al panel</h1>
          <p>Ingresa tu clave para administrar las tiendas.</p>
          <LoginForm />
        </div>
        <Link className="back-home" href="/"><ArrowLeft size={17} /> Volver al inicio</Link>
      </div>
    </main>
  );
}
