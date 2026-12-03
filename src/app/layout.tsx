import type { Metadata } from "next";
import { timeZoneCookie } from "@/lib/model";
import "./globals.css";
import "./product.css";
import "./taskmanager.css";
export const metadata: Metadata = {
  title: { default: "TaskManager — личный планировщик задач", template: "%s · TaskManager" },
  description: "Личный планировщик задач, сроков и проектов.",
};
const preferencesScript = `
  try {
    let theme;
    try { theme = localStorage.getItem("listok.theme"); } catch {}
    const dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } catch {}
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const entry = "${timeZoneCookie}=" + encodeURIComponent(zone);
    if (!document.cookie.split("; ").includes(entry))
      document.cookie = entry + "; Path=/; Max-Age=31536000; SameSite=Lax";
  } catch {}
`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
