"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Archive,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  FolderClosed,
  Inbox,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import {
  calendarDay,
  displayDate,
  PAGE_SIZE,
  priorities,
  taskGroups,
  views,
  type Change,
  type Project,
  type Task,
  type TaskPage,
  type View,
} from "@/lib/model";
import { errorText, postJson, requestJson, RequestError } from "@/lib/http";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { ProjectEditor, TaskEditor } from "./edit-dialogs";
import { ImportDialog } from "./import-dialog";
import { QuickAdd, type SaveChange } from "./quick-add";
import { TaskRow } from "./task-row";

const navIcons = {
  inbox: Inbox,
  today: CalendarDays,
  upcoming: CalendarRange,
  all: ListTodo,
  done: CheckCheck,
};
const descriptions: Record<View, string> = {
  inbox: "Здесь собираются активные задачи без проекта.",
  today: "Задачи на текущий день и пропущенные сроки.",
  upcoming: "Активные задачи на будущие даты.",
  all: "Все активные задачи, в том числе без срока.",
  done: "Завершённые дела можно вернуть в работу.",
  search: "Совпадения в названиях и описаниях активных и выполненных задач.",
};
const emptyMessages: Record<View, [string, string]> = {
  inbox: ["Входящие пусты", "Запишите первое дело в поле выше. Детали можно добавить позже."],
  today: ["На сегодня всё", "Здесь появятся задачи на сегодня и задачи с пропущенным сроком."],
  upcoming: [
    "Пока нет планов",
    "Назначьте задаче будущую дату или добавьте здесь задачу на завтра.",
  ],
  all: ["Пока нет задач", "Добавьте первую задачу. Проект, описание и срок можно выбрать позже."],
  done: ["Пока нет выполненных задач", "Отметьте задачу галочкой, и она появится здесь."],
  search: ["Ничего не найдено", "Попробуйте другое слово или измените фильтры."],
};
const notices: Record<Change["op"], string> = {
  createTask: "Задача добавлена.",
  editTask: "Изменения сохранены.",
  completeTask: "Статус задачи обновлён.",
  deleteTask: "Задача удалена.",
  createProject: "Проект создан.",
  renameProject: "Проект переименован.",
  deleteProject: "Проект удалён. Его задачи сохранены.",
  import: "Перенос подтверждён.",
};
type DialogState =
  | { kind: "task"; task: Task }
  | { kind: "project"; project?: Project }
  | { kind: "import" }
  | { kind: "nav" }
  | null;
