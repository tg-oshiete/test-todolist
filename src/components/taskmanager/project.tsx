"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import {
  CalendarDays,
  Columns3,
  Ellipsis,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { longDate, priorityLabels, progress, type ManagerProject } from "@/lib/taskmanager/model";
import { Count, Empty, Meter, Popover, ProjectCard, SearchBox } from "./elements";
import { CreateTask, useEditor } from "./editors";
import { useBoard } from "./provider";
import { matchesTask } from "./tasks";
import { useViewMode, ViewSwitch } from "./view-mode";

const ProjectBoard = dynamic(() => import("./project-board").then((module) => module.ProjectBoard));

export function Projects() {
  const { data } = useBoard();
  const show = useEditor();
  const mode = useViewMode("projects");
  return (
    <>
      <section className="c-page-heading">
        <h1>Проекты</h1>
        <div className="c-heading-actions c-directory-actions">
          <ViewSwitch {...mode} label="Вид проектов" />
          <button type="button" className="c-primary" onClick={() => show({ kind: "project" })}>
            <Plus size={18} />
            Создать проект
          </button>
        </div>
      </section>
      {data.projects.length ? (
        <div className={"c-project-directory c-directory-" + mode.view}>
          {data.projects.map((p) => (
            <div key={p.id} className="c-panel">
              <ProjectCard
                project={p}
                tasks={data.tasks}
                actions={
                  <Popover
                    label={"Настройки проекта " + p.name}
                    className="c-icon-button"
                    trigger={<Ellipsis size={18} />}
                  >
                    <button type="button" onClick={() => show({ kind: "project", project: p })}>
                      <Pencil size={16} />
                      Изменить проект
                    </button>
                    <button
                      type="button"
                      onClick={() => show({ kind: "deleteProject", project: p })}
                    >
                      <Trash2 size={16} />
                      Удалить проект
                    </button>
                  </Popover>
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="c-panel">
          <Empty>Проектов пока нет</Empty>
        </div>
      )}
    </>
  );
}
export function Project({ project: p }: { project: ManagerProject }) {
  const { data } = useBoard();
  const [query, setQuery] = useState(""),
    [filters, setFilters] = useState(false),
    [priority, setPriority] = useState("");
  const tasks = data.tasks.filter((t) => t.project === p.id);
  const stat = progress(tasks);
  const shown = tasks.filter(
    (t) => (!priority || priority === t.priority) && matchesTask(t, query, data),
  );
  return (
    <>
      <section className="c-page-heading c-project-title">
        <div>
          <h1>{p.name}</h1>
          {p.description && <p className="c-project-description">{p.description}</p>}
        </div>
        <CreateTask project={p.id} />
      </section>
      <section className="c-project-info">
        <div className="c-info-deadline">
          <span className="c-small">Срок проекта</span>
          <strong>
            <CalendarDays size={18} />
            {p.due ? longDate(p.due) : "Без срока"}
          </strong>
        </div>
        <div className="c-info-progress">
          <div>
            <span className="c-small">
              {stat.done} из {stat.total} готово
            </span>
            <strong>{stat.percent}%</strong>
          </div>
          <Meter label="Прогресс проекта" value={stat.percent} />
        </div>
      </section>
      <div className="c-board-toolbar">
        <div className="c-board-tab">
          <Columns3 size={18} />
          Доска <Count>{shown.length}</Count>
        </div>
        <div className="c-board-toolbar-right">
          <SearchBox
            board
            label="Поиск на доске"
            placeholder="Поиск на доске"
            value={query}
            onChange={setQuery}
          />
          <button
            type="button"
            className="c-secondary"
            aria-expanded={filters}
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={17} />
            Фильтры
            {priority && <Count>1</Count>}
          </button>
        </div>
      </div>
      {filters && (
        <div className="c-board-filter-panel">
          <label>
            Приоритет
            <select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">Любой приоритет</option>
              {Object.entries(priorityLabels).map(([v, s]) => (
                <option key={v} value={v}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="c-text-action" onClick={() => setPriority("")}>
            Сбросить
          </button>
        </div>
      )}
      <ProjectBoard project={p.id} tasks={shown} filtered={Boolean(query || priority)} />
    </>
  );
}
