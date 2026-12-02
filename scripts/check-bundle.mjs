import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dir = ".next/static";
if (!existsSync(dir)) throw new Error("Сначала выполните npm run build.");
function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((item) =>
    item.isDirectory() ? walk(join(path, item.name)) : [join(path, item.name)],
  );
}
const tracked = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);
const files = [...tracked.filter((path) => existsSync(path)), ...walk(dir)].filter((path) =>
  /\.(?:[cm]?[jt]sx?|css|html|json|map|sql|md|toml|ya?ml|example)$/.test(path),
);
for (const path of files) {
  const source = readFileSync(path, "utf8");
  const secretKey = /\bsb_secret_[A-Za-z0-9_-]{20,}/.test(source);
  const adminJwt = [
    ...source.matchAll(/\beyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g),
  ].some((match) => {
    try {
      return JSON.parse(Buffer.from(match[1], "base64url").toString()).role === "service_role";
    } catch {
      return false;
    }
  });
  if (secretKey || adminJwt) throw new Error("Обнаружен формат привилегированного ключа в " + path);
}
console.log(
  "Проверены исходники и публичная сборка на форматы Supabase secret и service_role JWT.",
);
