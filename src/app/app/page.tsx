import { Protected } from "@/components/protected";
import { Workspace } from "@/components/workspace";
export const dynamic = "force-dynamic";
export const metadata = { title: "Мои задачи" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  return (
    <Protected>
      {(email, userId) => (
        <Workspace
          email={email}
          userId={userId}
          initialNotice={notice === "password" ? "Новый пароль сохранён." : ""}
        />
      )}
    </Protected>
  );
}
