import { redirect } from "next/navigation";

export default async function PreviousWorkspace({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  if (path[0] === "tasks" || path[0] === "projects") redirect("/app/" + path[0]);
  redirect("/app");
}
