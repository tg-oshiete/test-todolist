"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { shortDate, tasksByDeadline } from "@/lib/taskmanager/model";
import { Count, Popover } from "./elements";
import { useBoard } from "./provider";

export function Notifications() {
  const { data } = useBoard();
  const { today, overdue } = tasksByDeadline(data.tasks, data.today);
  const groups = [
    { label: "Со сроком сегодня", tasks: today },
    { label: "Просроченные задачи", tasks: overdue },
  ];
  const count = today.length + overdue.length;
  return (
    <Popover
      className="c-icon-button c-bell"
      label="Уведомления"
      trigger={
        <>
          <Bell size={21} />
          {count > 0 && <span className="c-bell-dot" aria-hidden="true" />}
        </>
      }
    >
      <section className="c-notifications" aria-label="Напоминания в приложении">
        <h2>
          Уведомления <Count>{count}</Count>
        </h2>
        {count === 0 && <p className="c-reminder-empty">Задач для напоминания пока нет.</p>}
        {groups.map(
          ({ label, tasks }) =>
            tasks.length > 0 && (
              <section className="c-reminder-group" key={label} aria-label={label}>
                <h3>{label}</h3>
                <ul>
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <Link href={"/app/tasks/" + task.id}>
                        <span>{task.title}</span>
                        <time dateTime={task.due!}>{shortDate(task.due)}</time>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </section>
    </Popover>
  );
}
