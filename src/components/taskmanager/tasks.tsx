"use client";
import { useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  CalendarDays,
  Circle,
  CircleCheck,
  Folder,
  SlidersHorizontal,
} from "lucide-react";
import {
  priorityLabels,
  shortDate,
  statusLabels,
  type ManagerTask,
  type ManagerData,
} from "@/lib/taskmanager/model";
import { errorText } from "@/lib/http";
import { useBoard } from "./provider";
import {
  Count,
  dateState,
  Empty,
  PriorityBadge,
  ProjectLink,
  SearchBox,
  StatusBadge,
  TaskLink,
} from "./elements";
import { CreateTask } from "./editors";
import { useViewMode, ViewSwitch } from "./view-mode";

export function matchesTask(t: ManagerTask, query: string, data: ManagerData) {
  const q = query.trim().toLocaleLowerCase("ru");
  return (
    !q ||
    [t.title, t.description, t.tag, data.projects.find((p) => p.id === t.project)?.name]
      .join(" ")
      .toLocaleLowerCase("ru")
      .includes(q)
  );
}
export function Completion({ task, overview = false }: { task: ManagerTask; overview?: boolean }) {
  const { save } = useBoard();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const done = task.status === "done",
    Icon = done ? CircleCheck : Circle;
  async function toggle() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await save({
        op: "status",
        id: task.id,
        version: task.version,
        status: done ? "progress" : "done",
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className={overview ? "c-task-ring" : "c-task-select"}
        aria-label={(done ? "Вернуть в работу: " : "Завершить: ") + task.title}
        aria-pressed={done}
        onClick={toggle}
        disabled={busy}
      >
        <Icon size={overview ? 20 : 18} />
      </button>
      {error && (
        <span role="alert" className="tm-form-error">
          {error}
        </span>
      )}
    </>
  );
}
function TaskDue({ task }: { task: ManagerTask }) {
  const { data } = useBoard();
  const date = dateState(task, data.today);
  return (
    <span className="c-task-due">
      <span className={date.className}>{shortDate(task.due)}</span>
      {date.caption && <span className={"c-date-caption " + date.className}>{date.caption}</span>}
    </span>
  );
}
function TaskName({ task }: { task: ManagerTask }) {
  return (
    <div className="c-task-name">
      <Completion task={task} />
      <TaskLink task={task} />
    </div>
  );
}
function TaskRow({ t }: { t: ManagerTask }) {
  return (
    <tr>
      <td>
        <TaskName task={t} />
      </td>
      <td className="c-task-project">
        <ProjectLink id={t.project} className="c-project-label" />
      </td>
      <td className="c-task-status">
        <StatusBadge value={t.status} />
      </td>
      <td className="c-task-priority">
        <PriorityBadge value={t.priority} />
      </td>
      <td className="c-task-deadline">
        <TaskDue task={t} />
      </td>
    </tr>
  );
}
export function TaskTile({ task }: { task: ManagerTask }) {
  return (
    <li className="c-task-tile">
      <TaskName task={task} />
      {task.project && (
        <div className="c-tile-project">
          <Folder size={15} aria-hidden="true" />
          <ProjectLink id={task.project} />
        </div>
      )}
      <div className="c-tile-meta">
        <StatusBadge value={task.status} />
        <PriorityBadge value={task.priority} />
      </div>
      <div className="c-tile-deadline">
        <CalendarDays size={15} aria-hidden="true" />
        <TaskDue task={task} />
      </div>
    </li>
  );
}
export function Tasks({ focusSearch = false }: { focusSearch?: boolean }) {
  const { data } = useBoard();
  const mode = useViewMode("tasks");
  const [query, setQuery] = useState(""),
    [project, setProject] = useState(""),
    [status, setStatus] = useState(""),
    [priority, setPriority] = useState(""),
    [sort, setSort] = useState("default"),
    [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [project, status, priority, sort === "default" ? "" : sort].filter(
    Boolean,
  ).length;
  const found = data.tasks.filter(
    (t) =>
      (!project || (project === "none" ? !t.project : t.project === project)) &&
      (!status || t.status === status) &&
      (!priority || t.priority === priority) &&
      matchesTask(t, query, data),
  );
  if (sort === "due") found.sort((a, b) => (a.due ?? "99999").localeCompare(b.due ?? "99999"));
  if (sort === "priority") {
    const weights = { high: 0, normal: 1, low: 2 };
    found.sort((a, b) => weights[a.priority] - weights[b.priority]);
  }
  const [page, setPage] = useState(0);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(found.length / 25) - 1));
  const sliced = found.slice(currentPage * 25, currentPage * 25 + 25);
  return (
    <>
      <section className="c-page-heading">
        <h1>Задачи</h1>
        <div className="c-heading-actions">
          <ViewSwitch label="Вид задач" {...mode} />
          <CreateTask />
        </div>
      </section>
      <section className="c-task-workspace">
        <div className="c-list-topline">
          <SearchBox
            label="Поиск задач"
            placeholder="Найти задачу"
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
            focus={focusSearch}
          />
          <button
            type="button"
            className="c-secondary c-mobile-filter-toggle"
            aria-expanded={filtersOpen}
            aria-controls="task-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Фильтры{activeFilters > 0 && <Count>{activeFilters}</Count>}
          </button>
        </div>
        <div id="task-filters" className={"c-filters" + (filtersOpen ? " is-open" : "")}>
          <label>
            <select
              aria-label="Проект"
              value={project}
              onChange={(e) => {
                setProject(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Все проекты</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              {data.tasks.some((t) => !t.project) && <option value="none">Без проекта</option>}
            </select>
          </label>
          <label>
            <select
              aria-label="Статус"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Все статусы</option>
              {Object.entries(statusLabels).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select
              aria-label="Приоритет"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Любой приоритет</option>
              {Object.entries(priorityLabels).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="c-filter-space" />
          <label className="c-sort-label">
            <ArrowDownWideNarrow size={18} />
            <select
              aria-label="Сортировка"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(0);
              }}
            >
              <option value="default">По порядку</option>
              <option value="due">По сроку</option>
              <option value="priority">По приоритету</option>
            </select>
          </label>
        </div>
        {mode.view === "grid" ? (
          <ul className="c-task-tiles" aria-label="Задачи сеткой">
            {sliced.map((task) => (
              <TaskTile key={task.id} task={task} />
            ))}
          </ul>
        ) : (
          <table className="c-task-table">
            <colgroup>
              {[38, 19, 17, 14, 12].map((n, i) => (
                <col key={i} style={{ width: n + "%" }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {["Название", "Проект", "Статус", "Приоритет", "Срок"].map((s) => (
                  <th key={s} scope="col">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sliced.map((t) => (
                <TaskRow key={t.id} t={t} />
              ))}
            </tbody>
          </table>
        )}
        {!found.length && (
          <Empty>{data.tasks.length ? "Задачи не найдены" : "Задач пока нет"}</Empty>
        )}
        <div className="c-list-footer" aria-live="polite">
          <span>
            {found.length} из {data.tasks.length}
          </span>
          {found.length > 25 && (
            <div className="c-pagination">
              <button
                type="button"
                disabled={!currentPage}
                onClick={() => setPage(currentPage - 1)}
              >
                Назад
              </button>
              <span>
                {currentPage + 1} / {Math.ceil(found.length / 25)}
              </span>
              <button
                type="button"
                disabled={(currentPage + 1) * 25 >= found.length}
                onClick={() => setPage(currentPage + 1)}
              >
                Далее
              </button>
            </div>
          )}
          <span>{found.filter((t) => t.status === "done").length} завершено</span>
        </div>
      </section>
    </>
  );
}
