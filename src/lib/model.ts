import { z } from "zod";

export const STORAGE_KEY = "test-todolist.tasks.v1";
export const PAGE_SIZE = 25;
export const views = {
  inbox: "Входящие",
  today: "Сегодня",
  upcoming: "Предстоящие",
  all: "Все задачи",
  done: "Выполненные",
  search: "Поиск",
} as const;
export type View = keyof typeof views;
export const priorities = { low: "Низкий", normal: "Обычный", high: "Высокий" } as const;
export type Priority = keyof typeof priorities;
const priority = z.enum(["low", "normal", "high"]);
const cleanText = z
  .string()
  .refine((value) => !value.includes("\0"), "Уберите нулевой символ из текста.");
function name(max: number, empty: string) {
  return z
    .string()
    .trim()
    .min(1, empty)
    .pipe(cleanText)
    .refine((value) => Array.from(value).length <= max, `Допустимо до ${max} символов.`);
}
export const titleSchema = name(200, "Введите название задачи.");
export const projectName = name(80, "Введите название проекта.");
export const fields = z.strictObject({
  title: titleSchema,
  description: cleanText.refine(
    (value) => Array.from(value).length <= 5000,
    "Допустимо до 5000 символов.",
  ),
  priority,
  project_id: z.uuid().nullable(),
  due_date: z.iso
    .date("Проверьте дату.")
    .refine((v) => !v.startsWith("0000"), "Проверьте год.")
    .nullable(),
});
export type TaskFields = z.infer<typeof fields>;
export type Task = TaskFields & {
  id: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};
export type Project = { id: string; name: string; updated_at: string };
export const legacyRecord = z.object({
  id: cleanText.refine((value) => !!value.trim(), "Нет идентификатора."),
  text: titleSchema,
  completed: z.boolean(),
});
export const legacyList = z.array(legacyRecord).superRefine((records, ctx) => {
  const ids = new Set<string>();
  records.forEach(({ id }, index) => {
    if (ids.has(id))
      ctx.addIssue({
        code: "custom",
        path: [index, "id"],
        message: "Идентификатор повторяется в файле.",
      });
    ids.add(id);
  });
});
export type LegacyRecord = z.infer<typeof legacyRecord>;
const identity = { id: z.uuid(), version: z.iso.datetime({ offset: true }) };
export const changeSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("createTask"), id: z.uuid(), ...fields.shape }),
  z.strictObject({ op: z.literal("editTask"), ...identity, ...fields.shape }),
  z.strictObject({ op: z.literal("completeTask"), ...identity, completed: z.boolean() }),
  z.strictObject({ op: z.literal("deleteTask"), ...identity }),
  z.strictObject({ op: z.literal("createProject"), id: z.uuid(), name: projectName }),
  z.strictObject({ op: z.literal("renameProject"), ...identity, name: projectName }),
  z.strictObject({ op: z.literal("deleteProject"), ...identity }),
  z.strictObject({ op: z.literal("import"), records: legacyList.min(1).max(100) }),
]);
export type Change = z.infer<typeof changeSchema>;
export const timeZoneCookie = "taskmanager-zone";
export const querySchema = z.strictObject({
  view: z.enum(["inbox", "today", "upcoming", "all", "done", "search"]).default("inbox"),
  q: cleanText
    .refine((value) => Array.from(value).length <= 200, "Сократите запрос до 200 символов.")
    .default(""),
  project: z.uuid().optional(),
  priority: priority.optional(),
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
  zone: z
    .string()
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("ru", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Неизвестный часовой пояс."),
});
export type Query = z.infer<typeof querySchema>;
export type TaskPage = { tasks: Task[]; projects: Project[]; hasMore: boolean; today: string };
export function calendarDay(timeZone: string, value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const component = (key: string) => parts.find((part) => part.type === key)!.value;
  return [component("year"), component("month"), component("day")].join("-");
}
export function displayDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  // Format the literal calendar date in a fixed zone. Travel cannot change its day.
  return new Intl.DateTimeFormat("ru-RU", { ...options, timeZone: "UTC" }).format(
    new Date(date + "T12:00:00Z"),
  );
}
export function taskGroups(tasks: Task[], view: View, today: string): Array<[string, Task[]]> {
  if (view === "today")
    return [
      ["Просроченные", tasks.filter((t) => t.due_date! < today)],
      ["На сегодня", tasks.filter((t) => t.due_date === today)],
    ];
  return [[view === "done" ? "Завершённые задачи" : "Задачи", tasks]];
}
export function fieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]),
  );
}
