"use client";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { tasksByDeadline } from "@/lib/taskmanager/model";
import { useBoard } from "./provider";
import {
  Count,
  Empty,
  PriorityBadge,
  ProjectCard,
  ProjectLink,
  StatusBadge,
  TaskLink,
} from "./elements";
import { CreateTask } from "./editors";
import { Completion, TaskTile } from "./tasks";

function latestThree<T extends { id: string; createdAt: string }>(items: T[]) {
  return [...items]
    .sort((a, b) => {
      if (a.createdAt === b.createdAt) return a.id.localeCompare(b.id);
      return a.createdAt < b.createdAt ? 1 : -1;
    })
    .slice(0, 3);
}
export function Overview() {
  const { data } = useBoard();
  const { tasks, projects } = data;
  const { today, overdue } = tasksByDeadline(tasks, data.today);
  return (
    <>
      <section className="c-page-heading">
        <h1>Обзор</h1>
        <CreateTask />
      </section>
      <div className="c-overview-grid">
        <section className="c-panel c-today">
          <div className="c-section-heading">
            <h2>
              Сегодня<Count>{today.length}</Count>
            </h2>
          </div>
          <div className="c-overview-items">
            {today.length ? (
              latestThree(today).map((t) => (
                <article className="c-today-item" key={t.id}>
                  <Completion task={t} overview />
                  <div className="c-today-main">
                    <h3>
                      <TaskLink task={t} />
                    </h3>
                    <div className="c-today-sub">
                      {t.project && (
                        <>
                          <ProjectLink id={t.project} />
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <StatusBadge value={t.status} />
                    </div>
                  </div>
                  <div className="c-today-right">
                    <PriorityBadge value={t.priority} />
                  </div>
                </article>
              ))
            ) : (
              <Empty>На сегодня задач нет</Empty>
            )}
          </div>
          <Link href="/app/tasks" className="c-text-action">
            Все задачи
          </Link>
        </section>
        <section className="c-panel c-projects">
          <div className="c-section-heading">
            <h2>
              <Link className="c-section-link" href="/app/projects">
                Проекты
              </Link>
              <Count>{projects.length}</Count>
            </h2>
          </div>
          <div className="c-overview-items">
            {projects.length ? (
              latestThree(projects).map((p) => <ProjectCard key={p.id} project={p} tasks={tasks} />)
            ) : (
              <Empty>Проектов пока нет</Empty>
            )}
          </div>
        </section>
      </div>
      <section className="c-attention">
        <div className="c-section-heading">
          <h2>
            <CircleAlert size={21} />
            Просрочено<Count>{overdue.length}</Count>
          </h2>
        </div>
        {overdue.length ? (
          <ul className="c-task-tiles" aria-label="Просроченные задачи">
            {overdue.map((task) => (
              <TaskTile key={task.id} task={task} />
            ))}
          </ul>
        ) : (
          <div className="c-panel">
            <Empty>Просроченных задач нет</Empty>
          </div>
        )}
      </section>
    </>
  );
}
