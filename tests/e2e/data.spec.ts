import { randomUUID } from "node:crypto";
import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { settings } from "../../src/lib/config";
import type { Database } from "../../src/lib/database.types";
import type { ManagerData } from "../../src/lib/taskmanager/model";
import { api, app, credentials, letter } from "./helpers";

function publicClient() {
  const config = settings();
  if (!config || config.url !== api || config.origin !== app) {
    throw new Error("Для проверки политик нужны локальный стенд и публичный ключ TaskManager.");
  }
  return createClient<Database>(api, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function confirmedUser() {
  const account = credentials();
  const db = publicClient();
  const registration = await db.auth.signUp({
    ...account,
    options: { emailRedirectTo: app + "/auth/confirm" },
  });
  expect(registration.error?.code).toBeUndefined();
  expect(Boolean(registration.data.session)).toBe(false);
  const url = new URL(await letter(account.email, "signup"));
  const tokenHash = new URLSearchParams(url.hash.slice(1) || url.search).get("token_hash");
  if (!tokenHash) throw new Error("В письме нет подтверждения регистрации.");
  const confirmation = await db.auth.verifyOtp({ type: "signup", token_hash: tokenHash });
  expect(confirmation.error?.code).toBeUndefined();
  const userId = confirmation.data.user?.id;
  if (!userId) throw new Error("Локальная почта не подтверждена.");

  const http = await request.newContext({ baseURL: app, extraHTTPHeaders: { Origin: app } });
  const login = await http.post("/api/auth", { data: { mode: "login", ...account } });
  expect(login.status()).toBe(200);
  return { db, userId, http };
}

type User = Awaited<ReturnType<typeof confirmedUser>>;
function rows<T>(result: { data: T; error: { code: string } | null }): NonNullable<T> {
  expect(result.error?.code).toBeUndefined();
  if (result.data == null) throw new Error("База не вернула ожидаемые строки.");
  return result.data;
}

async function projectAndTask(user: User) {
  const project = rows(
    await user.db
      .from("projects")
      .insert({ name: "Проверочный проект" })
      .select("id,user_id,updated_at,name")
      .single(),
  );
  const task = rows(
    await user.db
      .from("tasks")
      .insert({ title: "Задача владельца", project_id: project.id })
      .select("id,user_id,updated_at,title,project_id,priority,completed_at")
      .single(),
  );
  expect(project.user_id).toBe(user.userId);
  expect(task.user_id).toBe(user.userId);
  expect(task.priority).toBe("normal");
  expect(task.completed_at).toBeNull();
  return { project, task };
}

function mutate(http: APIRequestContext, data: object) {
  return http.post("/api/workspace", { data });
}

test.describe("Политики доступа в локальном Supabase", () => {
  let owner: User;
  let second: User;
  test.beforeAll(async () => {
    owner = await confirmedUser();
    second = await confirmedUser();
    expect(second.userId).not.toBe(owner.userId);
  });
  test.afterAll(async () => {
    for (const user of [owner, second]) {
      if (user) {
        await user.http.dispose();
        await user.db.auth.signOut({ scope: "local" });
      }
    }
  });

  test("Два владельца изолированы при чтении, записи, смене владельца и обращении к проекту", async () => {
    const mine = await projectAndTask(owner);
    const theirs = await projectAndTask(second);
    const db = second.db;
    for (const [table, fixture] of [
      ["projects", mine.project],
      ["tasks", mine.task],
    ] as const) {
      expect(rows(await db.from(table).select("id").eq("id", fixture.id))).toEqual([]);
      expect(rows(await db.from(table).delete().eq("id", fixture.id).select("id"))).toEqual([]);
    }
    expect(
      rows(
        await db
          .from("tasks")
          .update({ title: "Новая версия" })
          .eq("id", mine.task.id)
          .select("id"),
      ),
    ).toEqual([]);
    expect(
      rows(
        await db
          .from("projects")
          .update({ name: "Другое имя" })
          .eq("id", mine.project.id)
          .select("id"),
      ),
    ).toEqual([]);
    expect(
      (await db.from("tasks").insert({ user_id: owner.userId, title: "Запись другого владельца" }))
        .error?.code,
    ).toBe("42501");
    expect(
      (
        await db
          .from("projects")
          .insert({ user_id: owner.userId, name: "Проект другого владельца" })
      ).error?.code,
    ).toBe("42501");
    expect(
      (await db.from("tasks").update({ user_id: owner.userId }).eq("id", theirs.task.id)).error
        ?.code,
    ).toBe("42501");
    expect(
      (await db.from("projects").update({ user_id: owner.userId }).eq("id", theirs.project.id))
        .error?.code,
    ).toBe("42501");
    expect(
      (await db.from("tasks").insert({ title: "Другая связь", project_id: mine.project.id })).error
        ?.code,
    ).toBe("23503");
    expect(
      (await db.from("tasks").update({ project_id: mine.project.id }).eq("id", theirs.task.id))
        .error?.code,
    ).toBe("23503");
    expect(
      rows(await owner.db.from("tasks").select("title,project_id").eq("id", mine.task.id).single()),
    ).toEqual({ title: mine.task.title, project_id: mine.project.id });
    expect(
      rows(await owner.db.from("projects").select("name").eq("id", mine.project.id).single()).name,
    ).toBe(mine.project.name);
    expect(
      rows(await db.from("tasks").select("project_id").eq("id", theirs.task.id).single())
        .project_id,
    ).toBe(theirs.project.id);
    expect(
      rows(
        await db.rpc("list_tasks", {
          p_view: "all",
          p_today: "2026-12-02",
          p_query: "",
          p_project: mine.project.id,
        }),
      ),
    ).toEqual([]);

    const guest = publicClient();
    for (const [table, id] of [
      ["tasks", mine.task.id],
      ["projects", mine.project.id],
    ] as const) {
      expect((await guest.from(table).select("id").eq("id", id)).error?.code).toBe("42501");
    }
    expect(
      (await guest.rpc("list_tasks", { p_view: "all", p_today: "2026-12-02", p_query: "" })).error
        ?.code,
    ).toBe("42501");
  });

  test("Ограничения базы сохраняют границы текста и сроки, удаление проекта сохраняет задачи", async () => {
    const { project, task } = await projectAndTask(owner);
    const db = owner.db;
    for (const title of ["", " ", "\u00A0", "крайний пробел ", "Я".repeat(201)]) {
      expect((await db.from("tasks").insert({ title })).error?.code).toBe("23514");
    }
    expect((await db.from("projects").insert({ name: "Я".repeat(81) })).error?.code).toBe("23514");
    expect(
      (await db.from("tasks").insert({ title: "Описание", description: "я".repeat(5001) })).error
        ?.code,
    ).toBe("23514");
    const due = "2024-02-29";
    const title = "🌿".repeat(200);
    const valid = rows(
      await db
        .from("tasks")
        .update({
          due_date: due,
          title,
          description: "я".repeat(5000),
          priority: "high",
        })
        .eq("id", task.id)
        .select("title,due_date,priority")
        .single(),
    );
    expect(valid).toEqual({ title, due_date: due, priority: "high" });
    expect(
      (await db.from("tasks").update({ due_date: "2025-02-29" }).eq("id", task.id)).error,
    ).not.toBeNull();
    const completed = rows(
      await db
        .from("tasks")
        .insert({
          project_id: project.id,
          title: "Завершённое дело",
          completed_at: new Date().toISOString(),
        })
        .select("id,completed_at")
        .single(),
    );
    expect(rows(await db.from("projects").delete().eq("id", project.id).select("id"))).toEqual([
      { id: project.id },
    ]);
    expect(
      rows(
        await db
          .from("tasks")
          .select("user_id,project_id,due_date,priority,title")
          .eq("id", task.id)
          .single(),
      ),
    ).toEqual({ user_id: owner.userId, project_id: null, due_date: due, priority: "high", title });
    expect(
      rows(
        await db.from("tasks").select("project_id,completed_at").eq("id", completed.id).single(),
      ),
    ).toEqual({ project_id: null, completed_at: completed.completed_at });
  });

  test("Импорт учитывает владельца и исходный id, переживает повтор и откатывает невалидную пачку", async () => {
    const title = "Одинаковое название " + randomUUID();
    const records = [
      { id: randomUUID(), text: title, completed: true },
      { id: randomUUID(), text: title, completed: false },
    ];
    const result = await Promise.all([
      owner.db.rpc("import_legacy", { p_items: records }),
      owner.db.rpc("import_legacy", { p_items: records }),
    ]);
    expect(result.map(rows).sort()).toEqual([0, 2]);
    expect(rows(await second.db.rpc("import_legacy", { p_items: records }))).toBe(2);
    const saved = rows(await owner.db.from("tasks").select("id,completed_at").eq("title", title));
    expect(saved).toHaveLength(2);
    expect(saved.filter((task) => task.completed_at)).toHaveLength(1);
    expect(
      rows(await owner.db.from("tasks").delete().eq("id", saved[0].id).select("id")),
    ).toHaveLength(1);
    expect(rows(await owner.db.rpc("import_legacy", { p_items: records }))).toBe(0);
    expect(rows(await owner.db.from("tasks").select("id").eq("title", title))).toHaveLength(1);

    const first = {
      id: randomUUID(),
      text: "Целиком сохранённый пакет " + randomUUID(),
      completed: false,
    };
    const invalid = { id: randomUUID(), text: "   ", completed: true };
    expect(
      (await owner.db.rpc("import_legacy", { p_items: [first, invalid] })).error,
    ).not.toBeNull();
    expect(rows(await owner.db.from("tasks").select("id").eq("title", first.text))).toEqual([]);
    expect(rows(await owner.db.rpc("import_legacy", { p_items: [first] }))).toBe(1);
    expect(
      rows(
        await second.db.from("legacy_imports").select("source_hash").eq("user_id", owner.userId),
      ),
    ).toEqual([]);
    expect(
      (
        await second.db
          .from("legacy_imports")
          .insert({ user_id: owner.userId, source_hash: "0".repeat(64) })
      ).error?.code,
    ).toBe("42501");
  });

  test("Ранее отключённые напоминания показывают обе группы задач владельцу", async ({ page }) => {
    const preferences = await owner.db
      .from("notification_preferences")
      .upsert(
        ["today", "overdue"].map((kind) => ({ kind, enabled: false, user_id: owner.userId })),
      );
    expect(preferences.error).toBeNull();
    const response = await owner.http.get("/api/workspace/board?zone=Europe%2FMoscow");
    expect(response.ok()).toBe(true);
    const board: ManagerData = await response.json();
    const tasks = await owner.db.from("tasks").insert([
      { title: "Забрать материалы", due_date: board.today },
      { title: "Утвердить смету", due_date: "2020-01-01" },
    ]);
    expect(tasks.error).toBeNull();
    await page.context().addCookies((await owner.http.storageState()).cookies);
    await page.goto("/app");
    await page.getByRole("button", { name: "Уведомления" }).click();
    const panel = page.getByRole("region", { name: "Напоминания в приложении" });
    await expect(
      panel
        .getByRole("region", { name: "Со сроком сегодня" })
        .getByRole("link", { name: /Забрать материалы/ }),
    ).toBeVisible();
    await expect(
      panel
        .getByRole("region", { name: "Просроченные задачи" })
        .getByRole("link", { name: /Утвердить смету/ }),
    ).toBeVisible();
    const check = await second.db
      .from("notification_preferences")
      .select("kind")
      .eq("user_id", owner.userId);
    expect(check.error).toBeNull();
    expect(check.data).toEqual([]);
  });

  test("Сохранение из прежней формы обновляет задачу и сохраняет архивное значение критериев", async () => {
    const path = "/api/workspace/board";
    const original = rows(
      await owner.db
        .from("tasks")
        .insert({ title: "Подготовить чертёж", acceptance: "Согласовано с заказчиком" })
        .select("id,updated_at")
        .single(),
    );
    const board: ManagerData = await (await owner.http.get(path)).json();
    const task = board.tasks.find((item) => item.id === original.id);
    expect(task).toBeDefined();
    expect(task).not.toHaveProperty("acceptance");
    const result = await owner.http.post(path, {
      data: {
        op: "editTask",
        id: original.id,
        version: original.updated_at,
        fields: {
          title: "Проверить чертёж",
          description: "",
          due: null,
          project: null,
          status: "todo",
          tag: "",
          priority: "normal",
          acceptance: "Прежняя форма",
        },
      },
    });
    expect(result.status()).toBe(200);
    expect((await result.json()).task).not.toHaveProperty("acceptance");
    expect(
      rows(await owner.db.from("tasks").select("title,acceptance").eq("id", original.id).single()),
    ).toEqual({ title: "Проверить чертёж", acceptance: "Согласовано с заказчиком" });
  });

  test("Доска изолирует аккаунты и сохраняет один комментарий при повторной отправке", async () => {
    const url = "/api/workspace/board";
    const { task } = await projectAndTask(owner);
    const body = {
      op: "comment",
      id: task.id,
      version: task.updated_at,
      commentId: randomUUID(),
      text: "Принято",
    };
    const otherBoard = await second.http.get(url);
    expect(otherBoard.status()).toBe(200);
    const snapshot = await otherBoard.json();
    expect(snapshot.tasks.map((t: { id: string }) => t.id)).not.toContain(task.id);
    expect((await second.http.post(url, { data: body })).status()).toBe(409);
    expect(
      (
        await owner.http.post(url, { data: body, headers: { "X-Listok-Account": second.userId } })
      ).status(),
    ).toBe(412);
    expect((await owner.http.post(url, { data: body })).status()).toBe(200);
    const repeat = await owner.http.post(url, { data: body });
    expect(repeat.status()).toBe(200);
    const confirmed = await repeat.json();
    expect(confirmed.task.comments).toHaveLength(1);
    expect(confirmed.task.comments[0].author).toBe(owner.userId);
    expect(
      (
        await owner.http.post(url, {
          data: { ...body, commentId: randomUUID(), text: "Устаревший черновик" },
        })
      ).status(),
    ).toBe(409);
  });

  test("Сервер проверяет сессию, владельца, версию записи и подтверждает повторное создание", async () => {
    const { project, task } = await projectAndTask(owner);
    const anonymous = await request.newContext({ baseURL: app, extraHTTPHeaders: { Origin: app } });
    try {
      expect((await anonymous.get("/api/workspace?view=all&zone=UTC")).status()).toBe(401);
      expect(
        (
          await mutate(anonymous, { op: "deleteTask", id: task.id, version: task.updated_at })
        ).status(),
      ).toBe(401);
    } finally {
      await anonymous.dispose();
    }

    const ownList = await owner.http.get("/api/workspace?view=all&zone=UTC&project=" + project.id);
    expect(ownList.status()).toBe(200);
    expect(ownList.headers()["cache-control"]).toContain("no-store");
    const ownBody = await ownList.json();
    expect(ownBody.tasks.map((item: { id: string }) => item.id)).toEqual([task.id]);
    const foreign = await second.http.get("/api/workspace?view=all&zone=UTC&project=" + project.id);
    expect(foreign.status()).toBe(200);
    const foreignBody = await foreign.json();
    expect(foreignBody.tasks).toEqual([]);
    expect(foreignBody.projects.map((item: { id: string }) => item.id)).not.toContain(project.id);

    const create = {
      op: "createTask",
      id: randomUUID(),
      title: "Две отправки",
      description: "",
      priority: "normal",
      project_id: null,
      due_date: null,
    };
    expect((await mutate(second.http, { ...create, user_id: owner.userId })).status()).toBe(422);
    expect((await mutate(second.http, { ...create, project_id: project.id })).status()).toBe(409);
    expect(
      (
        await second.http.post("/api/workspace", {
          headers: { Origin: "https://example.invalid" },
          data: create,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await mutate(second.http, {
          op: "completeTask",
          id: task.id,
          version: task.updated_at,
          completed: true,
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await mutate(second.http, {
          op: "deleteProject",
          id: project.id,
          version: project.updated_at,
        })
      ).status(),
    ).toBe(409);
    expect(
      rows(
        await owner.db.from("tasks").select("completed_at,project_id").eq("id", task.id).single(),
      ),
    ).toEqual({ completed_at: null, project_id: project.id });

    const posted = await Promise.all([mutate(second.http, create), mutate(second.http, create)]);
    expect(posted.map((response) => response.status())).toEqual([200, 200]);
    const inserted = rows(
      await second.db.from("tasks").select("id,title,updated_at").eq("id", create.id).single(),
    );
    expect(inserted.title).toBe(create.title);
    const done = {
      op: "completeTask",
      id: inserted.id,
      version: inserted.updated_at,
      completed: true,
    };
    expect((await mutate(second.http, done)).status()).toBe(200);
    expect((await mutate(second.http, { ...done, completed: false })).status()).toBe(409);
    expect(
      rows(await second.db.from("tasks").select("completed_at").eq("id", inserted.id).single())
        .completed_at,
    ).not.toBeNull();
  });
});
