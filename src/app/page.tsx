import Link from "next/link";
import { CalendarDays, FolderOpen, Layers2 } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { PaperExample } from "@/components/paper-example";
export default function Home() {
  return (
    <div className="landing" id="top">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className="site-nav" aria-label="О продукте">
            <a href="#example">Пример списка</a>
            <a href="#features">Возможности</a>
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <Link className="login-link" href="/login">
              Войти
            </Link>
            <Button asChild size="sm">
              <Link href="/signup">Регистрация</Link>
            </Button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-copy">
              <p className="eyebrow">
                <span className="short-rule" />
                Личный планировщик задач
              </p>
              <h1>
                Дела на своих
                <br />
                <em>местах.</em>
              </h1>
              <p className="hero-description">
                Соберите задачи, сроки и небольшие проекты в одном месте. Спланируйте день и
                возвращайтесь к своему списку с любого устройства.
              </p>
              <div className="hero-actions">
                <Button asChild>
                  <Link href="/signup">Создать аккаунт</Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="#example">Открыть пример</a>
                </Button>
              </div>
            </div>
            <PaperExample />
          </div>
        </section>
        <section className="features" id="features">
          <div className="section-lead">
            <p className="eyebrow">
              <span className="short-rule" />
              Возможности
            </p>
            <h2>Порядок в повседневных делах</h2>
          </div>
          <div className="feature-grid">
            <article>
              <div className="feature-symbol">
                <Layers2 size={26} strokeWidth={1.5} />
              </div>
              <h3>Записать на ходу</h3>
              <p>Достаточно названия и клавиши Enter. Описание и детали можно добавить позже.</p>
            </article>
            <article>
              <div className="feature-symbol">
                <CalendarDays size={26} strokeWidth={1.5} />
              </div>
              <h3>Выбрать главное</h3>
              <p>
                Сроки и приоритеты помогают собрать план на сегодня и увидеть просроченные задачи.
              </p>
            </article>
            <article>
              <div className="feature-symbol">
                <FolderOpen size={26} strokeWidth={1.5} />
              </div>
              <h3>Собрать в проект</h3>
              <p>Храните связанные задачи рядом. Поиск найдёт нужную по названию или описанию.</p>
            </article>
          </div>
        </section>
      </main>
      <footer className="landing-foot">
        <Brand />
        <p>Личный планировщик задач</p>
        <Link className="text-link" href="/login">
          Войти в свой список
        </Link>
      </footer>
    </div>
  );
}
