import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { app, createTask, login, signup } from "./helpers";

type TestAccount = Awaited<ReturnType<typeof signup>>;
let account: TestAccount;

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: app });
  try {
    account = await signup(page);
  } finally {
    await page.close();
  }
});

test.beforeEach(async ({ page }) => {
  await login(page, account);
});

function section(page: Page, name: string) {
  return page
    .getByRole("navigation", { name: "Основная навигация" })
    .getByRole("link", { name, exact: true });
}

test("Задача без проекта в обзоре, редактирование описания и поиск по нему", async ({ page }) => {
  const title = "Выбрать билеты 🚆";
  const description = "Проверить наличие мест в тихом вагоне.";
  await createTask(page, title);
  const edit = page.getByRole("button", { name: "Редактировать описание" });
  await edit.click();
  const text = page.getByRole("textbox", { name: "Описание", exact: true });
  await text.fill(description);
  await text.press("Control+Enter");
  await expect(edit).toHaveText(description);
  const today = (await (await page.request.get("/api/workspace/board?zone=Europe%2FMoscow")).json())
    .today;
  await page.getByRole("button", { name: "Изменить срок" }).click();
  await page.getByLabel("Срок задачи").fill(today);
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("button", { name: "Изменить срок" })).toContainText("Сегодня");
  await section(page, "Обзор").click();
  const row = page.locator(".c-today-item").filter({ hasText: title });
  await expect(row.getByRole("link", { name: title })).toBeVisible();
  await expect(row.locator(".c-today-sub")).toHaveText("К выполнению");
  await page.locator(".c-projects h2").getByRole("link", { name: "Проекты" }).click();
  await expect(page).toHaveURL(app + "/app/projects");
  await section(page, "Задачи").click();
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("тихом вагоне");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  const complete = page.getByRole("button", { name: "Завершить: " + title, exact: true });
  await complete.click();
  await page.getByRole("combobox", { name: "Статус" }).selectOption("done");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.getByRole("button", { name: "Вернуть в работу: " + title }).click();
  await expect(page.getByText("Задачи не найдены")).toBeVisible();
});

test("Потерянный ответ сохраняет черновик, повторная отправка создаёт ровно одну задачу", async ({
  page,
}) => {
  const title = "Проверить подтверждение записи";
  await page.getByRole("button", { name: "Создать задачу", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByLabel("Название задачи");
  await input.fill("   ");
  await input.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Введите название задачи.");
  await input.fill(title);
  let posts = 0;
  const release = Promise.withResolvers<void>();
  await page.route("**/api/workspace/board", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts++;
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    await release.promise;
    await route.abort("connectionreset");
  });
  const submit = dialog.getByRole("button", { name: "Создать задачу" });
  try {
    await input.press("Enter");
    await expect(input).toBeDisabled();
    await page.keyboard.press("Enter");
    await expect.poll(() => posts).toBe(1);
  } finally {
    release.resolve();
  }
  await expect(dialog.getByRole("alert")).toContainText("Нет связи");
  await expect(input).toHaveValue(title);
  expect(posts).toBe(1);
  await page.unroute("**/api/workspace/board");
  await submit.click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await section(page, "Задачи").click();
  await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(1);
});

test("Название и свойства задачи помещаются на телефоне в списке и сетке", async ({ page }) => {
  const title = "Небольшой маршрут по городу " + "длинноеназвание".repeat(7);
  const label = "Эскизы".repeat(10);
  const project = randomUUID();
  const result = await page.request.post("/api/workspace/board", {
    headers: { Origin: app },
    data: { op: "createProject", id: project, fields: { name: label, due: null, description: "" } },
  });
  expect(result.ok()).toBe(true);
  await page.goto("/app/projects/" + project);
  await createTask(page, title);
  await page.getByRole("button", { name: "Изменить срок" }).click();
  await page.getByRole("button", { name: "Без срока", exact: true }).click();
  await expect(page.getByRole("button", { name: "Изменить срок" })).toHaveText("Без срока");
  await section(page, "Задачи").click();
  const search = page.getByRole("searchbox", { name: "Поиск задач" });
  await search.fill("Небольшой маршрут");
  for (const width of [320, 360, 390, 650, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    if (width === 320) {
      const filters = page.getByRole("button", { name: "Фильтры", exact: true });
      await filters.click();
      await page.getByRole("combobox", { name: "Проект", exact: true }).selectOption(project);
      await page.getByRole("button", { name: /Фильтры/ }).click();
      await expect(page.getByRole("combobox", { name: "Проект", exact: true })).toBeHidden();
    }
    for (const mode of ["Список", "Сетка"]) {
      const toggle = page.getByRole("button", { name: mode, exact: true });
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(search).toHaveValue("Небольшой маршрут");
      const item = mode === "Список" ? page.locator("tbody tr") : page.locator(".c-task-tile");
      await expect(item).toHaveCount(1);
      const link = item.getByRole("link", { name: title, exact: true });
      await expect(link).toBeVisible();
      await expect(item.getByRole("link", { name: label })).toBeVisible();
      await expect(item).toContainText("Средний");
      await expect(item).toContainText("Без срока");
      for (const node of [item, link, item.getByRole("link", { name: label })]) {
        const rect = (await node.boundingBox())!;
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      expect(await item.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
    }
  }
  await page.reload();
  await expect(page.getByRole("button", { name: "Сетка", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("link", { name: title }).click();
  const actions = page.getByRole("button", { name: "Действия" });
  await actions.press("Enter");
  await expect(page.getByRole("button", { name: "Отметить готовой" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(actions).toBeFocused();
});

test("Повторный вход в другой вкладке позволяет сохранить прежний черновик", async ({ page }) => {
  const title = "Черновик после выхода";
  await page.getByRole("button", { name: "Создать задачу", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название задачи").fill(title);
  const submit = dialog.getByRole("button", { name: "Создать задачу" });
  const other = await page.context().newPage();
  await other.goto("/app");
  await other.getByRole("button", { name: "Меню профиля" }).click();
  await other.getByRole("button", { name: "Выйти", exact: true }).click();
  await expect(other.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await submit.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel("Название задачи")).toHaveValue(title);
  await signup(other);
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("Аккаунт в браузере изменился");
  await other.goto("/app/tasks");
  await expect(other.getByRole("link", { name: title })).toHaveCount(0);
  await login(other, account);
  await other.close();
  await submit.click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
});

test("Прежние ссылки на личные списки открывают Задачи, в меню профиля доступен выход", async ({
  page,
}) => {
  for (const query of ["view=inbox", "view=done", "view=search&q=заметка", "priority=high"]) {
    await page.goto("/app?" + query);
    await expect(page).toHaveURL(app + "/app/tasks");
    await expect(page.getByRole("heading", { name: "Задачи", exact: true })).toBeVisible();
    await expect(page.getByText("Перенести старый список")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Меню профиля" }).click();
  await expect(page.getByRole("link", { name: "Личные списки и импорт" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Выйти", exact: true })).toBeVisible();
});
