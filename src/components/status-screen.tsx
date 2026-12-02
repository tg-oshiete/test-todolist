import { Brand } from "./brand";
import { ThemeToggle } from "./theme";
export function StatusScreen({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <ThemeToggle />
        </div>
      </header>
      <main className="access-main">
        <section className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{message}</p>
          {children}
        </section>
      </main>
    </>
  );
}
