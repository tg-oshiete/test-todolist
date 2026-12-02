"use client";
import { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { Button } from "./ui/button";
function subscribe(update: () => void) {
  const changed = () => {
    try {
      const t = localStorage.getItem("listok.theme");
      document.documentElement.dataset.theme =
        t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
          ? "dark"
          : "light";
    } catch {}
    update();
  };
  const media = matchMedia("(prefers-color-scheme: dark)");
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
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("listok.theme", next);
        } catch {}
        window.dispatchEvent(new Event("listok-theme"));
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={18} />}
    </Button>
  );
}
