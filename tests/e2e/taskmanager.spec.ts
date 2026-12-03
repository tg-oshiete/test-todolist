import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { ManagerData, Mutation } from "../../src/lib/taskmanager/model";
import { app, signup } from "./helpers";
import { seedPersonalBoard } from "./taskmanager-fixture";

async function openSection(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Основная навигация" })
    .getByRole("link", { name, exact: true })
    .click();
}
test("Личные задачи, счётчики, поиск и сочетания фильтров", async ({ page }) => {
  await signup(page);
  const { studio } = await seedPersonalBoard(page);
  await page.goto("/app");
  await expect(page.locator("main")).not.toContainText("активных задач");
  await expect(page.locator(".c-page-heading")).not.toContainText(/\d{4}/);
  await expect(
    page.locator(".c-projects h2").getByRole("link", { name: "Проекты" }),
  ).toHaveAttribute("href", "/app/projects");
  await expect(page.getByRole("link", { name: "Все проекты", exact: true })).toHaveCount(0);
  await expect(page.locator("svg.lucide-arrow-up-right")).toHaveCount(0);
  await expect(
    page.getByRole("list", { name: "Просроченные задачи" }).getByRole("listitem"),
  ).toHaveCount(2);
  await expect(page.locator(".c-today-item")).toHaveCount(2);
  await expect(page.locator(".c-project-item")).toHaveCount(2);
  await expect(page.getByRole("navigation")).not.toContainText("Личное пространство");
  await expect(page.getByRole("button", { name: /Вся команда|Мои задачи/ })).toHaveCount(0);
  await openSection(page, "Задачи");
  await expect(page.locator("tbody tr")).toHaveCount(7);
  await expect(page.locator(".c-list-footer")).toContainText("1 завершено");
  await expect(page.getByRole("columnheader", { name: "Исполнитель" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/(?:WEB|TM)-\d+/);
  await page.getByRole("combobox", { name: "Проект", exact: true }).selectOption(studio);
  await page.getByRole("combobox", { name: "Статус" }).selectOption("review");
  await page.getByRole("combobox", { name: "Приоритет" }).selectOption("high");
  await page.getByRole("combobox", { name: "Сортировка" }).selectOption("due");
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("дизайн");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody tr").first()).toContainText("Обновить первый экран");
  await page.getByRole("button", { name: "Включить тёмную тему" }).click();
  await expect(page.getByRole("searchbox", { name: "Поиск задач" })).toHaveValue("дизайн");
  await expect(page.getByRole("combobox", { name: "Сортировка" })).toHaveValue("due");
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("");
  await page.getByRole("combobox", { name: "Статус" }).selectOption("todo");
  await page.getByRole("combobox", { name: "Приоритет" }).selectOption("");
  await page.getByRole("combobox", { name: "Сортировка" }).selectOption("priority");
  await expect(page.locator("tbody tr").first()).toContainText("Проверить форму заявки");
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("нет такой задачи");
  await expect(page.getByText("Задачи не найдены")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("Обзор приходит в HTML с тремя новейшими записями и компактным блоком проектов", async ({
  page,
  browser,
}) => {
  await signup(page);
  async function board() {
    return (await (
      await page.request.get("/api/workspace/board?zone=Europe%2FMoscow")
    ).json()) as ManagerData;
  }
  async function save(change: Mutation) {
    const response = await page.request.post("/api/workspace/board", {
      headers: { Origin: app },
      data: change,
    });
    expect(response.status()).toBe(200);
  }
  const { today } = await board();
  const names = ["Эскизы", "Альбом", "Каталог", "Блокнот"];
  for (const name of names) {
    const project = randomUUID();
    await save({ op: "createProject", id: project, fields: { name, description: "", due: null } });
    await save({
      op: "createTask",
      id: randomUUID(),
      fields: {
        title: "Задача · " + name,
        description: "",
        priority: "normal",
        due: today,
        project,
        status: "todo",
        tag: "",
      },
    });
  }
  const oldest = (await board()).projects.find((project) => project.name === names[0])!;
  await save({
    op: "editProject",
    id: oldest.id,
    version: oldest.version,
    fields: {
      name: "Изменённый проект",
      description: "",
      due: null,
    },
  });
  const firstTask = (await board()).tasks.find((task) => task.project === oldest.id)!;
  await save({ op: "status", id: firstTask.id, version: firstTask.version, status: "progress" });

  const context = await browser.newContext({
    baseURL: app,
    javaScriptEnabled: false,
    timezoneId: "Europe/Moscow",
    storageState: await page.context().storageState(),
  });
  try {
    const tab = await context.newPage();
    await tab.goto("/");
    await expect(tab).toHaveURL(app + "/app");
    const tasks = tab.locator(".c-today"),
      projects = tab.locator(".c-projects");
    await expect(tasks.locator("h3")).toHaveText([
      "Задача · Блокнот",
      "Задача · Каталог",
      "Задача · Альбом",
    ]);
    await expect(projects.locator("h3")).toHaveText(["Блокнот", "Каталог", "Альбом"]);
    await expect(tasks.locator(".c-count")).toHaveText("4");
    await expect(projects.locator(".c-count")).toHaveText("4");
    const taskArea = tasks.locator(".c-overview-items");
    const rows = taskArea.locator("article");
    for (const width of [1440, 1024, 901, 900, 768, 360]) {
      await tab.setViewportSize({ width, height: 900 });
      const a = (await tasks.boundingBox())!,
        b = (await projects.boundingBox())!;
      if (width > 900) {
        expect(b.width / a.width).toBeCloseTo(2 / 3, 2);
        expect(a.y).toBe(b.y);
        expect(Math.abs(a.height - b.height)).toBeLessThan(1);
        const area = (await taskArea.boundingBox())!;
        const heights = await rows.evaluateAll((items) =>
          items.map((item) => item.getBoundingClientRect().height),
        );
        for (const height of heights) expect(Math.abs(height - area.height / 3)).toBeLessThan(1);
      } else {
        expect(Math.abs(a.width - b.width)).toBeLessThan(1);
        expect(b.y).toBeGreaterThan(a.y);
      }
      const overdue = (await tab.locator(".c-attention").boundingBox())!;
      expect(overdue.y).toBeGreaterThanOrEqual(Math.max(a.y + a.height, b.y + b.height));
    }
    const fullHeight = (await tasks.boundingBox())!.height;
    const projectHeight = (await projects.boundingBox())!.height;
    const [remaining, ...others] = (await board()).tasks;
    for (const task of others) {
      await save({ op: "status", id: task.id, version: task.version, status: "done" });
    }
    await tab.reload();
    await expect(rows).toHaveCount(1);
    expect((await tasks.boundingBox())!.height).toBeLessThan(fullHeight);
    expect((await tasks.boundingBox())!.height).toBeLessThan(projectHeight);
    expect((await projects.boundingBox())!.height).toBe(projectHeight);
    await tab.setViewportSize({ width: 1440, height: 900 });
    expect((await tasks.boundingBox())!.height).toBe((await projects.boundingBox())!.height);
    expect(
      Math.abs(
        (await rows.first().boundingBox())!.height - (await taskArea.boundingBox())!.height / 3,
      ),
    ).toBeLessThan(1);
    await save({ op: "status", id: remaining.id, version: remaining.version, status: "done" });
    await tab.setViewportSize({ width: 360, height: 900 });
    await tab.reload();
    await expect(tasks.getByText("На сегодня задач нет")).toBeVisible();
    expect((await tasks.boundingBox())!.height).toBeLessThan(
      (await projects.boundingBox())!.height,
    );
    await tasks.getByRole("link", { name: "Все задачи" }).click();
    await expect(tab.locator("tbody tr")).toHaveCount(4);
  } finally {
    await context.close();
  }
});

test("Новая задача из колонки, изменения свойств, чек-лист и заметки сохраняются", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signup(page);
  const { studio } = await seedPersonalBoard(page);
  await page.goto("/app/projects/" + studio);
  await expect(page.getByRole("progressbar", { name: "Прогресс проекта" })).toHaveAttribute(
    "aria-valuenow",
    "20",
  );
  await page.getByRole("button", { name: "Создать задачу: На проверке" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: "Проект", exact: true })).toHaveValue(studio);
  await expect(dialog.getByLabel("Статус")).toHaveValue("review");
  await dialog.getByRole("button", { name: "Создать задачу" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Введите название");
  await dialog.getByLabel("Название задачи").fill("Приёмка новой карточки");
  await expect(dialog.getByRole("button", { name: /тему/ })).toHaveCount(0);
  await expect(dialog.getByLabel("Исполнитель")).toHaveCount(0);
  await expect(dialog.getByLabel("Критерии готовности")).toHaveCount(0);
  await expect(dialog.getByLabel("Название задачи")).toHaveValue("Приёмка новой карточки");
  await dialog.getByRole("button", { name: "Создать задачу" }).click();
  await expect(page.getByRole("heading", { name: "Приёмка новой карточки" })).toBeVisible();
  const status = page.getByRole("button", { name: "Изменить статус", exact: true });
  const priority = page.getByRole("button", { name: "Изменить приоритет" });
  const due = page.getByRole("button", { name: "Изменить срок" });
  await status.click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "В работе", exact: true }).click();
  await expect(status).toHaveText("В работе");
  await priority.click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Высокий", exact: true }).click();
  await expect(priority).toHaveText("Высокий");
  await due.click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("Срок задачи").fill("2026-12-11");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(due).toContainText("11 дек 2026");
  await due.click();
  await page.getByLabel("Срок задачи").fill("2026-12-12");
  await page.keyboard.press("Escape");
  await expect(due).toBeFocused();
  await expect(due).toContainText("11 дек 2026");
  await due.click();
  await page.getByRole("button", { name: "Без срока", exact: true }).click();
  await expect(due).toContainText("Без срока");
  await page.reload();
  await expect(status).toHaveText("В работе");
  await expect(priority).toHaveText("Высокий");
  await expect(due).toHaveText("Без срока");
  await page.getByRole("button", { name: "Действия" }).click();
  await page.getByRole("button", { name: "Изменить задачу" }).click();
  await expect(dialog.getByLabel("Статус")).toHaveValue("progress");
  await expect(dialog.getByLabel("Приоритет")).toHaveValue("high");
  await dialog.getByLabel("Название задачи").fill("Проверить сборку");
  await dialog.getByLabel("Срок", { exact: true }).fill("2026-12-11");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("heading", { name: "Проверить сборку" })).toBeVisible();
  await expect(page.locator(".c-detail-properties")).not.toContainText("Исполнитель");
  await page.getByRole("button", { name: "Добавить пункт" }).click();
  await page.getByRole("textbox", { name: "Название пункта" }).fill("Пройти форму целиком");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await page.getByRole("checkbox", { name: "Пройти форму целиком", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Пройти форму целиком", exact: true }),
  ).toBeChecked();
  await expect(page.getByRole("progressbar", { name: "Чек-лист" })).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await page.getByRole("button", { name: "Добавить заметку" }).click();
  await page.getByLabel("Новая заметка", { exact: true }).fill("Протокол приёмки сохранён.");
  await page
    .locator(".c-discussion")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(page.locator(".c-comment")).toHaveText(/Протокол приёмки сохранён/);
  const notes = page.locator(".c-discussion");
  const section = page.locator(".c-description");
  await expect(notes.getByRole("button", { name: "Прикрепить файл" })).toHaveCount(0);
  await notes.getByRole("button", { name: "Редактировать заметку" }).click();
  await notes.getByRole("textbox", { name: "Текст заметки" }).fill("Черновик отменён");
  await notes.getByRole("button", { name: "Отмена" }).click();
  await expect(notes.locator(".c-comment")).toContainText("Протокол приёмки сохранён.");
  await section.getByRole("button", { name: "Редактировать описание" }).click();
  await section.getByRole("textbox", { name: "Описание" }).fill("Описание после приёмки.");
  await section.getByRole("button", { name: "Сохранить" }).click();
  await expect(section.getByRole("button", { name: "Редактировать описание" })).toHaveText(
    "Описание после приёмки.",
  );
  await notes.getByRole("button", { name: "Редактировать заметку" }).click();
  await notes.getByRole("textbox", { name: "Текст заметки" }).fill("Приёмка завершена.");
  await notes.getByRole("button", { name: "Сохранить" }).click();
  await expect(notes.locator(".c-comment")).toHaveCount(1);
  await expect(notes.getByRole("button", { name: "Редактировать заметку" })).toHaveText(
    "Приёмка завершена.",
  );
  await notes.getByRole("button", { name: "Добавить заметку" }).click();
  await expect(notes.getByRole("textbox", { name: "Новая заметка" })).toBeFocused();
  await expect(notes.getByRole("textbox", { name: "Новая заметка" })).toHaveValue("");
  await notes.getByRole("button", { name: "Отмена" }).click();
  await expect(notes.locator(".c-count")).toHaveText("1");
  const url = page.url();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Пройти форму целиком", exact: true }),
  ).toBeChecked();
  await expect(page.locator(".c-comment")).toContainText("Приёмка завершена.");
  await expect(section.getByRole("button", { name: "Редактировать описание" })).toHaveText(
    "Описание после приёмки.",
  );
  await page.getByRole("button", { name: "Изменить статус", exact: true }).click();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
    "Готово",
  );
  await page.getByRole("link", { name: "К проекту" }).click();
  await expect(page).toHaveURL(app + "/app/projects/" + studio);
  await expect(page.getByRole("progressbar", { name: "Прогресс проекта" })).toHaveAttribute(
    "aria-valuenow",
    "33",
  );
  await expect(page.getByRole("region", { name: "Готово", exact: true })).toContainText(
    "Проверить сборку",
  );
  await page.getByRole("button", { name: "Фильтры" }).click();
  await expect(page.getByRole("combobox", { name: "Исполнитель" })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Приоритет", exact: true }).selectOption("high");
  await page.getByRole("searchbox", { name: "Поиск на доске" }).fill("сборку");
  await expect(page.locator(".c-board-card")).toHaveCount(1);
  await page.getByRole("link", { name: "Проверить сборку" }).click();
  await expect(page).toHaveURL(url);
  await page.getByRole("button", { name: "Изменить статус", exact: true }).click();
  await page.getByRole("button", { name: "В работе", exact: true }).click();
  await expect(page.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
    "В работе",
  );
  expect(errors).toEqual([]);
});
test("Разные проекты и задачи, глобальный поиск, пустая доска и неизвестные адреса", async ({
  page,
}) => {
  await signup(page);
  const { library, studio } = await seedPersonalBoard(page);
  await page.goto("/app/projects");
  await page.getByRole("link", { name: "База знаний" }).click();
  await page.getByRole("link", { name: "Обновить оглавление" }).click();
  await expect(page.getByRole("heading", { name: "Обновить оглавление" })).toBeVisible();
  await expect(page.locator(".c-description")).not.toContainText(
    "Подготовить финальную версию первого экрана",
  );
  await page.getByRole("link", { name: "К проекту" }).click();
  await expect(page).toHaveURL(app + "/app/projects/" + library);
  await page.getByRole("link", { name: "Глобальный поиск" }).click();
  await expect(page.getByRole("searchbox", { name: "Поиск задач" })).toBeFocused();
  await page.getByRole("searchbox", { name: "Поиск задач" }).fill("иллюстрации");
  await page.getByRole("link", { name: "Подобрать иллюстрации" }).click();
  await page.getByRole("link", { name: "К проекту" }).click();
  await expect(page).toHaveURL(app + "/app/projects/" + studio);
  await openSection(page, "Проекты");
  await page.getByRole("button", { name: "Создать проект" }).click();
  await page.getByRole("dialog").getByLabel("Название проекта").fill("Пустой проект");
  await page.getByRole("dialog").getByRole("button", { name: "Создать проект" }).click();
  await expect(page.getByRole("heading", { name: "Пустой проект" })).toBeVisible();
  await expect(page.locator(".c-column-cards .c-empty-result")).toHaveCount(4);
  for (const [path, title] of [
    ["projects/missing", "Проект не найден"],
    ["tasks/missing", "Задача не найдена"],
  ]) {
    await page.goto("/app/" + path);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }
});
test("Сетка и список проектов сохраняют выбранный вид и действия карточек", async ({ page }) => {
  await signup(page);
  await seedPersonalBoard(page);
  await page.goto("/app/projects");
  const cards = page.locator(".c-project-directory > .c-panel");
  const grid = page.getByRole("button", { name: "Сетка", exact: true });
  const list = page.getByRole("button", { name: "Список", exact: true });
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  const firstTile = (await cards.nth(0).boundingBox())!;
  const secondTile = (await cards.nth(1).boundingBox())!;
  expect(firstTile.y).toBe(secondTile.y);
  expect(secondTile.x).toBeGreaterThan(firstTile.x + firstTile.width);
  expect(firstTile.width).toBeLessThan(360);
  await list.click();
  const firstRow = (await cards.nth(0).boundingBox())!;
  const secondRow = (await cards.nth(1).boundingBox())!;
  expect(firstRow.x).toBe(secondRow.x);
  expect(secondRow.y).toBeGreaterThan(firstRow.y + firstRow.height);
  await page.reload();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Настройки проекта Сайт студии" }).click();
  await page.getByRole("button", { name: "Изменить проект" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Название проекта").fill("Портфолио");
  await editor.getByRole("button", { name: "Сохранить" }).click();
  await page.getByRole("link", { name: "Портфолио" }).click();
  await expect(page.getByRole("heading", { name: "Портфолио" })).toBeVisible();
  await openSection(page, "Проекты");
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 360, height: 800 });
  for (const control of [list, grid]) {
    await control.click();
    await expect(control).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: "Портфолио" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  }
  await page.reload();
  await expect(grid).toHaveAttribute("aria-pressed", "true");
});

test("Перенос между стадиями мышью, клавиатурой и через статус на карточке", async ({ page }) => {
  await signup(page);
  const { studio } = await seedPersonalBoard(page);
  await page.goto("/app/projects/" + studio);
  const title = "Обновить первый экран";
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  const link = page.getByRole("link", { name: title });
  const handle = page.getByRole("button", { name: "Перетащить задачу «" + title + "»" });
  const card = page.getByRole("article").filter({ has: link });
  const progress = page.getByRole("progressbar", { name: "Прогресс проекта" });
  await page.getByRole("searchbox", { name: "Поиск на доске" }).fill(title);
  await expect(column("В работе")).toContainText("Совпадений нет");
  await link.dragTo(column("В работе").locator("h2"), { steps: 12 });
  await expect(column("В работе").getByRole("link", { name: title })).toBeVisible();
  await expect(column("На проверке").getByRole("link", { name: title })).toHaveCount(0);
  const menu = card.getByRole("button", { name: /Изменить статус задачи/ });
  await menu.click();
  await card.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(column("Готово").getByRole("link", { name: title })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "40");
  await expect(menu).toBeFocused();
  await page.reload();
  await expect(column("Готово").getByRole("link", { name: title })).toBeVisible();
  await handle.press("Space", { delay: 50 });
  await expect(page.getByRole("status").filter({ hasText: "Колонка «Готово»." })).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(column("На проверке")).toHaveClass(/is-drop-target/);
  await page.keyboard.press("Escape");
  await expect(handle).not.toHaveAttribute("aria-pressed", "true");
  await expect(column("Готово").getByRole("link", { name: title })).toBeVisible();
  await handle.press("Space", { delay: 50 });
  await expect(page.getByRole("status").filter({ hasText: "Колонка «Готово»." })).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(column("На проверке")).toHaveClass(/is-drop-target/);
  await page.keyboard.press("Space");
  await expect(column("На проверке").getByRole("link", { name: title })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "20");
  await expect(handle).toBeFocused();
  await page.route(
    "**/api/workspace/board",
    (route) => route.fulfill({ status: 503, json: { error: "Не удалось сохранить статус." } }),
    { times: 1 },
  );
  await menu.click();
  await card.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Не удалось сохранить статус.",
  );
  await expect(column("На проверке").getByRole("link", { name: title })).toBeVisible();
  await menu.click();
  await card.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(column("Готово").getByRole("link", { name: title })).toBeVisible();
  await link.click();
  await expect(page.getByRole("heading", { name: title, exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
    "Готово",
  );
  await expect(page.getByRole("button", { name: "Изменить приоритет" })).toHaveText("Высокий");
  await expect(page.getByRole("button", { name: "Редактировать описание" })).toHaveText(
    "Обновить заголовок и подобрать иллюстрацию для главной страницы.",
  );
});

test("Редактирование одного свойства учитывает одновременные изменения задачи", async ({
  page,
}) => {
  await signup(page);
  const { mainTask } = await seedPersonalBoard(page);
  const snapshot = async () => {
    const response = await page.request.get("/api/workspace/board");
    const data = (await response.json()) as ManagerData;
    return data.tasks.find((task) => task.id === mainTask)!;
  };
  await page.goto("/app/tasks/" + mainTask);
  const original = await snapshot();
  const priority = page.getByRole("button", { name: "Изменить приоритет" });
  await priority.click();
  const otherEdit = await page.request.post("/api/workspace/board", {
    headers: { Origin: app },
    data: { op: "due", id: mainTask, version: original.version, due: "2030-04-02" },
  });
  expect(otherEdit.ok()).toBe(true);
  await page.getByRole("button", { name: "Низкий", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Запись изменилась");
  await expect(page.getByRole("button", { name: "Изменить срок" })).toContainText("2 апр 2030");
  await expect(priority).toHaveText("Высокий");
  await priority.click();
  await page.getByRole("button", { name: "Низкий", exact: true }).click();
  await expect(priority).toHaveText("Низкий");
  const saved = await snapshot();
  expect(saved).toEqual({
    ...original,
    due: "2030-04-02",
    priority: "low",
    version: saved.version,
  });
});

test("Заметка выдерживает потерю ответа, а редактор показывает текст из другой вкладки", async ({
  page,
}) => {
  await signup(page);
  const { mainTask } = await seedPersonalBoard(page);
  await page.goto("/app/tasks/" + mainTask);
  const notes = page.locator(".c-discussion");
  await notes.getByRole("button", { name: "Добавить заметку" }).click();
  const draft = notes.getByRole("textbox", { name: "Новая заметка" });
  await draft.fill("Первая версия");
  await page.route("**/api/workspace/board", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    if (route.request().postDataJSON().op !== "comment") return route.continue();
    expect((await route.fetch()).ok()).toBe(true);
    await route.abort("connectionreset");
  });
  const submit = notes.getByRole("button", { name: "Сохранить", exact: true });
  await submit.click();
  await expect(notes.getByRole("alert")).toContainText("Нет связи");
  await expect(draft).toHaveValue("Первая версия");
  await page.unroute("**/api/workspace/board");
  await draft.fill("Уточнённая версия");
  await submit.click();
  const saved = notes.getByRole("button", { name: "Редактировать заметку" });
  await expect(saved).toHaveText("Уточнённая версия");
  await expect(notes.locator(".c-count")).toHaveText("1");
  const board = (await (await page.request.get("/api/workspace/board")).json()) as ManagerData;
  const task = board.tasks.find((t) => t.id === mainTask)!;
  await saved.click();
  await notes.getByRole("textbox", { name: "Текст заметки" }).fill("Мои правки");
  const response = await page.request.post("/api/workspace/board", {
    headers: { Origin: app },
    data: {
      op: "editComment",
      id: mainTask,
      version: task.version,
      commentId: task.comments[0].id,
      text: "Из другой вкладки",
    },
  });
  expect(response.ok()).toBe(true);
  await submit.click();
  await expect(notes.locator("blockquote")).toContainText("Из другой вкладки");
  await expect(notes.getByRole("textbox", { name: "Текст заметки" })).toHaveValue("Мои правки");
  await notes.getByRole("button", { name: "Сохранить мой текст" }).click();
  await expect(saved).toHaveText("Мои правки");
  await page.reload();
  await expect(saved).toHaveText("Мои правки");
  const current = (await (await page.request.get("/api/workspace/board")).json()) as ManagerData;
  expect(current.tasks.find((t) => t.id === mainTask)!.comments).toEqual([
    { ...task.comments[0], text: "Мои правки" },
  ]);
});

test("Переименование пункта сохраняет отметку и порядок и учитывает правки из другой вкладки", async ({
  page,
}) => {
  await signup(page);
  const { mainTask } = await seedPersonalBoard(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/app/tasks/" + mainTask);
  const checks = page.locator(".c-checklist");
  const field = checks.getByRole("textbox", { name: "Название пункта", exact: true });
  for (const label of ["Сверить текст", "Посмотреть вёрстку"]) {
    await checks.getByRole("button", { name: "Добавить пункт" }).click();
    await field.fill(label);
    await checks.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(checks.getByRole("checkbox", { name: label, exact: true })).toBeVisible();
  }
  await checks.getByText("Сверить текст", { exact: true }).click();
  const edit = (name: string) =>
    checks.getByRole("button", { name: `Редактировать пункт «${name}»`, exact: true });
  await edit("Сверить текст").click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Сверить текст");
  await field.fill("Черновик");
  await field.press("Escape");
  await expect(edit("Сверить текст")).toBeFocused();
  await edit("Сверить текст").click();
  await field.fill("   ");
  await field.press("Enter");
  await expect(checks.getByRole("alert")).toHaveText("Введите название пункта.");
  await page.route("**/api/workspace/board", async (route) => {
    if (route.request().method() !== "POST" || route.request().postDataJSON().op !== "editCheck")
      return route.continue();
    expect((await route.fetch()).ok()).toBe(true);
    await route.abort("connectionreset");
  });
  await field.fill("Сверить заголовки");
  await field.press("Enter");
  await expect(checks.getByRole("alert")).toContainText("Нет связи");
  await expect(field).toHaveValue("Сверить заголовки");
  await page.unroute("**/api/workspace/board");
  await checks.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(checks.getByRole("checkbox", { name: "Сверить заголовки" })).toBeChecked();
  const snapshot = async () => {
    const data: ManagerData = await (await page.request.get("/api/workspace/board")).json();
    return data.tasks.find((task) => task.id === mainTask)!;
  };
  const task = await snapshot();
  await edit("Посмотреть вёрстку").click();
  await field.fill("Проверить отступы");
  const other = await page.request.post("/api/workspace/board", {
    headers: { Origin: app },
    data: {
      op: "editCheck",
      id: mainTask,
      version: task.version,
      itemId: task.checklist[1].id,
      label: "Проверить сетку",
    },
  });
  expect(other.ok()).toBe(true);
  await field.press("Enter");
  await expect(checks.locator("blockquote")).toContainText("Проверить сетку");
  await expect(field).toHaveValue("Проверить отступы");
  await checks.getByRole("button", { name: "Сохранить мой текст" }).click();
  await expect(edit("Проверить отступы")).toBeVisible();
  await page.reload();
  await expect(checks.getByRole("checkbox", { name: "Сверить заголовки" })).toBeChecked();
  await expect(checks.getByRole("checkbox", { name: "Проверить отступы" })).not.toBeChecked();
  expect((await snapshot()).checklist).toEqual([
    { ...task.checklist[0], label: "Сверить заголовки", done: true },
    { ...task.checklist[1], label: "Проверить отступы", done: false },
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("На сенсорном экране задачу можно перенести за ручку в пустую колонку", async ({
  page,
  browser,
}) => {
  await signup(page);
  const { studio } = await seedPersonalBoard(page);
  const context = await browser.newContext({
    baseURL: app,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    storageState: await page.context().storageState(),
  });
  try {
    const mobile = await context.newPage();
    await mobile.goto("/app/projects/" + studio);
    const title = "Проверить форму заявки";
    await mobile.getByRole("searchbox", { name: "Поиск на доске" }).fill(title);
    await mobile
      .locator(".c-board")
      .evaluate((board) => board.scrollIntoView({ block: "start", behavior: "instant" }));
    const handle = mobile.getByRole("button", { name: "Перетащить задачу «" + title + "»" });
    const target = mobile.getByRole("region", { name: "В работе", exact: true });
    const from = (await handle.boundingBox())!,
      to = (await target.locator("h2").boundingBox())!;
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    const touch = await context.newCDPSession(mobile);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    for (let step = 1; step <= 12; step++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          {
            x: start.x + ((end.x - start.x) * step) / 12,
            y: start.y + ((end.y - start.y) * step) / 12,
          },
        ],
      });
    }
    await expect(target).toHaveClass(/is-drop-target/);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(target.getByRole("link", { name: title })).toBeVisible();
    await mobile.reload();
    await expect(
      target.getByRole("button", { name: /Изменить статус задачи «Проверить форму заявки»/ }),
    ).toHaveText("В работе");
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  } finally {
    await context.close();
  }
});

test("Личный кабинет, прежние задачи и постоянное хранение новых полей в Supabase", async ({
  page,
  browser,
}) => {
  const account = await signup(page);
  const older = await page.request.post("/api/workspace", {
    headers: { Origin: app },
    data: {
      op: "createTask",
      id: randomUUID(),
      title: "Существующая задача",
      description: "",
      priority: "normal",
      project_id: null,
      due_date: null,
    },
  });
  expect(older.ok()).toBe(true);
  await page.goto("/app/tasks");
  await page.getByRole("link", { name: "Существующая задача" }).click();
  await page.getByRole("button", { name: "Действия" }).click();
  await page.getByRole("button", { name: "Изменить задачу" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Статус").selectOption("review");
  await expect(dialog.getByLabel("Критерии готовности")).toHaveCount(0);
  await dialog.getByLabel("Описание", { exact: true }).fill("Проверено в браузере");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("button", { name: "Редактировать описание" })).toHaveText(
    "Проверено в браузере",
  );
  await expect(page.getByText("Критерии готовности", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Добавить пункт" }).click();
  await page.getByRole("textbox", { name: "Название пункта" }).fill("Проверить синхронизацию");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await page.getByRole("button", { name: "Добавить заметку" }).click();
  await page.getByLabel("Новая заметка", { exact: true }).fill("Сохранено в аккаунте.");
  await page
    .locator(".c-discussion")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(page.locator(".c-comment")).toContainText("Сохранено в аккаунте.");
  const url = page.url();
  const ctx = await browser.newContext({ baseURL: "http://127.0.0.1:3000" });
  try {
    const other = await ctx.newPage();
    await other.goto("/login");
    await other.getByLabel("Электронная почта").fill(account.email);
    await other.getByLabel("Пароль", { exact: true }).fill(account.password);
    await other.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(other.getByRole("heading", { name: "Обзор", exact: true })).toBeVisible();
    await other.goto(url);
    await expect(other.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
      "На проверке",
    );
    await expect(
      other.getByRole("checkbox", { name: "Проверить синхронизацию", exact: true }),
    ).toBeVisible();
    await expect(other.locator(".c-comment")).toContainText("Сохранено в аккаунте.");
    await expect(other.locator(".c-detail-properties")).not.toContainText("Исполнитель");
  } finally {
    await ctx.close();
  }
});

test("Уведомления показывают открытые задачи на сегодня и просроченные", async ({ page }) => {
  await signup(page);
  await page.setViewportSize({ width: 360, height: 800 });
  const bell = page.getByRole("button", { name: "Уведомления", exact: true });
  const panel = page.getByRole("region", { name: "Напоминания в приложении" });
  await bell.click();
  await expect(panel.getByText("Задач для напоминания пока нет.")).toBeVisible();
  await expect(bell.locator(".c-bell-dot")).toHaveCount(0);

  const { addTask } = await seedPersonalBoard(page);
  await addTask("Разобрать черновики", { due: null });
  await addTask("Отправить макеты", { due: "2020-01-01", status: "done" });
  await page.goto("/app");
  await bell.click();
  const today = panel.getByRole("region", { name: "Со сроком сегодня" });
  const overdue = panel.getByRole("region", { name: "Просроченные задачи" });
  await expect(bell.locator(".c-bell-dot")).toBeVisible();
  await expect(panel.getByText("Настроить уведомления")).toHaveCount(0);
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText("Уведомления 4");
  await expect(today.getByRole("link")).toHaveCount(2);
  await expect(today.getByRole("link", { name: /Проверить мобильную версию/ })).toBeVisible();
  await expect(overdue.getByRole("link")).toHaveText([
    /Обновить первый экран/,
    /Обновить оглавление/,
  ]);
  await today.getByRole("link", { name: /Проверить форму заявки/ }).click();
  await expect(page.getByRole("heading", { name: "Проверить форму заявки" })).toBeVisible();
  await page.getByRole("button", { name: "Изменить статус", exact: true }).click();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
    "Готово",
  );
  await bell.click();
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText("Уведомления 3");
  await expect(today.getByRole("link")).toHaveCount(1);
  await overdue.getByRole("link", { name: /Обновить оглавление/ }).click();
  await expect(page.getByRole("heading", { name: "Обновить оглавление" })).toBeVisible();
});

test("Просроченная задача без проекта начинается с названия на телефоне и на компьютере", async ({
  page,
}) => {
  await signup(page);
  const { addTask } = await seedPersonalBoard(page);
  const title = "Позвонить в типографию";
  await addTask(title, { due: "2020-01-01", project: null });
  await page.goto("/app");
  const list = page.getByRole("list", { name: "Просроченные задачи" });
  const orphan = list
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: title }) });
  const assigned = list
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "Обновить первый экран" }) });
  await expect(orphan.getByRole("link")).toHaveCount(1);
  await expect(orphan.locator(".c-tile-project")).toHaveCount(0);
  await expect(assigned.locator(".c-tile-project")).toHaveText("Сайт студии");
  await expect(orphan.locator(".c-tile-deadline")).toContainText("Просрочено");
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 850 });
    const titleOffsets = await list
      .getByRole("listitem")
      .evaluateAll((cards) =>
        cards.map(
          (card) =>
            card.querySelector(".c-task-name")!.getBoundingClientRect().top -
            card.getBoundingClientRect().top,
        ),
      );
    expect(new Set(titleOffsets).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  const cardText = await orphan.innerText();
  await page.goto("/app/tasks");
  await page.getByRole("button", { name: "Сетка", exact: true }).click();
  const grid = page.getByRole("list", { name: "Задачи сеткой" });
  const card = grid.getByRole("listitem").filter({ has: page.getByRole("link", { name: title }) });
  expect(await card.innerText()).toBe(cardText);
});

