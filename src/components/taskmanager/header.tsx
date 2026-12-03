"use client";
import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { ManagerBrand } from "./brand";
import { ThemeToggle } from "@/components/theme";
import { errorText, signOut } from "@/lib/http";
import { Popover } from "./elements";
import { Notifications } from "./notifications";
import { useBoard } from "./provider";

export function Header({ page }: { page: string }) {
  const { data } = useBoard();
  const [logoutError, setLogoutError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const active = page === "task" ? "tasks" : page === "project" ? "projects" : page;

  async function logout() {
    setLeaving(true);
    setLogoutError("");
    try {
      await signOut(data.currentUser);
    } catch (e) {
      setLogoutError(errorText(e));
      setLeaving(false);
    }
  }

  return (
    <>
      <header className="c-header">
        <div className="c-header-left">
          <ManagerBrand href="/app" />
        </div>
        <nav className="c-nav" aria-label="Основная навигация">
          {[
            ["overview", "Обзор", "/app"],
            ["tasks", "Задачи", "/app/tasks"],
            ["projects", "Проекты", "/app/projects"],
          ].map(([key, title, href]) => (
            <Link
              className="c-nav-link"
              aria-current={active === key ? "page" : undefined}
              key={key}
              href={href}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="c-header-right">
          <Link
            className="c-icon-button"
            aria-label="Глобальный поиск"
            title="Поиск задач"
            href="/app/tasks?search=1"
            onClick={() => document.getElementById("task-search")?.focus()}
          >
            <Search size={21} />
          </Link>
          <Notifications />
          <ThemeToggle />
          <Popover
            className="c-profile"
            label="Меню профиля"
            trigger={
              <span className="tm-avatar">
                {data.profileName.slice(0, 2).toLocaleUpperCase("ru")}
              </span>
            }
          >
            <strong>{data.profileName}</strong>
            <button type="button" disabled={leaving} onClick={logout}>
              {leaving ? "Выходим…" : "Выйти"}
            </button>
          </Popover>
        </div>
      </header>
      {logoutError && (
        <p role="alert" className="tm-form-error">
          {logoutError}
        </p>
      )}
    </>
  );
}
