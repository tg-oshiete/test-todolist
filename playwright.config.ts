import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (
  process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:55421" ||
  process.env.APP_URL !== "http://127.0.0.1:3000"
)
  throw new Error(
    "Сквозные тесты используют только локальный стенд Листка. Выполните npm run db:start и npm run env:local.",
  );
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  fullyParallel: false,
  timeout: 65000,
  expect: { timeout: 12000 },
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    viewport: { width: 1440, height: 940 },
    trace: "off",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3000",
    url: "http://127.0.0.1:3000/login",
    reuseExistingServer: !process.env.CI,
    timeout: 90000,
  },
});
