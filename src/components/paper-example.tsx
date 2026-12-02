"use client";
import { useState } from "react";
import { CalendarDays, Check, Flag, FolderClosed } from "lucide-react";
const initial = [
  {
    id: 1,
    title: "Согласовать эскизы",
    project: "Мастерская",
    due: "today",
    high: true,
    done: false,
  },
  {
    id: 2,
    title: "Забрать заказ из типографии",
    project: "Личное",
    due: "today",
    high: false,
    done: false,
  },
  {
    id: 3,
    title: "Собрать идеи для поездки",
    project: "Путешествие",
    due: "today",
    high: false,
    done: true,
  },
  {
    id: 4,
    title: "Подготовить макет обложки",
    project: "Мастерская",
    due: "later",
    high: false,
    done: false,
  },
  {
    id: 5,
    title: "Забронировать экскурсию",
    project: "Путешествие",
    due: "later",
    high: true,
    done: false,
  },
];
export function PaperExample() {
  const [tasks, setTasks] = useState(initial);
  const [tab, setTab] = useState<"today" | "later">("today");
  const list = tasks.filter((t) => t.due === tab);
  const complete = list.filter((t) => t.done).length;
  return (
    <section className="paper-stage" id="example" aria-label="Интерактивный пример списка">
      <div className="cover-sheet" aria-hidden="true" />
      <div className="paper-shadow-sheet" aria-hidden="true" />
      <div className="example-paper">
        <div className="paper-binding" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="paper-meta">
          <span>
            <span className="tiny-square" />
            Пример списка
          </span>
          <CalendarDays size={16} />
        </div>
        <div className="paper-head">
          <h2>{tab === "today" ? "План на день" : "На потом"}</h2>
          <span className="paper-date">
            {tab === "today" ? "14" : "15"}
            <small>сент.</small>
          </span>
        </div>
        <div className="paper-tabs" aria-label="Раздел примера">
          <button aria-pressed={tab === "today"} onClick={() => setTab("today")}>
            Сегодня
          </button>
          <button aria-pressed={tab === "later"} onClick={() => setTab("later")}>
            Предстоящие
          </button>
        </div>
        <ul className="example-list">
          {list.map((task) => (
            <li key={task.id} className={task.done ? "is-done" : ""}>
              <button
                className="tick-target"
                role="checkbox"
                aria-label={task.title + " в примере"}
                aria-checked={task.done}
                onClick={() =>
                  setTasks(tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))
                }
              >
                <span className="task-tick">
                  {task.done && <Check size={13} strokeWidth={3} />}
                </span>
              </button>
              <div>
                <p className="task-title">{task.title}</p>
                <div className="task-meta">
                  <span>
                    <FolderClosed size={12} />
                    {task.project}
                  </span>
                  {task.high && (
                    <span className="priority-chip high">
                      <Flag size={11} />
                      Высокий
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="paper-progress">
          <span>
            Выполнено {complete} из {list.length}
          </span>
          <div aria-hidden="true">
            {list.map((t, i) => (
              <i key={t.id} data-filled={i < complete} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
