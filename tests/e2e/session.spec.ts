import { test, expect } from "@playwright/test";
import { signup, login, app } from "./helpers";
test("Подтверждённый аккаунт видит одну и ту же задачу после reload и во втором браузерном контексте", async ({
  page,
  browser,
}) => {
  const account = await signup(page);
  await page.getByLabel("Новая задача", { exact: true }).fill("Подготовить заметку 🌿");
  await page.getByLabel("Новая задача", { exact: true }).press("Enter");
  await expect(page.getByText("Подготовить заметку 🌿", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Подготовить заметку 🌿", { exact: true })).toBeVisible();
  const second = await browser.newContext({ baseURL: app });
  try {
    const other = await second.newPage();
    await login(other, account);
    await expect(other.getByText("Подготовить заметку 🌿", { exact: true })).toBeVisible();
  } finally {
    await second.close();
  }
});
