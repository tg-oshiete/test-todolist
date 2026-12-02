"use client";
import { useRef, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import {
  fields,
  fieldErrors,
  priorities,
  projectName,
  type Priority,
  type Project,
  type Task,
  type TaskFields,
} from "@/lib/model";
import { errorText, RequestError } from "@/lib/http";
import type { SaveChange } from "./quick-add";
import { Modal } from "./ui/dialog";
import { Button } from "./ui/button";

function useSubmission() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setErrors({});
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
      if (e instanceof RequestError) setErrors(e.fields);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, errors, setErrors, run };
}
function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? (
    <small className="error-text" id={id}>
      {text}
    </small>
  ) : null;
}
function ConfirmDeletion({
  name,
  detail,
  busy,
  error,
  onCancel,
  onDelete,
}: {
  name: string;
  detail: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="fields-stack">
      <p className="item-quote">{name}</p>
      <p>{detail}</p>
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Отмена
        </Button>
        <Button variant="destructive" disabled={busy} onClick={onDelete}>
          {busy ? "Удаляем…" : "Подтвердить удаление"}
        </Button>
      </div>
    </div>
  );
}
export function TaskEditor({
  task,
  projects,
  save,
  onClose,
}: {
  task: Task;
  projects: Project[];
  save: SaveChange;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<TaskFields>({
    title: task.title,
    description: task.description,
    priority: task.priority,
    project_id: task.project_id,
    due_date: task.due_date,
  });
  const [deleting, setDeleting] = useState(false);
  const form = useSubmission();
  function update<K extends keyof TaskFields>(key: K, value: TaskFields[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const valid = fields.safeParse(draft);
    if (!valid.success) {
      const errors = fieldErrors(valid.error);
      form.setErrors(errors);
      document.getElementById("edit-" + Object.keys(errors)[0])?.focus();
      return;
    }
    void form.run(async () => {
      await save({ op: "editTask", id: task.id, version: task.updated_at, ...valid.data });
      onClose();
    });
  }
  return (
    <Modal
      title={deleting ? "Удалить задачу?" : "Детали задачи"}
      description={
        deleting
          ? "Подтвердите удаление из личного списка."
          : "Название, заметки и параметры планирования."
      }
      pending={form.busy}
      onClose={onClose}
    >
      {deleting ? (
        <ConfirmDeletion
          name={task.title}
          detail="После удаления восстановить задачу из списка нельзя."
          busy={form.busy}
          error={form.error}
          onCancel={() => setDeleting(false)}
          onDelete={() =>
            void form.run(async () => {
              await save({ op: "deleteTask", id: task.id, version: task.updated_at });
              onClose();
            })
          }
        />
      ) : (
        <form className="fields-stack" onSubmit={submit} noValidate aria-busy={form.busy}>
          <div className="field">
            <label htmlFor="edit-title">Название задачи</label>
            <input
              id="edit-title"
              value={draft.title}
              onChange={(e) => update("title", e.target.value)}
              aria-invalid={!!form.errors.title}
              aria-describedby="title-error"
              required
            />
            <FieldError id="title-error" text={form.errors.title} />
          </div>
          <div className="field">
            <label htmlFor="edit-description">Описание</label>
            <textarea
              id="edit-description"
              value={draft.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Добавьте детали, если нужно"
              aria-invalid={!!form.errors.description}
              aria-describedby="description-error"
            />
            <FieldError id="description-error" text={form.errors.description} />
          </div>
          <label className="field">
            Проект
            <select
              value={draft.project_id ?? ""}
              onChange={(e) => update("project_id", e.target.value || null)}
            >
              <option value="">Без проекта · Входящие</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="field-pair">
            <label className="field">
              Приоритет
              <select
                value={draft.priority}
                onChange={(e) => update("priority", e.target.value as Priority)}
              >
                {Object.entries(priorities).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              <label htmlFor="edit-due_date">Срок</label>
              <input
                id="edit-due_date"
                type="date"
                min="0001-01-01"
                max="9999-12-31"
                value={draft.due_date ?? ""}
                onChange={(e) => update("due_date", e.target.value || null)}
                aria-describedby="date-error"
              />
              <FieldError id="date-error" text={form.errors.due_date} />
            </div>
          </div>
          {form.error && (
            <p role="alert" className="error-box">
              {form.error}
            </p>
          )}
          <div className="dialog-actions">
            <Button
              className="danger-link"
              variant="ghost"
              disabled={form.busy}
              onClick={() => setDeleting(true)}
            >
              <Trash2 size={16} />
              Удалить
            </Button>
            <Button type="submit" disabled={form.busy}>
              {form.busy ? "Сохраняем…" : "Сохранить"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
export function ProjectEditor({
  project,
  save,
  onClose,
  onSelect,
}: {
  project?: Project;
  save: SaveChange;
  onClose: () => void;
  onSelect: (id: string | null) => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [deleting, setDeleting] = useState(false);
  const id = useRef<string | null>(null);
  const form = useSubmission();
  function submit(e: FormEvent) {
    e.preventDefault();
    const valid = projectName.safeParse(name);
    if (!valid.success) {
      form.setErrors({ name: valid.error.issues[0].message });
      return;
    }
    void form.run(async () => {
      if (project)
        await save({
          op: "renameProject",
          id: project.id,
          version: project.updated_at,
          name: valid.data,
        });
      else {
        id.current ??= crypto.randomUUID();
        await save({ op: "createProject", id: id.current, name: valid.data });
        onSelect(id.current);
      }
      onClose();
    });
  }
  return (
    <Modal
      title={deleting ? "Удалить проект?" : project ? "Настройки проекта" : "Новый проект"}
      description={
        deleting
          ? "Проверьте, что выбран нужный проект."
          : project
            ? "Измените название или удалите проект."
            : "Объедините задачи, которые относятся к одному делу."
      }
      pending={form.busy}
      onClose={onClose}
    >
      {deleting && project ? (
        <ConfirmDeletion
          name={project.name}
          detail="Активные задачи перейдут во «Входящие». Завершённые останутся в разделе «Выполненные». Сроки и приоритеты сохранятся."
          busy={form.busy}
          error={form.error}
          onCancel={() => setDeleting(false)}
          onDelete={() =>
            void form.run(async () => {
              await save({ op: "deleteProject", id: project.id, version: project.updated_at });
              onSelect(null);
              onClose();
            })
          }
        />
      ) : (
        <form className="fields-stack" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="project-name">Название проекта</label>
            <input
              id="project-name"
              placeholder="Например, ремонт кухни"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              aria-invalid={!!form.errors.name}
              aria-describedby="project-error"
            />
            <FieldError id="project-error" text={form.errors.name} />
          </div>
          {form.error && (
            <p className="error-box" role="alert">
              {form.error}
            </p>
          )}
          <div className="dialog-actions">
            {project && (
              <Button
                className="danger-link"
                variant="ghost"
                disabled={form.busy}
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={16} />
                Удалить проект
              </Button>
            )}
            <Button type="submit" disabled={form.busy}>
              {form.busy ? "Сохраняем…" : project ? "Сохранить" : "Создать проект"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
