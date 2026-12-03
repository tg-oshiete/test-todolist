"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useBoard } from "./provider";
import { Header } from "./header";
import { EditorHost } from "./editors";
import { Overview } from "./overview";
import { Tasks } from "./tasks";
import { Project, Projects } from "./project";
import { Detail } from "./detail";

type Page = "overview" | "tasks" | "projects" | "project" | "task";
export function ManagerScreen({
  page,
  id,
  focusSearch = false,
  notice,
}: {
  page: Page;
  id?: string;
  focusSearch?: boolean;
  notice?: string;
}) {
  const { data, error, refresh } = useBoard();
  const task = page === "task" ? data.tasks.find((t) => t.id === id) : undefined;
  const project = page === "project" ? data.projects.find((p) => p.id === id) : undefined;
  const title = {
    overview: "Обзор",
    tasks: "Задачи",
    projects: "Проекты",
    task: task?.title ?? "Задача не найдена",
    project: project?.name ?? "Проект не найден",
  }[page];
  useEffect(() => {
    document.title = title + " · TaskManager";
  }, [title]);
  const failure = error && (
    <div role="alert" className="tm-form-error">
      {error}{" "}
      <button type="button" onClick={refresh}>
        Обновить данные
      </button>{" "}
      ·{" "}
      <a href="/login" target="_blank" rel="noreferrer">
        Войти в аккаунт
      </a>
    </div>
  );
  return (
    <div className="tm-app">
      <EditorHost>
        <Header page={page} />
        <main className={"c-main c-page-" + page}>
          {failure}
          {notice && (
            <p role="status" className="tm-notice">
              {notice}
            </p>
          )}
          {page === "overview" ? (
            <Overview />
          ) : page === "tasks" ? (
            <Tasks focusSearch={focusSearch} />
          ) : page === "projects" ? (
            <Projects />
          ) : task ? (
            <Detail key={task.id} task={task} />
          ) : project ? (
            <Project key={project.id} project={project} />
          ) : (
            <section className="c-panel">
              <h1>{title}</h1>
              <Link
                className="c-text-action"
                href={page === "task" ? "/app/tasks" : "/app/projects"}
              >
                Вернуться в {page === "task" ? "список задач" : "список проектов"}
              </Link>
            </section>
          )}
        </main>
      </EditorHost>
    </div>
  );
}
