import Link from "next/link";
import { redirect } from "next/navigation";
import { identify, Problem } from "@/lib/server";
import { StatusScreen } from "./status-screen";
export async function Protected({
  children,
}: {
  children: (email: string, userId: string) => React.ReactNode;
}) {
  let session;
  try {
    session = await identify();
  } catch (e) {
    if (e instanceof Problem && e.status === 401) redirect("/login?notice=session");
    return (
      <StatusScreen
        title="Список пока недоступен"
        message={
          e instanceof Problem
            ? e.message
            : "Не удалось связаться с сервисом. Обновите страницу через минуту."
        }
      >
        <Link className="text-link" href="/">
          На главную
        </Link>
      </StatusScreen>
    );
  }
  return children(session.email, session.userId);
}
