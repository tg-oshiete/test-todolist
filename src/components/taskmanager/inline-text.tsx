import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { errorText, RequestError } from "@/lib/http";

type Props = {
  label: string;
  value: string;
  empty?: string;
  requiredMessage?: string;
  singleLine?: boolean;
  children?: ReactNode;
  editLabel?: string;
  onSave: (value: string) => Promise<void>;
  onClose?: () => void;
};

export function InlineText({
  label,
  value,
  empty,
  editLabel = "Редактировать описание",
  requiredMessage,
  singleLine = false,
  children,
  onSave,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<string | null>(onClose ? "" : null);
  const [original, setOriginal] = useState(value);
  const changedElsewhere = !onClose && value !== original;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);

  function close() {
    if (onClose) onClose();
    else {
      setDraft(null);
      requestAnimationFrame(() => opener.current?.focus());
    }
  }

  const Field = singleLine ? "input" : "textarea";

  if (draft === null) {
    return (
      <>
        {children}
        <button
          type="button"
          ref={opener}
          className={children ? "c-icon-button" : "c-editable-text"}
          aria-label={editLabel}
          aria-describedby={children ? undefined : inputId + "-preview"}
          title={editLabel}
          onClick={() => {
            setOriginal(value);
            setDraft(value);
            setError("");
          }}
        >
          {!children && (
            <span id={inputId + "-preview"} className={value ? "" : "c-text-placeholder"}>
              {value || empty}
            </span>
          )}
          <Pencil size={15} aria-hidden="true" />
        </button>
      </>
    );
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || draft === null) return;
    const next = requiredMessage ? draft.trim() : draft;
    if (requiredMessage && !next) {
      setError(requiredMessage);
      return;
    }
    if (next === value) {
      close();
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await onSave(next);
      close();
    } catch (reason) {
      setError(
        reason instanceof RequestError && reason.status === 409
          ? "Задача изменилась. Сверьте текст перед сохранением."
          : errorText(reason),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="c-inline-form"
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) {
          event.preventDefault();
          close();
        }
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
    >
      <label htmlFor={inputId} className={onClose ? "c-small" : "sr-only"}>
        {label}
      </label>
      <Field
        id={inputId}
        autoFocus
        rows={singleLine ? undefined : 3}
        value={draft}
        maxLength={singleLine ? 200 : 5000}
        readOnly={busy}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? inputId + "-error" : undefined}
        onChange={(event) => setDraft(event.target.value)}
      />
      {error && (
        <p className="tm-form-error" id={inputId + "-error"} role="alert">
          {error}
        </p>
      )}
      {changedElsewhere && (
        <blockquote className="c-saved-text">
          <span className="c-small">Сохранённый текст</span>
          <p>{value || "Пусто"}</p>
        </blockquote>
      )}
      <div className="c-inline-actions">
        <button type="submit" className="c-primary" disabled={busy}>
          {changedElsewhere ? "Сохранить мой текст" : "Сохранить"}
        </button>
        <button type="button" className="c-secondary" disabled={busy} onClick={close}>
          Отмена
        </button>
      </div>
    </form>
  );
}
