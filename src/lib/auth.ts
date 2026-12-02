import { z } from "zod";
export const authModes = [
  "login",
  "signup",
  "forgot",
  "resend",
  "password",
  "confirm",
  "logout",
] as const;
export type AuthMode = (typeof authModes)[number];
const email = z.email("Введите корректный email.").max(254).trim();
const password = z
  .string()
  .min(10, "Введите не менее 10 символов.")
  .max(128, "Допустимо до 128 символов.");
export const authSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("signup"), email, password }),
  z.strictObject({
    mode: z.literal("login"),
    email,
    password: z.string().min(1, "Введите пароль.").max(1024, "Слишком длинный пароль."),
  }),
  z.strictObject({ mode: z.literal("forgot"), email }),
  z.strictObject({ mode: z.literal("resend"), email }),
  z.strictObject({ mode: z.literal("password"), password }),
  z.strictObject({
    mode: z.literal("confirm"),
    token_hash: z.string().min(1).max(1024),
    type: z.enum(["signup", "recovery"]),
  }),
  z.strictObject({ mode: z.literal("logout") }),
]);
export type AuthInput = z.infer<typeof authSchema>;