type Result = { key: string; page?: TaskPage; today?: string; error?: string; status?: number };
function go(params: URLSearchParams, replace = false) {
  const url = "/app" + (params.size ? "?" + params.toString() : "");
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
function tomorrow(today: string) {
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);
  function submit(e: FormEvent) {
    e.preventDefault();
    onSearch(text.trim());
  }
  return (
    <form className="search-box" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="task-search">
        Поиск по всем задачам
      </label>
      <Search size={16} aria-hidden="true" />
      <input
        id="task-search"
        placeholder="Поиск задач"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
      />
      <Button size="sm" variant="ghost" type="submit">
        Найти
      </Button>
    </form>
  );
}
export function EmptyArt() {
  return (
    <div className="empty-art" aria-hidden="true">
      <div className="empty-paper back" />
      <div className="empty-paper front">
        <i />
        <i />
        <i />
      </div>
      <span>✓</span>
    </div>
  );
}
export function Workspace({
  email,
  userId,
  initialNotice,
}: {
  email: string;
  userId: string;
  initialNotice: string;
}) {
  const params = useSearchParams();
  const rawView = params.get("view") ?? "inbox";
  const view: View = Object.hasOwn(views, rawView) ? (rawView as View) : "inbox";
  const project = params.get("project") ?? "";
  const priority = params.get("priority") ?? "";
  const q = params.get("q") ?? "";
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result>({ key: "" });
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState(initialNotice);
  const [signedOut, setSignedOut] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [filters, setFilters] = useState(Boolean(priority || project));
  const heading = useRef<HTMLHeadingElement>(null);
  const requestParams = new URLSearchParams({ view, q, offset: String(offset) });
  if (project) requestParams.set("project", project);
  if (priority) requestParams.set("priority", priority);
  const query = requestParams.toString();
  const key = query + "|" + revision;
  useEffect(() => {
    const controller = new AbortController();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    requestJson<TaskPage>("/api/workspace?" + query + "&zone=" + encodeURIComponent(zone), {
      signal: controller.signal,
      headers: { "X-Listok-Account": userId },
    })
      .then((page) => {
        if (controller.signal.aborted) return;
        if (!page.tasks.length && offset > 0) {
          const prev = new URLSearchParams(window.location.search);
          prev.set("offset", String(Math.max(0, offset - PAGE_SIZE)));
          go(prev, true);
          return;
        }
        setResult({ key, page, today: page.today });
        setSignedOut(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          const status = e instanceof RequestError ? e.status : 0;
          setResult((prev) => ({
            ...prev,
            page: status === 401 || status === 412 ? undefined : prev.page,
            key,
            error: errorText(e),
            status,
          }));
        }
      });
    return () => controller.abort();
  }, [query, key, offset, userId]);
  useEffect(() => {
    let zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
      day = calendarDay(zone);
    const check = () => {
      const currentZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const current = calendarDay(currentZone);
      if (day !== current || zone !== currentZone) {
        day = current;
        zone = currentZone;
        setRevision((n) => n + 1);
      }
    };
    const visible = () => {
      if (document.visibilityState === "visible") {
        check();
        setRevision((n) => n + 1);
      }
    };
    const interval = setInterval(check, 30000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  const page = result.page;
  const projects = page?.projects ?? [];
  const selected = projects.find((p) => p.id === project);
  const projectView = view === "all" && !!selected;
  const title = projectView ? selected.name : views[view];
  const loading = result.key !== key;
  const failed = !loading && !!result.error;
  const filtered = !!priority || !!q || (!!project && !projectView);
  const today = result.today;
  const save: SaveChange = async (change) => {
    setNotice("");
    try {
      const reply = await postJson<{ added?: number }>("/api/workspace", change, {
        "X-Listok-Account": userId,
      });
      setSignedOut(false);
      setNotice(notices[change.op]);
      setRevision((n) => n + 1);
      return reply;
    } catch (e) {
      if (e instanceof RequestError && (e.status === 401 || e.status === 412)) {
        setSignedOut(true);
        setResult((prev) => ({ ...prev, page: undefined, error: e.message, status: e.status }));
      }
      if (e instanceof RequestError && e.status === 409) setRevision((n) => n + 1);
      throw e;
    }
  };
  function navigate(next: View, id?: string) {
    const query = new URLSearchParams({ view: next });
    if (id) query.set("project", id);
    go(query);
    setDialog(null);
    setFilters(false);
    setNotice("");
    requestAnimationFrame(() => heading.current?.focus());
  }
  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    next.delete("offset");
    next.delete("notice");
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    go(next);
  }
  function search(text: string) {
    if (text) update({ q: text, view: "search", project: "", priority: "" });
    else update({ q: "", view: "all" });
  }
  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await postJson("/api/auth", { mode: "logout" }, { "X-Listok-Account": userId });
      window.location.replace("/login?notice=logout");
    } catch (e) {
      setNotice(errorText(e));
      setLogoutBusy(false);
    }
  }
  const nav = (
    <>
      <div className="side-content">
        <div className="nav-caption">Мои задачи</div>
        <nav aria-label="Разделы задач" className="nav-list">
          {(Object.keys(navIcons) as Array<keyof typeof navIcons>).map((v) => {
            const Icon = navIcons[v];
            return (
              <button
                key={v}
                aria-current={view === v && !projectView ? "page" : undefined}
                onClick={() => navigate(v)}
              >
                <Icon size={18} />
                {views[v]}
              </button>
            );
          })}
        </nav>
        <div className="nav-project-head">
          <h2 className="nav-caption">Проекты</h2>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Создать проект"
            title="Создать проект"
            onClick={() => setDialog({ kind: "project" })}
          >
            <Plus size={18} />
          </Button>
        </div>
        <nav aria-label="Мои проекты" className="nav-list">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => navigate("all", p.id)}
              aria-current={projectView && project === p.id ? "page" : undefined}
            >
              <FolderClosed size={17} />
              <span>{p.name}</span>
            </button>
          ))}
        </nav>
        {!projects.length && (
          <button className="first-project" onClick={() => setDialog({ kind: "project" })}>
            Добавить первый проект
          </button>
        )}
      </div>
      <div className="side-foot">
        <button onClick={() => setDialog({ kind: "import" })}>
          <Upload size={17} />
          Перенести старый список
        </button>
        <button disabled={logoutBusy} onClick={logout}>
          <LogOut size={17} />
          {logoutBusy ? "Выходим…" : "Выйти"}
        </button>
      </div>
    </>
  );
  return (
    <div className="work-shell">
      <a className="skip-link" href="#workspace-title">
        К списку задач
      </a>
      <header className="work-top">
        <div className="work-brand">
          <Button
            className="mobile-menu"
            size="icon"
            variant="ghost"
            aria-label="Открыть навигацию"
            onClick={() => setDialog({ kind: "nav" })}
          >
            <Menu size={21} />
          </Button>
          <Brand />
          <span className="space-name">Личное пространство</span>
        </div>
        <div className="work-account">
          <ThemeToggle />
          <span className="account-email">{email}</span>
          <span className="avatar" aria-label={"Аккаунт " + email}>
            {email.slice(0, 1).toLocaleUpperCase("ru")}
          </span>
        </div>
      </header>
      <div className="work-grid">
        <aside className="sidebar">{nav}</aside>
        <main className="workspace-main">
          <div className="work-path">
            <Archive size={15} />
            Мои задачи<span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="workspace-heading">
            <div>
              <p className="eyebrow">
                {today
                  ? displayDate(today, { weekday: "long", day: "numeric", month: "long" })
                  : "Личный планировщик"}
              </p>
              <h1 id="workspace-title" ref={heading} tabIndex={-1}>
                {title}
              </h1>
            </div>
            {projectView && (
              <Button
                variant="outline"
                aria-label="Настройки проекта"
                onClick={() => setDialog({ kind: "project", project: selected })}
              >
                <Settings2 size={17} />
                <span>Настройки проекта</span>
              </Button>
            )}
          </div>
          <p className="view-description">
            {projectView ? "Активные задачи этого проекта." : descriptions[view]}
          </p>
          <div className="work-tools">
            <SearchBox key={q} value={q} onSearch={search} />
            <Button variant="outline" aria-expanded={filters} onClick={() => setFilters(!filters)}>
              <SlidersHorizontal size={16} />
              Фильтры
              {(priority || project) && (
                <span className="filter-dot" aria-label="Применены фильтры" />
              )}
            </Button>
          </div>
          {filters && (
            <div className="filter-bar">
              <label className="field">
                Проект
                <select
                  value={project}
                  onChange={(e) =>
                    update({
                      project: e.target.value,
                      view: view === "inbox" && e.target.value ? "all" : view,
                    })
                  }
                >
                  <option value="">Все проекты</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Приоритет
                <select value={priority} onChange={(e) => update({ priority: e.target.value })}>
                  <option value="">Любой приоритет</option>
                  {Object.entries(priorities).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => update({ priority: "", project: "" })}
              >
                Сбросить
              </Button>
            </div>
          )}
          {view !== "done" && view !== "search" && today && (
            <QuickAdd
              save={save}
              project={project || null}
              date={view === "today" ? today : view === "upcoming" ? tomorrow(today) : null}
            />
          )}
          {view === "search" && q && (
            <p className="search-query">
              Запрос «{q}»{" "}
              <Button
                size="icon"
                variant="ghost"
                aria-label="Очистить поиск"
                onClick={() => navigate("all")}
              >
                <X size={15} />
              </Button>
            </p>
          )}
          <div className="work-feedback" aria-live="polite">
            {notice}
          </div>
          {(signedOut || result.status === 401 || result.status === 412) && (
            <div className="error-box">
              Для продолжения{" "}
              <a className="text-link" href="/login" target="_blank" rel="noreferrer">
                войдите в новой вкладке
              </a>{" "}
              в прежний аккаунт и повторите действие здесь.{" "}
              <a className="text-link" href="/app" target="_blank" rel="noreferrer">
                Открыть список текущего аккаунта
              </a>
            </div>
          )}
          <section className="task-section" aria-label="Список задач" aria-busy={loading}>
            {loading ? (
              <p className="list-state" role="status">
                Загружаем задачи…
              </p>
            ) : failed ? (
              <div className="list-state">
                <p className="error-text" role="alert">
                  {result.error}
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSignedOut(false);
                    setRevision((n) => n + 1);
                  }}
                >
                  <RefreshCw size={16} />
                  Повторить загрузку
                </Button>
              </div>
            ) : page && !page.tasks.length ? (
              <div className="empty-list">
                <EmptyArt />
                <h2>{filtered ? "Ничего не найдено" : emptyMessages[view][0]}</h2>
                <p>{filtered ? "Измените запрос или сбросьте фильтры." : emptyMessages[view][1]}</p>
                {filtered && (
                  <Button variant="outline" size="sm" onClick={() => navigate("all")}>
                    Сбросить поиск и фильтры
                  </Button>
                )}
              </div>
            ) : (
              page &&
              taskGroups(page.tasks, view, page.today)
                .filter(([, tasks]) => tasks.length)
                .map(([label, tasks]) => (
                  <div key={label} className="task-group">
                    <h2 className={label === "Просроченные" ? "past-date" : ""}>{label}</h2>
                    <ul>
                      {tasks.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          today={page.today}
                          project={projects.find((p) => p.id === task.project_id)}
                          save={save}
                          edit={() => setDialog({ kind: "task", task })}
                        />
                      ))}
                    </ul>
                  </div>
                ))
            )}
          </section>
          {!loading && !failed && (offset > 0 || page?.hasMore) && (
            <nav className="pagination" aria-label="Страницы задач">
              <Button
                size="icon"
                variant="outline"
                disabled={!offset}
                aria-label="Предыдущая страница"
                onClick={() => update({ offset: String(Math.max(0, offset - PAGE_SIZE)) })}
              >
                <ChevronLeft size={17} />
              </Button>
              <span>Страница {Math.floor(offset / PAGE_SIZE) + 1}</span>
              <Button
                size="icon"
                variant="outline"
                disabled={!page?.hasMore}
                aria-label="Следующая страница"
                onClick={() => update({ offset: String(offset + PAGE_SIZE) })}
              >
                <ChevronRight size={17} />
              </Button>
            </nav>
          )}
        </main>
      </div>
      {dialog?.kind === "nav" && (
        <Modal
          title="Навигация"
          description="Разделы задач и проекты"
          className="nav-dialog"
          onClose={() => setDialog(null)}
        >
          {nav}
        </Modal>
      )}
      {dialog?.kind === "task" && (
        <TaskEditor
          task={dialog.task}
          projects={projects}
          save={save}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "project" && (
        <ProjectEditor
          project={dialog.project}
          save={save}
          onClose={() => setDialog(null)}
          onSelect={(id) => navigate(id ? "all" : "inbox", id ?? undefined)}
        />
      )}
      {dialog?.kind === "import" && <ImportDialog save={save} onClose={() => setDialog(null)} />}
      <Link className="sr-only" href="/">
        Главная страница
      </Link>
    </div>
  );
}
