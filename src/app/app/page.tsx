import { redirect } from "next/navigation";
import { ManagerScreen } from "@/components/taskmanager/screen";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (["view", "q", "project", "priority", "offset"].some((key) => key in params))
    redirect("/app/tasks");
  return (
    <ManagerScreen
      page="overview"
      notice={params.notice === "password" ? "Новый пароль сохранён." : undefined}
    />
  );
}
