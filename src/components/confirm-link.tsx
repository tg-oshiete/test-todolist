"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { AuthForm } from "./auth-form";
function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}
export function ConfirmLink({ configError }: { configError?: string }) {
  // The fragment is read in the browser so email credentials stay out of request URLs.
  const source = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1) || location.search.slice(1),
    () => null,
  );
  if (source === null)
    return (
      <section className="tm-access-card" role="status">
        Открываем ссылку из письма…
      </section>
    );
  const params = new URLSearchParams(source),
    token = params.get("token_hash"),
    type = params.get("type");
  if (!token || (type !== "signup" && type !== "recovery"))
    return (
      <section className="tm-access-card">
        <h1>Проверьте ссылку</h1>
        <p className="tm-access-description">Откройте полную ссылку из последнего письма.</p>
        <Link className="text-link" href="/forgot">
          Запросить восстановление
        </Link>
      </section>
    );
  return <AuthForm mode="confirm" token={token} type={type} configError={configError} />;
}
