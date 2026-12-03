"use client";
import { StatusScreen } from "@/components/status-screen";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <StatusScreen
      title="Не удалось открыть страницу"
      message="Проверьте соединение и попробуйте загрузить страницу снова."
    >
      <button type="button" className="c-primary" onClick={retry}>
        Повторить
      </button>
    </StatusScreen>
  );
}