test("Старые адреса открывают личный кабинет, выход из профиля завершает сессию", async ({
  page,
}) => {
  await page.goto("/demo/tasks/WEB-108");
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await signup(page);
  await page.goto("/demo");
  await expect(page).toHaveURL(app + "/app");
  await expect(page.getByRole("heading", { name: "Обзор", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Меню профиля" }).click();
  await expect(page.getByText(/демонстрационн|личное пространство/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?notice=logout$/);
  await expect(page.getByRole("status").filter({ hasText: "Вы вышли из аккаунта." })).toBeVisible();
  expect((await page.request.get("/api/workspace/board")).status()).toBe(401);
  await page.goto("/app/tasks");
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
});

test("Создание проекта и задачи в аккаунте, переименование и перенос при удалении проекта", async ({
  page,
}) => {
  await signup(page);
  await openSection(page, "Проекты");
  await page.getByRole("button", { name: "Создать проект" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название проекта").fill("Тестовый выпуск");
  await dialog.getByLabel("Срок проекта").fill("2027-01-11");
  await dialog.getByRole("button", { name: "Создать проект" }).click();
  await expect(page.getByRole("heading", { name: "Тестовый выпуск" })).toBeVisible();
  await page.getByRole("button", { name: "Создать задачу: Готово" }).click();
  await dialog.getByLabel("Название задачи").fill("Проверить интеграцию");
  await dialog.getByRole("button", { name: "Создать задачу" }).click();
  await expect(page.getByRole("heading", { name: "Проверить интеграцию" })).toBeVisible();
  const taskUrl = page.url();
  await page.getByRole("link", { name: "К проекту" }).click();
  await expect(page.getByRole("progressbar", { name: "Прогресс проекта" })).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await openSection(page, "Проекты");
  await page.getByRole("button", { name: "Настройки проекта Тестовый выпуск" }).click();
  await page.getByRole("button", { name: "Изменить проект" }).click();
  await dialog.getByLabel("Название проекта").fill("Выпуск готов");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await page.getByRole("button", { name: "Настройки проекта Выпуск готов" }).click();
  await page.getByRole("button", { name: "Удалить проект" }).click();
  await dialog.getByRole("button", { name: "Подтвердить удаление" }).click();
  await expect(page.getByText("Проектов пока нет")).toBeVisible();
  await page.goto(taskUrl);
  await expect(page.getByRole("link", { name: "К задачам" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Изменить статус", exact: true })).toHaveText(
    "Готово",
  );
  await page.getByRole("button", { name: "Действия" }).click();
  await page.getByRole("button", { name: "Удалить задачу" }).click();
  await dialog.getByRole("button", { name: "Подтвердить удаление" }).click();
  await expect(page.getByText("Задач пока нет")).toBeVisible();
});
