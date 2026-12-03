"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Equal,
  Folder,
  Search,
} from "lucide-react";
import {
  isLate,
  priorityLabels,
  progress,
  shortDate,
  statusLabels,
  type ManagerProject,
  type ManagerTask,
  type Status,
} from "@/lib/taskmanager/model";
import type { Priority } from "@/lib/model";
import { useBoard } from "./provider";

export const statusIcons = {
  todo: Circle,
  progress: CircleDashed,
  review: CircleDot,
  done: CircleCheck,
};
export function StatusBadge({ value }: { value: Status }) {
  const Icon = statusIcons[value];
  return (
    <span className={"tm-status status-" + value}>
      <Icon size={14} />
      <span>{statusLabels[value]}</span>
    </span>
  );
}
export function PriorityBadge({ value }: { value: Priority }) {
  const Icon = { high: ArrowUp, normal: Equal, low: ArrowDown }[value];
  return (
    <span className={"tm-priority priority-" + value}>
      <Icon size={14} />
      <span>{priorityLabels[value]}</span>
    </span>
  );
}
export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="c-meter"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: value + "%" }} />
    </div>
  );
}
export function Count({ children }: { children: ReactNode }) {
  return <span className="c-count">{children}</span>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="c-empty-result">{children}</p>;
}
export function TaskLink({ task }: { task: ManagerTask }) {
  return (
    <Link className="c-title-button c-title-text" href={"/app/tasks/" + task.id}>
      {task.title}
    </Link>
  );
}
export function ProjectLink({ id, className }: { id: string | null; className?: string }) {
  const { data } = useBoard();
  const project = data.projects.find((p) => p.id === id);
  return project ? (
    <Link className={className} href={"/app/projects/" + project.id}>
      {project.name}
    </Link>
  ) : null;
}
export function ProjectCard({
  project,
  tasks,
  actions,
}: {
  project: ManagerProject;
  tasks: ManagerTask[];
  actions?: ReactNode;
}) {
  const stat = progress(tasks.filter((t) => t.project === project.id));
  return (
    <article className="c-project-item">
      <div className="c-project-heading">
        <span className="c-project-symbol">
          <Folder size={19} />
        </span>
        <div>
          <h3>
            <ProjectLink id={project.id} className="c-title-button" />
          </h3>
          <span className="c-small">
            {project.due ? "До " + shortDate(project.due) : "Без срока"}
          </span>
        </div>
        <span className="c-project-percent">{stat.percent}%</span>
        {actions}
      </div>
      <Meter value={stat.percent} label={"Прогресс проекта " + project.name} />
      <div className="c-project-bottom">
        <span>
          {stat.done} из {stat.total} готово
        </span>
      </div>
    </article>
  );
}
export function dateState(task: ManagerTask, today: string) {
  if (isLate(task, today)) return { className: "c-late", caption: "Просрочено" };
  if (task.status !== "done" && task.due === today)
    return { className: "c-today-date", caption: "Сегодня" };
  return { className: "", caption: "" };
}
export function SearchBox({
  value,
  onChange,
  label,
  placeholder,
  board = false,
  focus = false,
}: {
  value: string;
  onChange: (s: string) => void;
  label: string;
  placeholder: string;
  board?: boolean;
  focus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <label className={"c-search" + (board ? " c-board-search" : "")}>
      <Search size={board ? 17 : 18} />
      <input
        ref={ref}
        id={board ? "board-search" : "task-search"}
        type="search"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Popover({
  label,
  trigger,
  className,
  children,
  disabled = false,
  returnFocus = false,
}: {
  label: string;
  trigger: ReactNode;
  className: string;
  children: ReactNode;
  returnFocus?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  function closeSelection() {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      className="c-popover-anchor"
      ref={ref}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        type="button"
        ref={button}
        className={className}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div
          className="c-popover"
          onClick={(e) => {
            const action = (e.target as Element).closest("a,button");
            if (
              action &&
              !(action instanceof HTMLButtonElement && action.form && action.type === "submit")
            )
              closeSelection();
          }}
          onSubmit={closeSelection}
        >
          {children}
        </div>
      )}
    </div>
  );
}
