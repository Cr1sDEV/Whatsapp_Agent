import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Mostrador, inicio">
      <span aria-hidden="true" className="brand-icon" />
      Mostrador
    </Link>
  );
}
