import { useSyncExternalStore } from "react";
import { LayoutGrid, List } from "lucide-react";

type View = "list" | "grid";
const defaults = { tasks: "list", projects: "grid" } as const;
const fallback: Record<keyof typeof defaults, View> = { ...defaults };
const viewEvent = "taskmanager-view-changed";

function subscribe(update: () => void) {
  window.addEventListener(viewEvent, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(viewEvent, update);
    window.removeEventListener("storage", update);
  };
}

export function useViewMode(section: keyof typeof defaults) {
  const key = "listok." + section + ".view";
  const view = useSyncExternalStore(
    subscribe,
    () => {
      try {
        const stored = localStorage.getItem(key);
        return stored === "list" || stored === "grid" ? stored : defaults[section];
      } catch {
        return fallback[section];
      }
    },
    () => defaults[section],
  );
  function select(next: View) {
    fallback[section] = next;
    try {
      localStorage.setItem(key, next);
    } catch {}
    window.dispatchEvent(new Event(viewEvent));
  }
  return { view, select };
}

export function ViewSwitch({
  view,
  select,
  label,
}: {
  view: View;
  select: (next: View) => void;
  label: string;
}) {
  return (
    <div className="c-view-switch" role="group" aria-label={label}>
      <button type="button" aria-pressed={view === "list"} onClick={() => select("list")}>
        <List size={17} />
        Список
      </button>
      <button type="button" aria-pressed={view === "grid"} onClick={() => select("grid")}>
        <LayoutGrid size={16} />
        Сетка
      </button>
    </div>
  );
}
