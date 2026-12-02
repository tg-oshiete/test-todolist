export function settings() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const origin = process.env.APP_URL;
  if (!url || !key || !origin) return null;
  try {
    const valid = (u: URL) =>
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname === "/" &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)));
    if (!valid(new URL(url)) || !valid(new URL(origin))) return null;
    // The local CLI can also supply its legacy public anon JWT.
    const anon = key.split(".")[1];
    if (
      !key.startsWith("sb_publishable_") &&
      (!anon || JSON.parse(Buffer.from(anon, "base64url").toString()).role !== "anon")
    )
      return null;
    return { url, key, origin: new URL(origin).origin };
  } catch {
    return null;
  }
}
export const configMessage =
  "Сервис пока не подключён к базе данных. Для запуска укажите настройки Supabase и адрес приложения.";
