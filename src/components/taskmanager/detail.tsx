"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, Check, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { calendarDay } from "@/lib/model";
import { errorText } from "@/lib/http";
import { shortDate, type ManagerTask, type Mutation } from "@/lib/taskmanager/model";
import { Count, dateState, Empty, Meter, Popover } from "./elements";
import { DuePicker, PriorityPicker, StatusPicker } from "./task-properties";
import { useBoard } from "./provider";
import { useEditor } from "./editors";
import { InlineText } from "./inline-text";

function commentTime(value: string, zone: string) {
  const d = new Date(value);
  return (
    shortDate(calendarDay(zone, d)) +
    ", " +
    new Intl.DateTimeFormat("ru", { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(d)
  );
}
export function Detail({ task: t }: { task: ManagerTask }) {
  const { data, save } = useBoard();
  const show = useEditor(),
    edit = () => show({ kind: "task", task: t });
  const [adding, setAdding] = useState(false),
    [label, setLabel] = useState(""),
    [newNote, setNewNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    checkId = useRef(""),
    addNoteButton = useRef<HTMLButtonElement>(null);
  const date = dateState(t, data.today);
  const notes = t.comments.filter((note) => note.id !== newNote);
  const done = t.checklist.filter((c) => c.done).length,
    total = t.checklist.length;
  async function change(input: Mutation, after?: () => void) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await save(input);
      after?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function addCheck(e: FormEvent) {
    e.preventDefault();
    if (!label.trim()) {
      setError("Введите название пункта.");
      return;
    }
    checkId.current ||= crypto.randomUUID();
    void change(
      {
        op: "addCheck",
        id: t.id,
        version: t.version,
        itemId: checkId.current,
        label: label.trim(),
      },
      () => {
        setLabel("");
        setAdding(false);
        checkId.current = "";
      },
    );
  }
  function closeNewNote() {
    setNewNote("");
    requestAnimationFrame(() => addNoteButton.current?.focus());
  }
  return (
    <>
      <section className="c-page-heading c-detail-heading">
        <div>
          <h1>{t.title}</h1>
        </div>
        <div className="c-heading-actions">
          <Link
            className="c-secondary c-back-task"
            href={t.project ? "/app/projects/" + t.project : "/app/tasks"}
          >
            <ArrowLeft size={17} />
            {t.project ? "К проекту" : "К задачам"}
          </Link>
          <Popover
            className="c-secondary"
            label="Действия"
            trigger={
              <>
                <Ellipsis size={20} />
                Действия
              </>
            }
          >
            <button type="button" onClick={edit}>
              <Pencil size={17} />
              Изменить задачу
            </button>
            <button type="button" onClick={() => show({ kind: "deleteTask", task: t })}>
              <Trash2 size={17} />
              Удалить задачу
            </button>
          </Popover>
        </div>
      </section>
      {error && (
        <p role="alert" className="tm-form-error">
          {error}
        </p>
      )}
      <section className="c-detail-properties">
        <div>
          <span className="c-property-label">Статус</span>
          <StatusPicker
            label="Изменить статус"
            value={t.status}
            disabled={busy}
            onChange={(status) => change({ op: "status", id: t.id, version: t.version, status })}
          />
        </div>
        <div>
          <span className="c-property-label">Приоритет</span>
          <PriorityPicker
            label="Изменить приоритет"
            value={t.priority}
            disabled={busy}
            onChange={(priority) =>
              change({ op: "priority", id: t.id, version: t.version, priority })
            }
          />
        </div>
        <div>
          <span className="c-property-label">Срок</span>
          <DuePicker
            value={t.due}
            disabled={busy}
            onChange={(due) => change({ op: "due", id: t.id, version: t.version, due })}
          >
            <CalendarDays size={18} />
            <strong className={date.caption === "Просрочено" ? "c-late" : undefined}>
              {shortDate(t.due)}
              {t.due && " " + t.due.slice(0, 4)}
            </strong>
            {date.caption && (
              <span className={"c-soft-label " + (date.caption === "Просрочено" ? "c-late" : "")}>
                {date.caption}
              </span>
            )}
          </DuePicker>
        </div>
      </section>
      <div className="c-detail-grid">
        <div className="c-detail-left">
          <section className="c-panel c-description">
            <h2>Описание</h2>
            <InlineText
              label="Описание"
              value={t.description}
              empty="Добавить описание"
              onSave={async (description) => {
                await save({ op: "description", id: t.id, version: t.version, description });
              }}
            />
          </section>
          <section className="c-panel c-checklist">
            <div className="c-section-heading">
              <h2>Чек-лист</h2>
              <span className="c-soft-label">
                {done} из {total}
              </span>
            </div>
            <Meter label="Чек-лист" value={total ? Math.round((done * 100) / total) : 0} />
            <div className="c-checklist-items">
              {total ? (
                t.checklist.map((item) => (
                  <div key={item.id} className={"c-check-row" + (item.done ? " is-done" : "")}>
                    <InlineText
                      label="Название пункта"
                      editLabel={`Редактировать пункт «${item.label}»`}
                      value={item.label}
                      singleLine
                      requiredMessage="Введите название пункта."
                      onSave={async (label) => {
                        await save({
                          op: "editCheck",
                          id: t.id,
                          version: t.version,
                          itemId: item.id,
                          label,
                        });
                      }}
                    >
                      <label className="c-check-toggle">
                        <span className="c-check-control">
                          <input
                            type="checkbox"
                            checked={item.done}
                            disabled={busy}
                            onChange={(e) =>
                              change({
                                op: "toggleCheck",
                                id: t.id,
                                version: t.version,
                                itemId: item.id,
                                done: e.target.checked,
                              })
                            }
                          />
                          <Check size={14} aria-hidden="true" />
                        </span>
                        <span className="c-check-label">{item.label}</span>
                      </label>
                    </InlineText>
                  </div>
                ))
              ) : (
                <Empty>В чек-листе пока нет пунктов</Empty>
              )}
            </div>
            {adding ? (
              <form className="c-add-check-form" onSubmit={addCheck}>
                <input
                  autoFocus
                  aria-label="Название пункта"
                  maxLength={200}
                  placeholder="Название пункта"
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    checkId.current = "";
                  }}
                />
                <div className="c-inline-actions">
                  <button className="c-primary" disabled={busy}>
                    Добавить
                  </button>
                  <button
                    type="button"
                    className="c-secondary"
                    disabled={busy}
                    onClick={() => {
                      setLabel("");
                      setAdding(false);
                      setError("");
                      checkId.current = "";
                    }}
                  >
                    Отмена
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="c-text-action" onClick={() => setAdding(true)}>
                <Plus size={17} />
                Добавить пункт
              </button>
            )}
          </section>
        </div>
        <aside className="c-panel c-discussion">
          <div className="c-section-heading">
            <h2>Заметки</h2>
            <Count>{notes.length}</Count>
          </div>
          {notes.length
            ? notes.map((c) => (
                <article className="c-comment" key={c.id}>
                  <time className="c-small" dateTime={c.time}>
                    {commentTime(c.time, data.zone)}
                  </time>
                  <InlineText
                    label="Текст заметки"
                    editLabel="Редактировать заметку"
                    value={c.text}
                    requiredMessage="Введите текст заметки."
                    onSave={async (text) => {
                      await save({
                        op: "editComment",
                        id: t.id,
                        version: t.version,
                        commentId: c.id,
                        text,
                      });
                    }}
                  />
                </article>
              ))
            : !newNote && <Empty>Заметок пока нет</Empty>}
          {newNote ? (
            <InlineText
              label="Новая заметка"
              value=""
              requiredMessage="Введите текст заметки."
              onClose={closeNewNote}
              onSave={async (text) => {
                const result = await save({
                  op: "comment",
                  id: t.id,
                  version: t.version,
                  commentId: newNote,
                  text,
                });
                if (
                  "task" in result &&
                  result.task.comments.find((note) => note.id === newNote)?.text !== text
                ) {
                  await save({
                    op: "editComment",
                    id: t.id,
                    version: result.task.version,
                    commentId: newNote,
                    text,
                  });
                }
              }}
            />
          ) : (
            <button
              type="button"
              ref={addNoteButton}
              className="c-text-action"
              onClick={() => setNewNote(crypto.randomUUID())}
            >
              <Plus size={17} />
              Добавить заметку
            </button>
          )}
        </aside>
      </div>
    </>
  );
}
