import "server-only";
import { z } from "zod";
import type { Tables } from "@/lib/database.types";
import { calendarDay } from "@/lib/model";
import { dbError, identify, Problem } from "@/lib/server";
import {
  checklistItem,
  comment,
  updateTask,
  type ManagerData,
  type ManagerProject,
  type ManagerTask,
  type Mutation,
  type Delta,
  type TaskInput,
} from "./model";

type Session = Awaited<ReturnType<typeof identify>>;
function projectRow(p: Tables<"projects">): ManagerProject {
  return {
    id: p.id,
    createdAt: p.created_at,
    name: p.name,
    description: p.description,
    due: p.due_date,
    version: p.updated_at,
  };
}
function taskRow(t: Tables<"tasks">): ManagerTask {
  const stage = t.stage === "review" || t.stage === "progress" ? t.stage : "todo";
  return {
    id: t.id,
    createdAt: t.created_at,
    title: t.title,
    description: t.description,
    project: t.project_id,
    priority: t.priority,
    due: t.due_date,
    status: t.completed_at ? "done" : stage,
    tag: t.tag,
    checklist: z.array(checklistItem).parse(t.checklist),
    comments: z.array(comment).parse(t.comments),
    version: t.updated_at,
  };
}
async function allRows<T>(
  read: (
    offset: number,
    end: number,
  ) => PromiseLike<{ data: T[] | null; error: { code?: string } | null }>,
) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await read(offset, offset + 199);
    dbError(error);
    rows.push(...(data ?? []));
    if (!data || data.length < 200) return rows;
  }
}
export async function readManager(
  { db, userId, email }: Session,
  zone: string,
): Promise<ManagerData> {
  const [tasks, projects] = await Promise.all([
    allRows((a, b) =>
      db.from("tasks").select("*").eq("user_id", userId).order("task_number").range(a, b),
    ),
    allRows((a, b) =>
      db.from("projects").select("*").eq("user_id", userId).order("name").order("id").range(a, b),
    ),
  ]);
  return {
    profileName: email || "Мой профиль",
    today: calendarDay(zone),
    zone,
    currentUser: userId,
    tasks: tasks.map(taskRow),
    projects: projects.map(projectRow),
  };
}
function dbFields(f: TaskInput, previous?: Tables<"tasks">) {
  if (f.project && !z.uuid().safeParse(f.project).success)
    throw new Problem(422, "Выберите доступный проект.");
  return {
    title: f.title,
    description: f.description,
    priority: f.priority,
    project_id: f.project,
    due_date: f.due,
    tag: f.tag,
    stage: f.status === "done" ? (previous?.stage ?? "todo") : f.status,
    completed_at: f.status === "done" ? (previous?.completed_at ?? new Date().toISOString()) : null,
  };
}
const conflict = () =>
  new Problem(409, "Запись изменилась или была удалена. Обновите данные и откройте её снова.");
export async function writeManager({ db, userId }: Session, input: Mutation): Promise<Delta> {
  z.uuid().parse(input.id);
  if (input.op === "createProject" || input.op === "editProject" || input.op === "deleteProject") {
    const table = db.from("projects");
    if (input.op === "deleteProject") {
      const result = await table
        .delete()
        .eq("id", input.id)
        .eq("user_id", userId)
        .eq("updated_at", input.version)
        .select("id")
        .maybeSingle();
      dbError(result.error);
      if (!result.data) throw conflict();
      return { deletedProject: input.id };
    }
    const values = {
      name: input.fields.name,
      description: input.fields.description,
      due_date: input.fields.due,
    };
    if (input.op === "createProject") {
      const insertion = await table.upsert(
        { ...values, id: input.id, user_id: userId },
        { onConflict: "id", ignoreDuplicates: true },
      );
      dbError(insertion.error);
    }
    const query =
      input.op === "createProject"
        ? table.select("*")
        : table.update(values).eq("updated_at", input.version).select("*");
    const result = await query.eq("user_id", userId).eq("id", input.id).maybeSingle();
    dbError(result.error);
    if (!result.data) throw conflict();
    return { project: projectRow(result.data) };
  }
  const table = db.from("tasks");
  if (input.op === "deleteTask") {
    const result = await table
      .delete()
      .eq("id", input.id)
      .eq("user_id", userId)
      .eq("updated_at", input.version)
      .select("id")
      .maybeSingle();
    dbError(result.error);
    if (!result.data) throw conflict();
    return { deletedTask: input.id };
  }
  if (input.op === "createTask") {
    const inserted = await table.upsert(
      { id: input.id, user_id: userId, ...dbFields(input.fields) },
      { onConflict: "id", ignoreDuplicates: true },
    );
    dbError(inserted.error);
  }
  const old = await table.select("*").eq("user_id", userId).eq("id", input.id).maybeSingle();
  dbError(old.error);
  if (!old.data) throw conflict();
  const task = taskRow(old.data);
  if (
    input.op === "createTask" ||
    (input.op === "comment" && task.comments.some((c) => c.id === input.commentId)) ||
    (input.op === "addCheck" && task.checklist.some((c) => c.id === input.itemId))
  )
    return { task };
  if (input.op === "editCheck") {
    const item = task.checklist.find((item) => item.id === input.itemId);
    if (!item) throw conflict();
    if (item.label === input.label) return { task };
  }
  if (input.op === "editComment" && !task.comments.some((note) => note.id === input.commentId))
    throw conflict();
  const next = updateTask(task, input, userId, new Date().toISOString());
  const result = await table
    .update({
      ...dbFields(next, old.data),
      checklist: next.checklist,
      comments: next.comments,
    })
    .eq("user_id", userId)
    .eq("id", input.id)
    .eq("updated_at", input.version)
    .select("*")
    .maybeSingle();
  dbError(result.error);
  if (!result.data) throw conflict();
  return { task: taskRow(result.data) };
}
