"use client";
import { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
function subscribe(update: () => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const changed = () => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("listok.theme");
    } catch {}
    document.documentElement.dataset.theme =
      saved === "dark" || (saved !== "light" && media.matches) ? "dark" : "light";
    update();
  };
  if (!document.documentElement.dataset.theme) changed();
  media.addEventListener("change", changed);
  window.addEventListener("storage", changed);
  window.addEventListener("listok-theme", update);
  return () => {
    media.removeEventListener("change", changed);
    window.removeEventListener("storage", changed);
    window.removeEventListener("listok-theme", update);
  };
}
export function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );
  const label = dark ? "Включить светлую тему" : "Включить тёмную тему";
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("listok.theme", next);
    } catch {}
    window.dispatchEvent(new Event("listok-theme"));
  };
  return (
    <button
      type="button"
      className="c-icon-button c-theme-toggle"
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  );
}
