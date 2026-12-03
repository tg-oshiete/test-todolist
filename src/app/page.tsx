import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, FolderOpen, ListPlus } from "lucide-react";
import { ManagerBrand } from "@/components/taskmanager/brand";
import { ThemeToggle } from "@/components/theme";
import { TaskPreview } from "@/components/task-preview";
import { identify, Problem } from "@/lib/server";

function PublicHome() {
  return (
    <div className="tm-app tm-home">
      <header className="tm-access-header tm-home-header">
        <ManagerBrand href="/" />
        <nav className="tm-home-nav" aria-label="О продукте">
          <a href="#example">Пример списка</a>
          <a href="#features">Возможности</a>
        </nav>
        <div className="tm-home-actions">
          <ThemeToggle />
          <Link className="c-secondary" href="/login">
            Войти
          </Link>
        </div>
      </header>
      <main className="tm-home-main">
        <section className="tm-home-hero" aria-labelledby="home-title">
          <div className="tm-home-copy">
            <p className="tm-home-kicker">Личный планировщик задач</p>
            <h1 id="home-title">
              Дела на своих <span>местах.</span>
            </h1>
            <p className="tm-home-description">
              Соберите задачи, сроки и проекты в одном месте. Спланируйте день и возвращайтесь к
              своему списку с любого устройства.
            </p>
            <div className="tm-home-actions">
              <Link className="c-primary" href="/signup">
                Создать аккаунт <ArrowRight size={17} />
              </Link>
              <Link className="c-secondary" href="/app">
                Открыть задачи
              </Link>
            </div>
          </div>
          <TaskPreview />
        </section>
        <section id="features" className="tm-home-features" aria-labelledby="features-title">
          <h2 id="features-title">Возможности</h2>
          <div className="tm-feature-grid">
            {[
              {
                Icon: ListPlus,
                title: "Быстрый ввод",
                text: "Запишите задачу одной строкой. Описание и чек-лист можно добавить позже.",
              },
              {
                Icon: CalendarDays,
                title: "Сроки и напоминания",
                text: "Смотрите задачи на сегодня и выбирайте, о каких сроках напомнить.",
              },
              {
                Icon: FolderOpen,
                title: "Доски проектов",
                text: "Соберите связанные задачи на одной доске и следите за прогрессом проекта.",
              },
            ].map(({ Icon, title, text }) => (
              <article key={title} className="c-panel">
                <span className="c-project-symbol" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default async function Home() {
  try {
    await identify();
  } catch (e) {
    if (e instanceof Problem && (e.status === 401 || e.status === 503)) return <PublicHome />;
    throw e;
  }
  redirect("/app");
}
