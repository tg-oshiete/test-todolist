import { expect, type Page } from "@playwright/test";
import { randomUUID, randomBytes } from "node:crypto";
export const app = "http://127.0.0.1:3000";
export const mail = "http://127.0.0.1:55424";
export const api = "http://127.0.0.1:55421";
export function credentials() {
  return {
    email: "listok-" + randomUUID() + "@example.test",
    password: randomBytes(18).toString("base64url"),
  };
}
export async function letter(email: string, type: "signup" | "recovery", previous?: string) {
  let link = "";
  await expect
    .poll(
      async () => {
        const response = await fetch(
          mail + "/api/v1/search?query=" + encodeURIComponent("to:" + email),
        );
        const list = (await response.json()) as {
          messages: Array<{ ID: string; Subject: string }>;
        };
        const msg = list.messages.find((m) =>
          m.Subject.includes(type === "signup" ? "Подтвердите" : "Восстановление"),
        );
        if (!msg) return false;
        const body = (await (await fetch(mail + "/api/v1/message/" + msg.ID)).json()) as {
          HTML: string;
        };
        const url = body.HTML.match(/href="([^"]+)"/i)?.[1]?.replaceAll("&amp;", "&");
        if (!url || new URL(url).origin !== app)
          throw new Error("Письмо не ведёт на локальное приложение.");
        if (previous === url) return false;
        link = url;
        return true;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  return link;
}
export async function expectOverview(page: Page) {
  await expect(page.getByRole("heading", { name: "Обзор", exact: true })).toBeVisible();
}
export async function createTask(page: Page, title: string) {
  await page.getByRole("button", { name: "Создать задачу", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название задачи").fill(title);
  await dialog.getByRole("button", { name: "Создать задачу", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true, level: 1 })).toBeVisible();
}
export async function login(page: Page, account: ReturnType<typeof credentials>) {
  await page.goto("/login");
  await page.getByLabel("Электронная почта").fill(account.email);
  await page.getByLabel("Пароль", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expectOverview(page);
}
export async function signup(page: Page) {
  const account = credentials();
  await page.goto("/signup");
  await page.getByLabel("Электронная почта").fill(account.email);
  await page.getByLabel("Пароль", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Создать аккаунт", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Проверьте почту" })).toBeVisible();
  await page.goto(await letter(account.email, "signup"));
  await page.getByRole("button", { name: "Подтвердить почту" }).click();
  await expectOverview(page);
  return account;
}
