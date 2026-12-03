"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, LoaderCircle, MailCheck } from "lucide-react";
import { authSchema, type AuthMode } from "@/lib/auth";
import { errorText, postJson, RequestError } from "@/lib/http";
import { fieldErrors } from "@/lib/model";
export const authCopy = {
  login: {
    title: "С возвращением",
    description: "",
    button: "Войти",
  },
  signup: {
    title: "Создайте аккаунт",
    description: "Укажите почту и пароль, чтобы сохранить свои задачи и проекты.",
    button: "Создать аккаунт",
  },
  forgot: {
    title: "Восстановить доступ",
    description: "Отправим на вашу почту ссылку для смены пароля.",
    button: "Отправить письмо",
  },
  resend: {
    title: "Новое письмо",
    description: "Укажите адрес, который вы использовали при регистрации.",
    button: "Отправить подтверждение",
  },
  password: {
    title: "Новый пароль",
    description: "Выберите пароль для входа в TaskManager.",
    button: "Сохранить пароль",
  },
  confirm: {
    title: "Подтверждение почты",
    description: "Подтвердите адрес, чтобы открыть свой список задач.",
    button: "Подтвердить почту",
  },
} as const;
export type FormMode = Exclude<AuthMode, "logout">;
export function AuthForm({
  mode,
  configError,
  token,
  type,
  notice,
  userId,
}: {
  mode: FormMode;
  configError?: string;
  token?: string;
  type?: "signup" | "recovery";
  notice?: string;
  userId?: string;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const recovery = mode === "confirm" && type === "recovery";
  const copy = recovery
    ? {
        title: "Восстановление доступа",
        description: "Откройте защищённую форму и выберите новый пароль.",
        button: "Продолжить восстановление",
      }
    : authCopy[mode];
  const Icon = done || mode === "confirm" || mode === "resend" ? MailCheck : KeyRound;
  const hasEmail = ["signup", "login", "forgot", "resend"].includes(mode);
  const hasPassword = ["signup", "login", "password"].includes(mode);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const formData = new FormData(event.currentTarget);
    const parsed = authSchema.safeParse({
      mode,
      ...(hasEmail && { email: String(formData.get("email") ?? "").trim() }),
      ...(hasPassword && { password: String(formData.get("password") ?? "") }),
      ...(mode === "confirm" && { token_hash: token, type }),
    });
    if (!parsed.success) {
      const next = fieldErrors(parsed.error);
      setErrors(next);
      document.getElementById(Object.keys(next)[0])?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage("");
    setErrors({});
    try {
      const reply = await postJson<{ location?: string; message?: string }>(
        "/api/auth",
        parsed.data,
        userId ? { "X-Listok-Account": userId } : {},
      );
      if (reply.location) {
        window.location.replace(reply.location);
        return;
      }
      setDone(reply.message ?? "Готово.");
    } catch (e) {
      setMessage(errorText(e));
      if (e instanceof RequestError) setErrors(e.fields);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="tm-access-card">
      {mode !== "login" && mode !== "signup" && (
        <span className="tm-access-symbol" aria-hidden="true">
          <Icon size={24} />
        </span>
      )}
      <h1>{done ? "Проверьте почту" : copy.title}</h1>
      {(done || copy.description) && (
        <p className="tm-access-description">{done || copy.description}</p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {configError && (
        <p className="error-box" role="alert">
          {configError}
        </p>
      )}
      {done ? (
        <div className="mail-success">
          <MailCheck aria-hidden="true" />
          <Link className="text-link" href="/login">
            Перейти ко входу
          </Link>
          {mode === "signup" && (
            <Link className="text-link" href="/resend">
              Новое письмо
            </Link>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate aria-busy={busy}>
          {hasEmail && (
            <div className="field">
              <label htmlFor="email">Электронная почта</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
                required
              />
              {errors.email && (
                <small id="email-error" className="error-text">
                  {errors.email}
                </small>
              )}
            </div>
          )}
          {hasPassword && (
            <div className="field">
              <label htmlFor="password">{mode === "password" ? "Новый пароль" : "Пароль"}</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                aria-invalid={!!errors.password}
                aria-describedby="password-help"
                required
              />
              <small id="password-help" className={errors.password ? "error-text" : "muted"}>
                {errors.password || (mode !== "login" ? "От 10 до 128 символов." : "")}
              </small>
            </div>
          )}
          {mode === "login" && (
            <Link className="text-link forgot-link" href="/forgot">
              Забыли пароль?
            </Link>
          )}
          {message && (
            <p className="error-box" role="alert">
              {message}
              {mode === "login" && message.includes("Подтвердите почту") && (
                <>
                  {" "}
                  <Link className="text-link" href="/resend">
                    Запросить новое письмо
                  </Link>
                </>
              )}
            </p>
          )}
          <button
            type="submit"
            className="c-primary tm-access-submit"
            disabled={busy || !!configError}
          >
            {busy && <LoaderCircle className="spin" size={17} />}{" "}
            {busy ? "Подождите…" : copy.button}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>
      )}
      {!done && (
        <p className="auth-switch">
          {mode === "login" ? (
            <>
              Впервые здесь? <Link href="/signup">Создать аккаунт</Link>
            </>
          ) : mode === "signup" ? (
            <>
              Есть аккаунт? <Link href="/login">Войти</Link>
            </>
          ) : (
            <Link href="/login">Вернуться ко входу</Link>
          )}
          {mode === "confirm" && (
            <>
              {" "}
              · <Link href={recovery ? "/forgot" : "/resend"}>Новое письмо</Link>
            </>
          )}
        </p>
      )}
    </section>
  );
}
