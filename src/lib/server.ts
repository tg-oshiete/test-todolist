import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { configMessage, settings } from "./config";
import type { Database } from "./database.types";
import { fieldErrors } from "./model";

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
  "Referrer-Policy": "no-referrer",
};
export function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: privateHeaders });
}
export function failure(e: unknown) {
  if (e instanceof ZodError)
    return json({ error: "Проверьте введённые данные.", fields: fieldErrors(e) }, 422);
  if (e instanceof Problem) return json({ error: e.message }, e.status);
  return json(
    { error: "Не удалось связаться с сервисом. Проверьте соединение и повторите попытку." },
    503,
  );
}
export async function serverClient(writable = false) {
  const config = settings();
  if (!config) throw new Problem(503, configMessage);
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: config.origin.startsWith("https:") },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(entries) {
        if (writable) for (const { name, value, options } of entries) jar.set(name, value, options);
      },
    },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
export async function identify(writable = false, expected?: string | null) {
  const db = await serverClient(writable);
  const { data, error } = await db.auth.getClaims();
  if (error && (!error.status || error.status >= 500) && error.name !== "AuthSessionMissingError")
    throw new Problem(503, "Сервис авторизации временно недоступен. Попробуйте ещё раз.");
  if (!data?.claims?.sub) throw new Problem(401, "Сессия истекла. Войдите снова.");
  if (expected != null && expected !== data.claims.sub)
    throw new Problem(
      412,
      "Аккаунт в браузере изменился. Вернитесь в прежний аккаунт и повторите действие.",
    );
  return { db, userId: data.claims.sub, email: String(data.claims.email ?? "") };
}
export async function readPost(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  // Next can use an internal hostname for request.url. The browser uses the actual Host.
  const host = request.headers.get("host") ?? url.host;
  if (
    !origin ||
    (origin !== settings()?.origin && origin !== url.protocol + "//" + host.toLowerCase())
  )
    throw new Problem(403, "Откройте форму на сайте TaskManager.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new Problem(415, "Неверный формат запроса.");
  const reader = request.body?.getReader();
  if (!reader) throw new Problem(400, "Пустой запрос.");
  let size = 0;
  let body = "";
  const decoder = new TextDecoder();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1024 * 1024) {
      await reader.cancel();
      throw new Problem(413, "Запрос слишком большой.");
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    throw new Problem(400, "Неверный формат запроса.");
  }
}
export function dbError(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "23503")
    throw new Problem(409, "Этот проект больше недоступен. Выберите другой проект.");
  if (["23514", "22P02", "22008", "22003"].includes(error.code ?? ""))
    throw new Problem(422, "Проверьте значения полей.");
  if (error.code === "42501") throw new Problem(403, "Недостаточно прав для этого действия.");
  if (error.code === "PGRST301" || error.code === "PGRST303")
    throw new Problem(401, "Сессия истекла. Войдите снова.");
  throw new Problem(503, "Не удалось получить подтверждение базы. Повторите попытку.");
}
