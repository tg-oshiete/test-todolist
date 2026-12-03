import { notFound } from "next/navigation";
import { ManagerScreen } from "./screen";
export async function ManagerPage({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ search?: string }>;
}) {
  const { path = [] } = await params;
  if (path.length > 2 || (path.length > 0 && !["projects", "tasks"].includes(path[0]))) notFound();
  const page =
    path[0] === "projects"
      ? path.length === 2
        ? "project"
        : "projects"
      : path[0] === "tasks"
        ? path.length === 2
          ? "task"
          : "tasks"
        : "overview";
  return (
    <ManagerScreen
      key={path.join("/")}
      page={page}
      id={path[1]}
      focusSearch={(await searchParams).search === "1"}
    />
  );
}
