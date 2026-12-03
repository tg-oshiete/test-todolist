import { test, expect } from "@playwright/test";
import { signup, login, createTask, app } from "./helpers";
test("Подтверждённый аккаунт видит одну и ту же задачу после reload и во втором браузерном контексте", async ({
  page,
  browser,
}) => {
  const account = await signup(page);
  await createTask(page, "Подготовить заметку 🌿");
  const taskUrl = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Подготовить заметку 🌿" })).toBeVisible();
  const second = await browser.newContext({ baseURL: app });
  try {
    const other = await second.newPage();
    await login(other, account);
    await other.goto(taskUrl);
    await expect(other.getByText("Подготовить заметку 🌿", { exact: true })).toBeVisible();
  } finally {
    await second.close();
  }
});
