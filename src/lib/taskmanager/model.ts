import { z } from "zod";
import { fields, projectName, titleSchema, type Priority } from "@/lib/model";

export const statusLabels = {
  todo: "К выполнению",
  progress: "В работе",
  review: "На проверке",
  done: "Готово",
} as const;
export type Status = keyof typeof statusLabels;
export const priorityLabels: Record<Priority, string> = {
  high: "Высокий",
  normal: "Средний",
  low: "Низкий",
};
const id = z.string().min(1).max(100);
const status = z.enum(["todo", "progress", "review", "done"]);
const shortText = z
  .string()
  .trim()
  .max(200)
  .refine((value) => !value.includes("\0"));
export const taskInput = z.strictObject({
  title: titleSchema,
  description: fields.shape.description,
  priority: fields.shape.priority,
  due: fields.shape.due_date,
  project: id.nullable(),
  status,
  tag: shortText,
});
// Older open forms may still submit the retired field.
const submittedTask = taskInput
  .extend({ acceptance: fields.shape.description.optional() })
  .transform((value): TaskInput => {
    delete value.acceptance;
    return value;
  });
export const projectInput = z.strictObject({
  name: projectName,
  description: fields.shape.description,
  due: fields.shape.due_date,
});
export const checklistItem = z.object({ id, label: titleSchema, done: z.boolean() });
export const comment = z.object({
  id,
  author: id,
  time: z.iso.datetime({ offset: true }),
  text: z
    .string()
    .trim()
    .min(1, "Введите текст заметки.")
    .max(5000, "Допустимо до 5000 символов.")
    .refine((v) => !v.includes("\0")),
});
const identity = { id, version: z.iso.datetime({ offset: true }) };
export const mutation = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("createTask"), id: z.uuid(), fields: submittedTask }),
  z.strictObject({ op: z.literal("editTask"), ...identity, fields: submittedTask }),
  z.strictObject({ op: z.literal("status"), ...identity, status }),
  z.strictObject({ op: z.literal("priority"), ...identity, priority: taskInput.shape.priority }),
  z.strictObject({ op: z.literal("due"), ...identity, due: taskInput.shape.due }),
  z.strictObject({
    op: z.literal("description"),
    ...identity,
    description: taskInput.shape.description,
  }),
  z.strictObject({
    op: z.literal("editComment"),
    ...identity,
    commentId: id,
    text: comment.shape.text,
  }),
  z.strictObject({ op: z.literal("addCheck"), ...identity, itemId: z.uuid(), label: titleSchema }),
  z.strictObject({
    op: z.literal("editCheck"),
    ...identity,
    itemId: id,
    label: checklistItem.shape.label,
  }),
  z.strictObject({ op: z.literal("toggleCheck"), ...identity, itemId: id, done: z.boolean() }),
  z.strictObject({
    op: z.literal("comment"),
    ...identity,
    commentId: z.uuid(),
    text: comment.shape.text,
  }),
  z.strictObject({ op: z.literal("deleteTask"), ...identity }),
  z.strictObject({ op: z.literal("createProject"), id: z.uuid(), fields: projectInput }),
  z.strictObject({ op: z.literal("editProject"), ...identity, fields: projectInput }),
  z.strictObject({ op: z.literal("deleteProject"), ...identity }),
]);
export type Mutation = z.infer<typeof mutation>;
export type TaskEdit = Extract<
  Mutation,
  {
    op:
      | "editTask"
      | "status"
      | "priority"
      | "due"
      | "addCheck"
      | "editCheck"
      | "toggleCheck"
      | "comment"
      | "description"
      | "editComment";
  }
>;
export type TaskInput = z.infer<typeof taskInput>;
export type ProjectInput = z.infer<typeof projectInput>;
export type ManagerProject = ProjectInput & {
  id: string;
  createdAt: string;
  version: string;
};
export type ManagerTask = TaskInput & {
  id: string;
  createdAt: string;
  version: string;
  checklist: z.infer<typeof checklistItem>[];
  comments: z.infer<typeof comment>[];
};
export type ManagerData = {
  profileName: string;
  today: string;
  zone: string;
  currentUser: string;
  projects: ManagerProject[];
  tasks: ManagerTask[];
};
export type Delta =
  | { task: ManagerTask }
  | { project: ManagerProject }
  | { deletedTask: string }
  | { deletedProject: string };

export function updateTask(
  task: ManagerTask,
  change: TaskEdit,
  user: string,
  time: string,
): ManagerTask {
  switch (change.op) {
    case "editTask":
      return { ...task, ...change.fields };
    case "status":
      return { ...task, status: change.status };
    case "priority":
      return { ...task, priority: change.priority };
    case "due":
      return { ...task, due: change.due };
    case "description":
      return { ...task, description: change.description };
    case "editComment":
      return {
        ...task,
        comments: task.comments.map((note) =>
          note.id === change.commentId ? { ...note, text: change.text } : note,
        ),
      };
    case "addCheck":
      return {
        ...task,
        checklist: [...task.checklist, { id: change.itemId, label: change.label, done: false }],
      };
    case "editCheck":
    case "toggleCheck": {
      const fields = change.op === "editCheck" ? { label: change.label } : { done: change.done };
      return {
        ...task,
        checklist: task.checklist.map((item) =>
          item.id === change.itemId ? { ...item, ...fields } : item,
        ),
      };
    }
    case "comment":
      return {
        ...task,
        comments: [
          ...task.comments,
          { id: change.commentId, author: user, time, text: change.text },
        ],
      };
  }
}
function replace<T extends { id: string }>(items: T[], item: T) {
  return items.some((x) => x.id === item.id)
    ? items.map((x) => (x.id === item.id ? item : x))
    : [...items, item];
}
export function applyDelta(data: ManagerData, change: Delta): ManagerData {
  if ("task" in change) return { ...data, tasks: replace(data.tasks, change.task) };
  if ("project" in change) return { ...data, projects: replace(data.projects, change.project) };
  if ("deletedTask" in change)
    return { ...data, tasks: data.tasks.filter((t) => t.id !== change.deletedTask) };
  return {
    ...data,
    projects: data.projects.filter((p) => p.id !== change.deletedProject),
    tasks: data.tasks.map((t) =>
      t.project === change.deletedProject ? { ...t, project: null } : t,
    ),
  };
}
export function progress(tasks: ManagerTask[]) {
  const done = tasks.filter((t) => t.status === "done").length;
  return {
    done,
    total: tasks.length,
    percent: tasks.length ? Math.round((done * 100) / tasks.length) : 0,
  };
}
export function isLate(t: ManagerTask, today: string) {
  return t.status !== "done" && !!t.due && t.due < today;
}
export function tasksByDeadline(tasks: ManagerTask[], today: string) {
  return {
    today: tasks.filter((task) => task.status !== "done" && task.due === today),
    overdue: tasks
      .filter((task) => isLate(task, today))
      .sort((a, b) => a.due!.localeCompare(b.due!)),
  };
}
const months = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
export function shortDate(value: string | null) {
  if (!value) return "Без срока";
  const [, month, day] = value.split("-");
  return Number(day) + " " + months[Number(month) - 1];
}
export function longDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(value + "T12:00:00Z"))
    .replace(/\s*г\.$/, "");
}
