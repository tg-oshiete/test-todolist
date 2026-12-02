import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
export default function NotFound() {
  return (
    <StatusScreen
      title="Страница не найдена"
      message="Проверьте адрес или вернитесь к своему списку."
    >
      <Link className="text-link" href="/app">
        Открыть задачи
      </Link>
    </StatusScreen>
  );
}
