"use client";
import { useRef, useState, type FormEvent } from "react";
import { Plus, LoaderCircle } from "lucide-react";
import { type Change, titleSchema } from "@/lib/model";
import { errorText } from "@/lib/http";
import { Button } from "./ui/button";
export type SaveChange = (change: Change) => Promise<{ added?: number }>;
export function QuickAdd({
  save,
  project,
  date,
}: {
  save: SaveChange;
  project: string | null;
  date: string | null;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const retry = useRef<{ fingerprint: string; id: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const parsed = titleSchema.safeParse(title);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      input.current?.focus();
      return;
    }
    const fingerprint = JSON.stringify([parsed.data, project, date]);
    if (retry.current?.fingerprint !== fingerprint)
      retry.current = { fingerprint, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await save({
        op: "createTask",
        id: retry.current.id,
        title: parsed.data,
        description: "",
        priority: "normal",
        project_id: project,
        due_date: date,
      });
      retry.current = null;
      setTitle("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }
  return (
    <form className="quick-form" onSubmit={submit} aria-busy={busy}>
      <div className="quick-line">
        <Plus aria-hidden="true" size={20} />
        <label className="sr-only" htmlFor="quick-title">
          Новая задача
        </label>
        <input
          id="quick-title"
          ref={input}
          placeholder="Что нужно сделать?"
          value={title}
          readOnly={busy}
          onChange={(e) => {
            setTitle(e.target.value);
            setError("");
          }}
          aria-invalid={!!error}
          aria-describedby={error ? "quick-error" : undefined}
        />
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} /> : "Добавить"}
        </Button>
      </div>
      {error && (
        <p id="quick-error" role="alert" className="error-text">
          {error}
        </p>
      )}
    </form>
  );
}
