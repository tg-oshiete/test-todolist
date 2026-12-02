"use client";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <StatusScreen
      title="Не удалось открыть страницу"
      message="Проверьте соединение и попробуйте загрузить страницу снова."
    >
      <Button onClick={reset}>Повторить</Button>
    </StatusScreen>
  );
}
