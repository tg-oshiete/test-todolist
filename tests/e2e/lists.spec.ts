import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signup, app } from "./helpers";
import type { TaskPage, TaskFields } from "../../src/lib/model";
test("База фильтрует весь набор до пагинации и правильно учитывает даты, приоритеты и пустые сроки", async ({
  page,
}) => {
  await signup(page);
  async function get(query: string) {
    const result = await page.request.get("/api/workspace?zone=Europe%2FMoscow&" + query);
    expect(result.status()).toBe(200);
    return (await result.json()) as TaskPage;
  }
  const today = (await get("view=today")).today;
  const shift = (n: number) => {
    const d = new Date(today + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  async function change(body: unknown) {
    const result = await page.request.post("/api/workspace", {
      headers: { Origin: app },
      data: body,
    });
    expect(result.status()).toBe(200);
  }
  async function task(title: string, patch: Partial<TaskFields> = {}) {
    await change({
      op: "createTask",
      id: randomUUID(),
      title,
      description: "",
      project_id: null,
      priority: "normal",
      due_date: null,
      ...patch,
    });
  }
  const project = randomUUID();
  await change({ op: "createProject", id: project, name: "Студия" });
  await task("Вчера", { due_date: shift(-1) });
  await task("Сегодня сначала", { due_date: today, priority: "high", project_id: project });
  await task("Сегодня затем", { due_date: today, priority: "low" });
  await task("Завтра", { due_date: shift(1) });
  for (let i = 0; i < 24; i++) await task("Без срока " + i, { priority: "high" });
  await task("<b>🌿 план</b>", {
    description: "100%_готово*",
    project_id: project,
    priority: "high",
  });
  const first = await get("view=all");
  expect(first.tasks).toHaveLength(25);
  expect(first.hasMore).toBe(true);
  expect(first.tasks.slice(0, 4).map((t) => t.title)).toEqual([
    "Вчера",
    "Сегодня сначала",
    "Сегодня затем",
    "Завтра",
  ]);
  expect(first.tasks.some((t) => t.title.includes("<b>"))).toBe(false);
  expect((await get("view=all&offset=25")).tasks.map((t) => t.title)).toContain("<b>🌿 план</b>");
  const filtered = await get(
    "view=search&project=" + project + "&priority=high&q=" + encodeURIComponent("100%_ГОТОВО*"),
  );
  expect(filtered.tasks.map((t) => t.title)).toEqual(["<b>🌿 план</b>"]);
  expect((await get("view=today")).tasks.map((t) => t.title)).toEqual([
    "Вчера",
    "Сегодня сначала",
    "Сегодня затем",
  ]);
  expect((await get("view=upcoming")).tasks.map((t) => t.title)).toEqual(["Завтра"]);
  expect((await get("view=inbox")).tasks.every((t) => !t.project_id)).toBe(true);
  await page.goto("/app/tasks");
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("100%_готово*");
  const title = page.getByText("<b>🌿 план</b>", { exact: true });
  await expect(title).toBeVisible();
  expect(await title.locator("*").count()).toBe(0);
  const f = filtered.tasks[0];
  await change({ op: "completeTask", id: f.id, version: f.updated_at, completed: true });
  expect(
    (await get("view=search&q=" + encodeURIComponent("100%_готово*"))).tasks[0].completed_at,
  ).toBeTruthy();
  expect((await get("view=done")).tasks.map((t) => t.id)).toEqual([f.id]);
});
