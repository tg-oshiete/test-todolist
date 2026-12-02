"use client";
import { useRef, useState } from "react";
import { FileUp, HardDrive } from "lucide-react";
import { legacyList, STORAGE_KEY, type LegacyRecord } from "@/lib/model";
import { errorText } from "@/lib/http";
import type { SaveChange } from "./quick-add";
import { Modal } from "./ui/dialog";
import { Button } from "./ui/button";
export function ImportDialog({ save, onClose }: { save: SaveChange; onClose: () => void }) {
  const [records, setRecords] = useState<LegacyRecord[]>([]);
  const [error, setError] = useState("");
  const [report, setReport] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const lock = useRef(false);
  function parse(raw: string | null) {
    setRecords([]);
    setError("");
    setReport("");
    setProgress("");
    if (raw === null) {
      setError("На этом адресе сохранённый список не найден. Загрузите JSON со старого адреса.");
      return;
    }
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      setError("Не удалось прочитать JSON. Проверьте исходный файл.");
      return;
    }
    const valid = legacyList.safeParse(input);
    if (!valid.success) {
      const issue = valid.error.issues[0];
      setError(
        typeof issue.path[0] === "number"
          ? `Строка ${issue.path[0] + 1}: ${issue.path[1] === "text" ? issue.message : "проверьте идентификатор и признак выполнения."} Исправьте копию файла и выберите её снова.`
          : "Нужен массив задач из старой версии Листка.",
      );
      return;
    }
    setRecords(valid.data);
    if (!valid.data.length) setReport("В старом списке нет задач.");
  }
  async function run() {
    if (lock.current || !records.length) return;
    lock.current = true;
    setBusy(true);
    setError("");
    let added = 0,
      confirmed = 0;
    try {
      for (let i = 0; i < records.length; i += 100) {
        const part = records.slice(i, i + 100);
        setProgress(`Переносим записи ${i + 1}–${i + part.length} из ${records.length}…`);
        const result = await save({ op: "import", records: part });
        added += result.added ?? 0;
        confirmed += part.length;
      }
      setReport(`Добавлено: ${added}. Уже перенесено ранее: ${records.length - added}.`);
      setRecords([]);
    } catch (e) {
      setError(`${errorText(e)} Подтверждено записей: ${confirmed}. Можно повторить перенос.`);
    } finally {
      lock.current = false;
      setBusy(false);
      setProgress("");
    }
  }
  return (
    <Modal
      title="Перенос из старого Листка"
      description="Откройте список из этого браузера или выберите JSON, экспортированный на старом адресе. Исходные данные сохранятся."
      pending={busy}
      onClose={onClose}
    >
      <div className="fields-stack">
        <Button
          disabled={busy}
          variant="outline"
          onClick={() => {
            try {
              parse(localStorage.getItem(STORAGE_KEY));
            } catch {
              setError("Браузер закрыл доступ к хранилищу. Выберите JSON-файл.");
            }
          }}
        >
          <HardDrive size={17} />
          Найти в этом браузере
        </Button>
        <div className="field">
          <label htmlFor="legacy-file">
            <FileUp size={16} className="inline-icon" /> Файл старого списка
          </label>
          <input
            type="file"
            id="legacy-file"
            accept=".json,application/json"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 5 * 1024 * 1024) {
                  setRecords([]);
                  setReport("");
                  setError(
                    "Максимальный размер файла — 5 МБ. Разделите копию на несколько массивов.",
                  );
                  return;
                }
                parse(await file.text());
              } catch {
                setError("Файл не удалось прочитать.");
              }
            }}
          />
        </div>
        {!!records.length && (
          <p>
            Готово к переносу записей: <strong>{records.length}</strong>. Отметки выполнения
            сохранятся.
          </p>
        )}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        {report && (
          <p className="notice" role="status">
            {report}
          </p>
        )}
        {progress && <p role="status">{progress}</p>}
        <div className="dialog-actions">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Закрыть
          </Button>
          {!!records.length && (
            <Button disabled={busy} onClick={run}>
              Импортировать
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
