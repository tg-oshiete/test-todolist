import { calendarDay, changeSchema, PAGE_SIZE, querySchema, type Project } from "@/lib/model";
import { dbError, failure, identify, json, Problem, readPost } from "@/lib/server";
export const dynamic = "force-dynamic";
type Session = Awaited<ReturnType<typeof identify>>;
async function listProjects({ db, userId }: Session) {
  const projects: Project[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await db
      .from("projects")
      .select("id,name,updated_at")
      .eq("user_id", userId)
      .order("name")
      .order("id")
      .range(offset, offset + 199);
    dbError(error);
    projects.push(...(data ?? []));
    if (!data || data.length < 200) return projects;
  }
}
export async function GET(request: Request) {
  try {
    const session = await identify(true, request.headers.get("x-listok-account"));
    const q = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const today = calendarDay(q.zone);
    const [result, projects] = await Promise.all([
      session.db
        .rpc("list_tasks", {
          p_view: q.view,
          p_today: today,
          p_query: q.q,
          p_project: q.project,
          p_priority: q.priority,
          p_offset: q.offset,
        })
        .select(
          "id,title,description,priority,project_id,due_date,created_at,updated_at,completed_at",
        ),
      listProjects(session),
    ]);
    dbError(result.error);
    const rows = result.data ?? [];
    return json({
      tasks: rows.slice(0, PAGE_SIZE),
      hasMore: rows.length > PAGE_SIZE,
      projects,
      today,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const { db, userId } = await identify(true, request.headers.get("x-listok-account"));
    const input = changeSchema.parse(await readPost(request));
    if (input.op === "import") {
      const { data, error } = await db.rpc("import_legacy", { p_items: input.records });
      dbError(error);
      return json({ added: data ?? 0 });
    }
    if (input.op === "createTask" || input.op === "createProject") {
      const table = input.op === "createTask" ? "tasks" : "projects";
      const result =
        input.op === "createTask"
          ? await db.from("tasks").upsert(
              {
                id: input.id,
                user_id: userId,
                title: input.title,
                description: input.description,
                priority: input.priority,
                project_id: input.project_id,
                due_date: input.due_date,
              },
              { onConflict: "id", ignoreDuplicates: true },
            )
          : await db
              .from("projects")
              .upsert(
                { id: input.id, user_id: userId, name: input.name },
                { onConflict: "id", ignoreDuplicates: true },
              );
      dbError(result.error);
      const confirmed = await db
        .from(table)
        .select("id")
        .eq("user_id", userId)
        .eq("id", input.id)
        .maybeSingle();
      dbError(confirmed.error);
      if (!confirmed.data) throw new Problem(409, "Запись не найдена. Повторите создание.");
      return json({ id: input.id });
    }
    let mutation;
    switch (input.op) {
      case "editTask":
        mutation = db.from("tasks").update({
          title: input.title,
          description: input.description,
          project_id: input.project_id,
          priority: input.priority,
          due_date: input.due_date,
        });
        break;
      case "completeTask":
        mutation = db
          .from("tasks")
          .update({ completed_at: input.completed ? new Date().toISOString() : null });
        break;
      case "deleteTask":
        mutation = db.from("tasks").delete();
        break;
      case "renameProject":
        mutation = db.from("projects").update({ name: input.name });
        break;
      case "deleteProject":
        mutation = db.from("projects").delete();
        break;
    }
    const result = await mutation
      .eq("id", input.id)
      .eq("user_id", userId)
      .eq("updated_at", input.version)
      .select("id")
      .maybeSingle();
    dbError(result.error);
    if (!result.data)
      throw new Problem(
        409,
        "Запись изменилась или была удалена. Обновите список и откройте её снова.",
      );
    return json({ id: result.data.id });
  } catch (e) {
    return failure(e);
  }
}
