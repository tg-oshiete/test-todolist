import { expect, test, type Page } from "@playwright/test";
import { app, login, signup } from "./helpers";

type TestAccount = Awaited<ReturnType<typeof signup>>;
let account: TestAccount;

test.beforeAll(async ({ browser }) => {
  const registration = await browser.newPage({ baseURL: app });
  try {
    account = await signup(registration);
  } finally {
    await registration.close();
  }
});

test.beforeEach(async ({ page }) => {
  await login(page, account);
});

function openTask(page: Page, title: string) {
  return page.getByRole("button", { name: "Открыть задачу: " + title, exact: true });
}

async function addTask(page: Page, title: string) {
  const input = page.getByRole("textbox", { name: "Новая задача" });
  await input.fill(title);
  await input.press("Enter");
  await expect(openTask(page, title)).toBeVisible();
}

async function visitView(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Открыть навигацию" });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: "Разделы задач" })
    .getByRole("button", { name, exact: true })
    .click();
  await expect(page.getByRole("heading", { name, exact: true, level: 1 })).toBeVisible();
}

test("Проект, поиск по описанию, смена срока, выполнение и удаление задачи", async ({ page }) => {
  const project = "Отпуск";
  const renamed = "План отпуска";
  const title = "Выбрать поезд";
  const updated = "Выбрать билеты 🚆";
  const description = "Проверить наличие мест в тихом вагоне.";
  await page.getByRole("button", { name: "Создать проект", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название проекта").fill(project);
  await dialog.getByRole("button", { name: "Создать проект" }).click();
  await expect(page.getByRole("heading", { name: project, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Настройки проекта" }).click();
  await dialog.getByLabel("Название проекта").fill(renamed);
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("heading", { name: renamed, level: 1 })).toBeVisible();

  await addTask(page, title);
  await openTask(page, title).click();
  await dialog.getByLabel("Название задачи").fill(updated);
  await dialog.getByLabel("Описание").fill(description);
  await dialog.getByLabel("Приоритет").selectOption({ label: "Высокий" });
  await dialog.getByLabel("Срок").fill("2001-03-14");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await visitView(page, "Сегодня");
  await expect(page.getByRole("heading", { name: "Просроченные" })).toBeVisible();
  await expect(openTask(page, updated)).toContainText("Высокий");
  await openTask(page, updated).click();
  await expect(dialog.getByLabel("Описание")).toHaveValue(description);
  await dialog.getByLabel("Срок").fill("2095-04-15");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(openTask(page, updated)).toHaveCount(0);
  await visitView(page, "Предстоящие");
  await expect(openTask(page, updated)).toBeVisible();

  const search = page.getByRole("textbox", { name: "Поиск по всем задачам" });
  await search.fill("тихом вагоне");
  await search.press("Enter");
  await expect(page.getByRole("heading", { name: "Поиск", level: 1 })).toBeVisible();
  await expect(openTask(page, updated)).toBeVisible();
  await page.getByRole("button", { name: "Фильтры" }).click();
  await page.getByRole("combobox", { name: "Проект" }).selectOption({ label: renamed });
  await page.getByRole("combobox", { name: "Приоритет" }).selectOption({ label: "Низкий" });
  await expect(page.getByRole("heading", { name: "Ничего не найдено" })).toBeVisible();
  await page.getByRole("combobox", { name: "Приоритет" }).selectOption({ label: "Высокий" });
  await expect(openTask(page, updated)).toBeVisible();
  await page.getByRole("checkbox", { name: "Завершить: " + updated }).click();
  await visitView(page, "Выполненные");
  const restore = page.getByRole("checkbox", { name: "Вернуть в работу: " + updated });
  await expect(restore).toBeChecked();
  await restore.press("Space");
  await expect(openTask(page, updated)).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Мои проекты" })
    .getByRole("button", { name: renamed })
    .click();
  await expect(openTask(page, updated)).toBeVisible();
  await page.getByRole("button", { name: "Настройки проекта" }).click();
  await dialog.getByRole("button", { name: "Удалить проект" }).click();
  await expect(dialog).toContainText("перейдут во «Входящие»");
  await dialog.getByRole("button", { name: "Подтвердить удаление" }).click();
  await expect(page.getByRole("heading", { name: "Входящие", level: 1 })).toBeVisible();
  await expect(openTask(page, updated)).toBeVisible();
  await openTask(page, updated).click();
  await expect(dialog.getByLabel("Срок")).toHaveValue("2095-04-15");
  await expect(dialog.getByLabel("Приоритет")).toHaveValue("high");
  await expect(dialog.getByLabel("Проект")).toHaveValue("");
  await dialog.getByRole("button", { name: "Удалить", exact: true }).click();
  await dialog.getByRole("button", { name: "Отмена" }).click();
  await expect(dialog.getByLabel("Название задачи")).toHaveValue(updated);
  await dialog.getByRole("button", { name: "Удалить", exact: true }).click();
  await dialog.getByRole("button", { name: "Подтвердить удаление" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Список задач" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(openTask(page, updated)).toHaveCount(0);
});

test("Потерянный ответ сохраняет черновик, повторная отправка создаёт ровно одну задачу", async ({
  page,
}) => {
  const title = "Проверить подтверждение записи";
  const input = page.getByRole("textbox", { name: "Новая задача" });
  await addTask(page, "Предыдущая сохранённая задача");
  await expect(page.getByText("Задача добавлена.", { exact: true })).toBeVisible();
  await input.fill(title);
  let committed = false;
  await page.route("**/api/workspace", async (route) => {
    if (route.request().method() !== "POST" || route.request().postDataJSON().op !== "createTask") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    committed = response.ok();
    await route.abort("connectionreset");
  });
  await input.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: /связи|соединение|подключение/i }),
  ).toBeVisible();
  expect(committed).toBe(true);
  await expect(input).toHaveValue(title);
  await expect(page.getByText("Задача добавлена.", { exact: true })).toHaveCount(0);
  await page.unroute("**/api/workspace");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(openTask(page, title)).toHaveCount(1);
  await page.reload();
  await expect(openTask(page, title)).toHaveCount(1);
});

test("360 px, клавиатура, проверка ввода и возврат фокуса из диалога", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const menu = page.getByRole("button", { name: "Открыть навигацию" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const nav = page.getByRole("dialog", { name: "Навигация" });
  await expect(nav).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  const input = page.getByRole("textbox", { name: "Новая задача" });
  await input.fill("   ");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Введите название задачи.", { exact: true })).toBeVisible();
  await input.fill("я".repeat(201));
  await input.press("Enter");
  await expect(page.getByText("Допустимо до 200 символов.", { exact: true })).toBeVisible();
  const title = "<b>буквальный текст</b> " + "🌿".repeat(171);
  await addTask(page, title);
  const opener = openTask(page, title);
  await opener.focus();
  await page.keyboard.press("Enter");
  const editor = page.getByRole("dialog", { name: "Детали задачи" });
  await expect(editor.getByLabel("Название задачи")).toBeFocused();
  await expect(editor.getByLabel("Название задачи")).toHaveValue(title);
  await page.keyboard.press("Shift+Tab");
  await expect(editor.getByRole("button", { name: "Закрыть окно" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(editor.getByLabel("Название задачи")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(opener.locator("b")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole("checkbox", { name: "Завершить: " + title }).press("Space");
  await visitView(page, "Выполненные");
  await expect(openTask(page, title)).toBeVisible();
});

test("Повторный вход в другой вкладке позволяет сохранить прежний черновик", async ({ page }) => {
  const title = "Черновик после выхода";
  const input = page.getByRole("textbox", { name: "Новая задача" });
  await input.fill(title);
  const other = await page.context().newPage();
  await other.goto("/app");
  await other.getByRole("button", { name: "Выйти", exact: true }).click();
  await expect(other.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await other.close();

  await input.press("Enter");
  const reauthenticate = page.getByRole("link", { name: "войдите в новой вкладке" });
  await expect(reauthenticate).toBeVisible();
  await expect(input).toHaveValue(title);
  const popup = page.waitForEvent("popup");
  await reauthenticate.click();
  const signInPage = await popup;
  await signup(signInPage);
  await input.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Аккаунт в браузере изменился" }).first(),
  ).toBeVisible();
  await expect(input).toHaveValue(title);
  await signInPage.reload();
  await expect(signInPage.getByRole("region", { name: "Список задач" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(openTask(signInPage, title)).toHaveCount(0);
  await login(signInPage, account);
  await signInPage.close();
  await input.press("Enter");
  await expect(openTask(page, title)).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(reauthenticate).toHaveCount(0);
});

test("Импорт из браузера и JSON отличает одинаковые названия и сохраняет исходник", async ({
  page,
}) => {
  const title = "Одинаковое старое дело";
  const records = [
    { id: "task-1650000000000-1", text: title, completed: false },
    { id: "task-1650000000000-2", text: title, completed: false },
    { id: "task-1650000000000-3", text: title, completed: true },
  ];
  const raw = JSON.stringify(records);
  const key = "test-todolist.tasks.v1";
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  await page.getByRole("button", { name: "Перенести старый список" }).click();
  const dialog = page.getByRole("dialog");
  const file = dialog.getByLabel("Файл старого списка");
  await file.setInputFiles({
    name: "damaged.json",
    mimeType: "application/json",
    buffer: Buffer.from("["),
  });
  await expect(dialog.getByRole("alert")).toContainText("JSON");
  await expect(dialog.getByRole("button", { name: "Импортировать" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Найти в этом браузере" }).click();
  await dialog.getByRole("button", { name: "Импортировать" }).click();
  await expect(dialog.getByRole("status")).toContainText("Добавлено: 3. Уже перенесено ранее: 0.");
  await file.setInputFiles({
    name: "listok-v1.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await dialog.getByRole("button", { name: "Импортировать" }).click();
  await expect(dialog.getByRole("status")).toContainText("Добавлено: 0. Уже перенесено ранее: 3.");
  await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.reload();
  await expect(openTask(page, title)).toHaveCount(2);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(raw);
  await visitView(page, "Выполненные");
  await expect(openTask(page, title)).toHaveCount(1);
});
