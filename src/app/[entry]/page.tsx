import { notFound } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ entry: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { entry } = await params;
  if (entry !== "login" && entry !== "signup" && entry !== "forgot" && entry !== "resend")
    notFound();
  const notice = (await searchParams).notice;
  return (
    <AuthScreen
      mode={entry}
      notice={
        notice === "logout"
          ? "Вы вышли из аккаунта."
          : notice === "session"
            ? "Для продолжения войдите в аккаунт."
            : undefined
      }
    />
  );
}
