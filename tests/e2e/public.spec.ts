import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1440])
  test(`Публичная страница, тема и переходы при ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.name));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Личный планировщик задач.");
    await expect(page.getByRole("link", { name: /^(Пример списка|Возможности)$/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "TaskManager", exact: true })).toBeVisible();
    await expect(page.locator("h1")).toHaveCSS("font-family", /Open Sans/);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(await fits()).toBe(true);
    await page.getByRole("button", { name: "Предстоящие" }).click();
    await expect(page.getByText("Подготовить макет обложки")).toBeVisible();
    await page.getByRole("checkbox", { name: "Подготовить макет обложки в примере" }).click();
    await expect(page.getByText("Выполнено 1 из 2")).toBeVisible();
    await page.getByRole("button", { name: "Включить тёмную тему" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const signup = page.getByRole("link", { name: "Создать аккаунт", exact: true });
    await expect(signup.locator("svg")).toHaveCount(0);
    await signup.click();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.locator(".tm-access-card > :first-child")).toHaveText("Создайте аккаунт");
    expect(await fits()).toBe(true);
    await page.getByRole("link", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(".tm-access-card > :first-child")).toHaveText("С возвращением");
    await expect(
      page.getByText("Войдите, чтобы продолжить работу со своими задачами."),
    ).toHaveCount(0);
    await page.goto("/page-not-found");
    await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(errors).toEqual([]);
  });
