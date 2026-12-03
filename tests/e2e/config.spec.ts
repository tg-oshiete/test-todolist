import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";
test("Запуск без настроек показывает причину и сохраняет закрытый доступ к API", async ({
  page,
}) => {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address() as AddressInfo;
  await new Promise<void>((resolve) => socket.close(() => resolve()));
  const proc = spawn(
    process.execPath,
    [
      join("node_modules", "next", "dist", "bin", "next"),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        APP_URL: "",
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      },
    },
  );
  const base = "http://127.0.0.1:" + port;
  try {
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(base)).status;
          } catch {
            return 0;
          }
        },
        { timeout: 20000 },
      )
      .toBe(200);
    // This preview port differs from the app's usual public origin.
    const sameOrigin = await page.request.post(base + "/api/auth", {
      headers: { Origin: base },
      data: {},
    });
    expect(sameOrigin.status()).toBe(422);
    await page.goto(base + "/signup");
    await expect(
      page.getByRole("alert").filter({ hasText: "не подключён к базе данных" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Создать аккаунт" })).toBeDisabled();
    await page.goto(base + "/app");
    await expect(page.getByRole("heading", { name: "Список пока недоступен" })).toBeVisible();
    const response = await page.request.get(base + "/api/workspace?zone=UTC");
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
  } finally {
    if (proc.exitCode === null) {
      const closed = once(proc, "close");
      proc.kill();
      await closed;
    }
  }
});
