import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { ManagerData, Mutation, TaskInput } from "../../src/lib/taskmanager/model";
import { app } from "./helpers";

export async function seedPersonalBoard(page: Page) {
  const snapshot = await page.request.get("/api/workspace/board?zone=Europe%2FMoscow");
  expect(snapshot.ok()).toBe(true);
  const { today } = (await snapshot.json()) as ManagerData;
  function day(offset: number) {
    const date = new Date(today + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  }
  async function save(change: Mutation) {
    const result = await page.request.post("/api/workspace/board", {
      headers: { Origin: app },
      data: change,
    });
    expect(result.status()).toBe(200);
  }
  const studio = randomUUID(),
    library = randomUUID();
  await save({
    op: "createProject",
    id: studio,
    fields: {
      name: "Сайт студии",
      description: "Дизайн и запуск сайта студии.",
      due: day(14),
    },
  });
  await save({
    op: "createProject",
    id: library,
    fields: {
      name: "База знаний",
      description: "Статьи, инструкции и заметки.",
      due: day(20),
    },
  });
  async function task(title: string, fields: Partial<TaskInput>) {
    const id = randomUUID();
    await save({
      op: "createTask",
      id,
      fields: {
        title,
        description: "",
        tag: "",
        priority: "normal",
        status: "todo",
        project: studio,
        due: null,
        ...fields,
      },
    });
    return id;
  }
  const mainTask = await task("Обновить первый экран", {
    tag: "Дизайн",
    priority: "high",
    status: "review",
    due: day(-2),
    description: "Обновить заголовок и подобрать иллюстрацию для главной страницы.",
  });
  await task("Проверить мобильную версию", {
    tag: "Дизайн",
    status: "review",
    priority: "high",
    due: today,
  });
  await task("Подобрать иллюстрации", { tag: "Дизайн", priority: "low", due: day(3) });
  await task("Проверить форму заявки", { tag: "Разработка", priority: "high", due: today });
  await task("Собрать палитру", { tag: "Дизайн", status: "done", due: today });
  await task("Обновить оглавление", {
    project: library,
    tag: "Текст",
    status: "progress",
    due: day(-1),
  });
  await task("Сохранить заметки о шрифтах", { project: library, tag: "Заметки", due: day(4) });
  return { studio, library, mainTask, addTask: task };
}
