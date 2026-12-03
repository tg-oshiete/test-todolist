import { expect, test, type Page } from "@playwright/test";
import { createTask, login, signup } from "./helpers";

const first = "Согласовать эскиз";
const second = "Заказать бумагу";

async function expectStatus(page: Page, title: string, done: boolean) {
  const link = page.getByRole("link", { name: title, exact: true });
  const row = page.locator("tbody tr").filter({ has: link });
  await expect(link).toBeVisible();
  await expect(row.getByText(done ? "Готово" : "К выполнению", { exact: true })).toBeVisible();
  await expect(row.getByRole("button")).toHaveAttribute("aria-pressed", String(done));
}

for (const viewport of [
  { width: 1440, height: 940 },
  { width: 390, height: 844 },
]) {
  test.describe(`Две задачи при ширине ${viewport.width} px`, () => {
    test.use({ viewport, isMobile: viewport.width === 390, hasTouch: viewport.width === 390 });

    test("Создание, сохранение, выполнение и удаление с подтверждением", async ({ page }) => {
      const account = await signup(page);
      await page.getByRole("button", { name: "Меню профиля" }).click();
      await page.getByRole("button", { name: "Выйти", exact: true }).click();
      await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
      await login(page, account);

      const tasks = page
        .getByRole("navigation", { name: "Основная навигация" })
        .getByRole("link", { name: "Задачи", exact: true });
      await tasks.click();
      const rows = page.locator("tbody tr");

      await test.step("Добавить две разные задачи", async () => {
        for (const title of [first, second]) {
          await createTask(page, title);
          await tasks.click();
        }
        await expect(rows).toHaveCount(2);
        await expectStatus(page, first, false);
        await expectStatus(page, second, false);
      });

      await test.step("Перечитать обе задачи после перезагрузки", async () => {
        await page.reload();
        await expect(rows).toHaveCount(2);
        await expectStatus(page, first, false);
        await expectStatus(page, second, false);
      });

      await test.step("Завершить первую и перечитать статусы обеих", async () => {
        await page.getByRole("button", { name: "Завершить: " + first, exact: true }).click();
        await expectStatus(page, first, true);
        await page.reload();
        await expectStatus(page, first, true);
        await expectStatus(page, second, false);
      });

      await test.step("Подтвердить удаление первой и перечитать список", async () => {
        const link = page.getByRole("link", { name: first, exact: true });
        await link.click();
        await page.getByRole("button", { name: "Действия" }).click();
        await page.getByRole("button", { name: "Удалить задачу", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Удалить задачу?" });
        await expect(dialog).toContainText(first);
        await dialog.getByRole("button", { name: "Подтвердить удаление" }).click();
        await expect(page.getByRole("heading", { name: "Задачи", exact: true })).toBeVisible();
        await page.reload();
        await expect(rows).toHaveCount(1);
        await expect(link).toHaveCount(0);
        await expectStatus(page, second, false);
      });
    });
  });
}
