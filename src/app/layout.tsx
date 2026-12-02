import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/pt-serif/400.css";
import "@fontsource/pt-serif/400-italic.css";
import "./globals.css";
import "./product.css";
export const metadata: Metadata = {
  title: { default: "Листок — личный планировщик задач", template: "%s · Листок" },
  description: "Личное пространство для задач, сроков и небольших проектов.",
};
const themeScript =
  "try{var t=localStorage.getItem('listok.theme');document.documentElement.dataset.theme=t==='dark'||t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{}";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
