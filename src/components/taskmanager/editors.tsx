"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { errorText } from "@/lib/http";
import {
  taskInput,
  projectInput,
  statusLabels,
  priorityLabels,
  type ManagerProject,
  type ManagerTask,
  type Status,
  type Mutation,
} from "@/lib/taskmanager/model";
import { useBoard } from "./provider";

type Editor =
  | { kind: "task"; task?: ManagerTask; project?: string; status?: Status }
  | { kind: "project"; project?: ManagerProject }
  | { kind: "deleteTask"; task: ManagerTask }
  | { kind: "deleteProject"; project: ManagerProject };
const EditorContext = createContext<(value: Editor) => void>(() => {});
export const useEditor = () => useContext(EditorContext);
export function EditorHost({ children }: { children: ReactNode }) {
  const [editor, setEditor] = useState<Editor | null>(null);
  return (
    <EditorContext.Provider value={setEditor}>
      {children}
      {editor && <EditorDialog editor={editor} close={() => setEditor(null)} />}
    </EditorContext.Provider>
  );
}
export function CreateTask({
  project,
  status,
  children,
  className = "c-primary",
  label,
}: {
  project?: string;
  status?: Status;
  children?: ReactNode;
  className?: string;
  label?: string;
}) {
  const show = useEditor();
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={() => show({ kind: "task", project, status })}
    >
      <Plus size={className === "c-primary" ? 18 : 16} />
      {children === undefined ? "Создать задачу" : children}
    </button>
  );
}
function EditorDialog({ editor, close }: { editor: Editor; close: () => void }) {
  const { data, save } = useBoard();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [id] = useState(() => crypto.randomUUID());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const isTask = editor.kind === "task";
  const deleting = editor.kind === "deleteTask" || editor.kind === "deleteProject";
  const task = editor.kind === "task" ? editor.task : undefined;
  const project = editor.kind === "project" ? editor.project : undefined;
  const title = deleting
    ? editor.kind === "deleteTask"
      ? "Удалить задачу?"
      : "Удалить проект?"
    : isTask
      ? task
        ? "Изменить задачу"
        : "Создать задачу"
      : project
        ? "Изменить проект"
        : "Создать проект";
  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node?.showModal();
    node?.querySelector<HTMLElement>("[data-first-field]")?.focus();
    return () => {
      node?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");
    let change: Mutation;
    if (editor.kind === "deleteTask")
      change = { op: "deleteTask", id: editor.task.id, version: editor.task.version };
    else if (editor.kind === "deleteProject")
      change = { op: "deleteProject", id: editor.project.id, version: editor.project.version };
    else if (isTask) {
      const result = taskInput.safeParse({
        title: value("title"),
        project: value("project") || null,
        status: value("status"),
        priority: value("priority"),
        due: value("due") || null,
        description: value("description"),
        tag: value("tag"),
      });
      if (!result.success) {
        setError(result.error.issues[0].message);
        e.currentTarget
          .querySelector<HTMLElement>('[name="' + String(result.error.issues[0].path[0]) + '"]')
          ?.focus();
        return;
      }
      change = task
        ? { op: "editTask", id: task.id, version: task.version, fields: result.data }
        : { op: "createTask", id, fields: result.data };
    } else {
      const result = projectInput.safeParse({
        name: value("name"),
        description: value("description"),
        due: value("due") || null,
      });
      if (!result.success) {
        setError(result.error.issues[0].message);
        return;
      }
      change = project
        ? { op: "editProject", id: project.id, version: project.version, fields: result.data }
        : { op: "createProject", id, fields: result.data };
    }
    setError("");
    setBusy(true);
    lock.current = true;
    try {
      const result = await save(change);
      if (change.op === "createTask" && "task" in result)
        router.push("/app/tasks/" + result.task.id);
      if (change.op === "createProject" && "project" in result)
        router.push("/app/projects/" + result.project.id);
      if (editor.kind === "deleteTask")
        router.push(editor.task.project ? "/app/projects/" + editor.task.project : "/app/tasks");
      if (editor.kind === "deleteProject") router.push("/app/projects");
      close();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <dialog
      ref={dialog}
      className="tm-modal"
      aria-labelledby="manager-editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="tm-modal-heading">
        <h2 id="manager-editor-title">{title}</h2>
      </div>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy}>
          {deleting ? (
            <p>
              {editor.kind === "deleteTask"
                ? "Будут удалены задача «" + editor.task.title + "», её чек-лист и заметки."
                : "Задачи проекта «" +
                  editor.project.name +
                  "» останутся в разделе «Задачи» без проекта."}
            </p>
          ) : isTask ? (
            <>
              <label>
                Название задачи
                <input
                  data-first-field
                  name="title"
                  defaultValue={task?.title}
                  placeholder="Что нужно сделать?"
                  required
                />
              </label>
              <label>
                Проект
                <select
                  name="project"
                  defaultValue={task ? (task.project ?? "") : (editor.project ?? "")}
                >
                  <option value="">Без проекта</option>
                  {data.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="tm-modal-grid">
                <label>
                  Статус
                  <select name="status" defaultValue={task?.status ?? editor.status ?? "todo"}>
                    {Object.entries(statusLabels).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Приоритет
                  <select name="priority" defaultValue={task?.priority ?? "normal"}>
                    {Object.entries(priorityLabels).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Срок
                  <input
                    type="date"
                    name="due"
                    defaultValue={task ? (task.due ?? "") : data.today}
                  />
                </label>
              </div>
              <details className="tm-extra-fields" open={task ? true : undefined}>
                <summary>Описание и детали</summary>
                <label>
                  Описание
                  <textarea name="description" defaultValue={task?.description} />
                </label>
                <label>
                  Категория
                  <input name="tag" defaultValue={task?.tag} />
                </label>
              </details>
            </>
          ) : (
            <>
              <label>
                Название проекта
                <input data-first-field name="name" defaultValue={project?.name} required />
              </label>
              <label>
                Описание
                <textarea name="description" defaultValue={project?.description} />
              </label>
              <label>
                Срок проекта
                <input name="due" type="date" defaultValue={project?.due ?? ""} />
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="tm-form-error">
              {error}
            </p>
          )}
          <div className="tm-modal-actions">
            <button type="button" className="c-secondary" onClick={close}>
              Отмена
            </button>
            <button type="submit" className="c-primary">
              {busy
                ? "Сохранение…"
                : deleting
                  ? "Подтвердить удаление"
                  : task || project
                    ? "Сохранить"
                    : title}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
