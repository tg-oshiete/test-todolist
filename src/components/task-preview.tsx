"use client";
import { useState } from "react";
import { Circle, CircleCheck, Folder } from "lucide-react";
import { Count, Meter, PriorityBadge } from "./taskmanager/elements";

const initialTasks = [
  {
    id: 1,
    title: "Согласовать эскизы",
    project: "Мастерская",
    today: true,
    high: true,
    done: false,
  },
  {
    id: 2,
    title: "Забрать заказ из типографии",
    project: "Личное",
    today: true,
    high: false,
    done: false,
  },
  {
    id: 3,
    title: "Собрать идеи для поездки",
    project: "Путешествие",
    today: true,
    high: false,
    done: true,
  },
  {
    id: 4,
    title: "Подготовить макет обложки",
    project: "Мастерская",
    today: false,
    high: false,
    done: false,
  },
  {
    id: 5,
    title: "Забронировать экскурсию",
    project: "Путешествие",
    today: false,
    high: true,
    done: false,
  },
];

export function TaskPreview() {
  const [tasks, setTasks] = useState(initialTasks);
  const [today, setToday] = useState(true);
  const shown = tasks.filter((task) => task.today === today);
  const done = shown.filter((task) => task.done).length;
  return (
    <section id="example" className="c-panel tm-preview" aria-label="Интерактивный пример списка">
      <div className="tm-preview-heading">
        <h2>Пример списка</h2>
        <div className="tm-preview-tabs" role="group" aria-label="Период">
          <button type="button" aria-pressed={today} onClick={() => setToday(true)}>
            Сегодня
          </button>
          <button type="button" aria-pressed={!today} onClick={() => setToday(false)}>
            Предстоящие
          </button>
        </div>
      </div>
      <h3 className="tm-preview-title">
        {today ? "План на день" : "На потом"} <Count>{shown.length}</Count>
      </h3>
      <ul className="tm-preview-list">
        {shown.map((task) => {
          const Icon = task.done ? CircleCheck : Circle;
          return (
            <li key={task.id}>
              <label className="tm-preview-task">
                <input
                  type="checkbox"
                  className="tm-preview-check"
                  aria-label={task.title + " в примере"}
                  checked={task.done}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setTasks((list) =>
                      list.map((item) => (item.id === task.id ? { ...item, done: checked } : item)),
                    );
                  }}
                />
                <Icon size={20} aria-hidden="true" />
                <span>
                  <strong>{task.title}</strong>
                  <small>
                    <Folder size={14} />
                    {task.project}
                  </small>
                </span>
              </label>
              <PriorityBadge value={task.high ? "high" : "normal"} />
            </li>
          );
        })}
      </ul>
      <div className="tm-preview-progress">
        <span aria-live="polite">
          Выполнено {done} из {shown.length}
        </span>
        <Meter label="Выполнение задач в примере" value={Math.round((100 * done) / shown.length)} />
      </div>
    </section>
  );
}
