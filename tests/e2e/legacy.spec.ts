import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { signup, app } from "./helpers";
test("Экспорт прежнего сайта совместим с API, задачи доступны в новом списке", async ({
  page,
  context,
}) => {
  const assets: Record<string, [string, string]> = {
    "/": ["index.html", "text/html"],
    "/styles.css": ["styles.css", "text/css"],
    "/app.js": ["app.js", "text/javascript"],
  };
  const old = createServer(async (req, res) => {
    const entry = assets[req.url ?? "/"];
    if (!entry) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", entry[1] + "; charset=utf-8");
    res.end(await readFile(entry[0]));
  });
  await new Promise<void>((resolve) => old.listen(0, "127.0.0.1", resolve));
  try {
    const tab = await context.newPage();
    await tab.goto("http://127.0.0.1:" + (old.address() as AddressInfo).port);
    const input = tab.getByLabel("Новая задача");
    await input.fill("Из прежнего Листка");
    await input.press("Enter");
    await tab.getByRole("checkbox").check();
    const original = await tab.evaluate(() => localStorage.getItem("test-todolist.tasks.v1"));
    const download = tab.waitForEvent("download");
    await tab.getByRole("button", { name: "Скачать JSON" }).click();
    const file = await (await download).path();
    if (!file) throw new Error("Файл не получен.");
    await signup(page);
    const records = JSON.parse(await readFile(file, "utf8"));
    const imported = await page.request.post("/api/workspace", {
      headers: { Origin: app },
      data: { op: "import", records },
    });
    expect(imported.ok()).toBe(true);
    await page.goto("/app/tasks");
    await page.getByRole("combobox", { name: "Статус" }).selectOption("done");
    await expect(page.getByRole("link", { name: "Из прежнего Листка" })).toBeVisible();
    expect(await tab.evaluate(() => localStorage.getItem("test-todolist.tasks.v1"))).toBe(original);
  } finally {
    old.closeAllConnections();
    await new Promise<void>((resolve) => old.close(() => resolve()));
  }
});
