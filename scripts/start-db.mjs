import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
console.log("Запускаем локальные PostgreSQL, Auth, REST и почту в Docker…");
const network = "listok-planner-v1-local";
const inspect = () =>
  spawnSync(
    "docker",
    [
      "network",
      "inspect",
      network,
      "--format",
      '{{index .Options "com.docker.network.bridge.host_binding_ipv4"}}',
    ],
    { encoding: "utf8" },
  );
if (inspect().status !== 0)
  execFileSync(
    "docker",
    ["network", "create", "-o", "com.docker.network.bridge.host_binding_ipv4=127.0.0.1", network],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
if (inspect().stdout.trim() !== "127.0.0.1")
  throw new Error("Сеть локального TaskManager должна быть привязана к 127.0.0.1.");
const cli = spawn(
  process.execPath,
  [join("node_modules", "supabase", "dist", "supabase.js"), "start", "--network-id", network],
  { stdio: ["ignore", "pipe", "pipe"] },
);
// CLI status includes local administrative credentials. Only emit known progress lines.
let hint = "Проверьте Docker, свободное место и порты 55420–55424.";
for (const stream of [cli.stdout, cli.stderr]) {
  const lines = createInterface({ input: stream });
  lines.on("line", (line) => {
    if (/^Applying migration [a-zA-Z0-9_]+\.sql\.{0,3}$/.test(line)) console.log(line);
    if (/address already in use|port is already allocated/i.test(line))
      hint = "Один из портов стенда занят.";
    if (/migration.*fail|error.*sqlstate/i.test(line))
      hint = "Не удалось применить локальную миграцию.";
    if (/unable to pull|failed to pull|toomanyrequests/i.test(line))
      hint = "Не удалось скачать образ контейнера.";
  });
}
cli.on("error", () => {
  console.error("Не удалось запустить Supabase CLI.");
  process.exitCode = 1;
});
cli.on("close", (code) => {
  if (code === 0)
    console.log("Локальный Supabase готов. Почта доступна на http://127.0.0.1:55424.");
  else {
    console.error("Локальный стенд не запущен. " + hint);
    process.exitCode = code || 1;
  }
});
