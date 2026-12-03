import { authSchema } from "@/lib/auth";
import { settings } from "@/lib/config";
import { failure, identify, json, Problem, readPost, serverClient } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const input = authSchema.parse(await readPost(request));
    const db = await serverClient(true);
    const redirectTo = settings()!.origin + "/auth/confirm";
    let error;
    let location: string | undefined;
    let message: string | undefined;
    switch (input.mode) {
      case "login":
        ({ error } = await db.auth.signInWithPassword({
          email: input.email,
          password: input.password,
        }));
        location = "/app";
        break;
      case "signup": {
        const result = await db.auth.signUp({
          email: input.email,
          password: input.password,
          options: { emailRedirectTo: redirectTo },
        });
        error = result.error;
        if (result.data.session) location = "/app";
        else message = "Проверьте почту. Для нового аккаунта мы отправили ссылку подтверждения.";
        break;
      }
      case "forgot":
        ({ error } = await db.auth.resetPasswordForEmail(input.email, { redirectTo }));
        message = "Если аккаунт существует, на почту придёт ссылка для восстановления.";
        break;
      case "resend":
        ({ error } = await db.auth.resend({
          type: "signup",
          email: input.email,
          options: { emailRedirectTo: redirectTo },
        }));
        message = "Если аккаунт ожидает подтверждения, на почту придёт новая ссылка.";
        break;
      case "confirm":
        ({ error } = await db.auth.verifyOtp({ type: input.type, token_hash: input.token_hash }));
        location = input.type === "recovery" ? "/account/password" : "/app";
        break;
      case "password": {
        const { db: session } = await identify(true, request.headers.get("x-listok-account"));
        ({ error } = await session.auth.updateUser({ password: input.password }));
        location = "/app?notice=password";
        break;
      }
      case "logout": {
        location = "/login?notice=logout";
        try {
          const { db: session } = await identify(true, request.headers.get("x-listok-account"));
          ({ error } = await session.auth.signOut({ scope: "local" }));
          if (error?.name === "AuthSessionMissingError") error = null;
        } catch (e) {
          if (!(e instanceof Problem && e.status === 401)) throw e;
        }
        break;
      }
    }
    if (error) {
      if (error.status === 429) throw new Problem(429, "Слишком много попыток. Попробуйте позже.");
      if (!error.status || error.status >= 500 || error.name === "AuthRetryableFetchError")
        throw new Problem(503, "Сервис авторизации временно недоступен. Попробуйте ещё раз.");
      if (error.code === "email_not_confirmed")
        throw new Problem(400, "Подтвердите почту по ссылке из письма.");
      if (input.mode === "confirm")
        throw new Problem(400, "Ссылка устарела или уже использована. Запросите новое письмо.");
      if (input.mode === "login")
        throw new Problem(400, "Не удалось войти. Проверьте email и пароль.");
      if (error.code === "same_password")
        return json(
          {
            error: "Выберите новый пароль.",
            fields: { password: "Новый пароль должен отличаться от прежнего." },
          },
          422,
        );
      if (error.code === "weak_password")
        return json(
          { error: "Проверьте пароль.", fields: { password: "Выберите более надёжный пароль." } },
          422,
        );
      throw new Problem(
        400,
        "Не удалось выполнить действие. Проверьте введённые данные или повторите позже.",
      );
    }
    return json({ location, message });
  } catch (e) {
    return failure(e);
  }
}
