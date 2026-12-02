"use client";
import { useRef, useState } from "react";
import { CalendarDays, Check, Flag, FolderClosed, LoaderCircle } from "lucide-react";
import { displayDate, priorities, type Project, type Task } from "@/lib/model";
import type { SaveChange } from "./quick-add";
import { errorText } from "@/lib/http";
export function TaskRow({
  task,
  project,
  today,
  save,
  edit,
}: {
  task: Task;
  project?: Project;
  today: string;
  save: SaveChange;
  edit: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const done = !!task.completed_at;
  async function toggle() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await save({ op: "completeTask", id: task.id, version: task.updated_at, completed: !done });
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const overdue = !done && !!task.due_date && task.due_date < today;
  return (
    <li className={"task-row" + (done ? " is-done" : "")}>
      <button
        type="button"
        className="tick-target"
        role="checkbox"
        aria-checked={done}
        aria-label={(done ? "Вернуть в работу: " : "Завершить: ") + task.title}
        disabled={busy}
        onClick={toggle}
      >
        <span className="task-tick">
          {busy ? (
            <LoaderCircle className="spin" size={14} />
          ) : done ? (
            <Check size={14} strokeWidth={3} />
          ) : null}
        </span>
      </button>
      <button className="task-detail" onClick={edit} aria-label={"Открыть задачу: " + task.title}>
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          {project && (
            <span>
              <FolderClosed size={13} />
              {project.name}
            </span>
          )}
          {task.due_date && (
            <span className={overdue ? "past-date" : ""}>
              <CalendarDays size={13} />
              {overdue ? "Просрочено · " : ""}
              {task.due_date === today
                ? "Сегодня"
                : displayDate(task.due_date, {
                    day: "numeric",
                    month: "short",
                    ...(task.due_date.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
                  })}
            </span>
          )}
          {task.priority !== "normal" && (
            <span className={"priority-chip " + task.priority}>
              <Flag size={12} />
              {priorities[task.priority]}
            </span>
          )}
        </span>
      </button>
      {error && (
        <p role="alert" className="error-text row-error">
          {error}
        </p>
      )}
    </li>
  );
}
