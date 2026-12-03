import { test, expect } from "@playwright/test";
import { signup, login, letter, credentials, app, expectOverview } from "./helpers";
test("Выход закрывает приложение, письмо восстановления меняет действующий пароль", async ({
  page,
}) => {
  const account = await signup(page);
  await page.getByRole("button", { name: "Меню профиля" }).click();
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?notice=session/);
  const denied = await page.request.get("/api/workspace?view=inbox&zone=UTC");
  expect(denied.status()).toBe(401);
  expect(denied.headers()["cache-control"]).toContain("no-store");
  await page.goto("/forgot");
  await page.getByLabel("Электронная почта").fill(account.email);
  await page.getByRole("button", { name: "Отправить письмо" }).click();
  await expect(page.getByRole("heading", { name: "Проверьте почту" })).toBeVisible();
  await page.goto(await letter(account.email, "recovery"));
  await page.getByRole("button", { name: "Продолжить восстановление" }).click();
  const next = credentials().password;
  await page.getByLabel("Новый пароль", { exact: true }).fill(next);
  await page.getByRole("button", { name: "Сохранить пароль" }).click();
  await expect(page.getByText("Новый пароль сохранён.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Меню профиля" }).click();
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await page.getByLabel("Электронная почта").fill(account.email);
  await page.getByLabel("Пароль", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось войти" })).toBeVisible();
  await login(page, { ...account, password: next });
});
test("Просроченная ссылка показывает путь восстановления", async ({ page }) => {
  await page.goto("/auth/confirm?type=recovery&token_hash=expired-test-token");
  await page.getByRole("button", { name: "Продолжить восстановление" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Ссылка устарела" })).toBeVisible();
  await page.getByRole("link", { name: "Новое письмо" }).click();
  await expect(page).toHaveURL(/\/forgot$/);
});
test("Неподтверждённый пользователь запрашивает повторное письмо и открывает обзор", async ({
  page,
}) => {
  const account = credentials();
  const response = await page.request.post("/api/auth", {
    headers: { Origin: app },
    data: { mode: "signup", ...account },
  });
  expect(response.status()).toBe(200);
  const first = await letter(account.email, "signup");
  await page.goto("/login");
  await page.getByLabel("Электронная почта").fill(account.email);
  await page.getByLabel("Пароль", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.getByRole("link", { name: "Запросить новое письмо" }).click();
  await expect(page.getByRole("heading", { name: "Новое письмо" })).toBeVisible();
  await page.getByLabel("Электронная почта").fill(account.email);
  await expect(async () => {
    await page.getByRole("button", { name: "Отправить подтверждение" }).click();
    await expect(page.getByRole("heading", { name: "Проверьте почту" })).toBeVisible({
      timeout: 800,
    });
  }).toPass({ timeout: 10000, intervals: [1100, 2200] });
  const next = await letter(account.email, "signup", first);
  expect(new URL(next).search).toBe("");
  await page.goto(next);
  await page.getByRole("button", { name: "Подтвердить почту" }).click();
  await expectOverview(page);
});
