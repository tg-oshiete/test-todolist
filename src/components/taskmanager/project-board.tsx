import { useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { CalendarDays, ClockAlert, GripVertical, ListChecks, MessageSquare } from "lucide-react";
import { errorText } from "@/lib/http";
import { shortDate, statusLabels, type ManagerTask, type Status } from "@/lib/taskmanager/model";
import { CreateTask } from "./editors";
import { dateState, Empty, PriorityBadge, statusIcons, TaskLink } from "./elements";
import { StatusPicker } from "./task-properties";
import { useBoard } from "./provider";

const stages = Object.keys(statusLabels) as Status[];
const announcements: Announcements = {
  onDragStart: ({ active }) => "Выбрана задача «" + active.data.current?.title + "».",
  onDragOver: ({ over }) =>
    over ? "Колонка «" + statusLabels[over.id as Status] + "»." : "За пределами колонок.",
  onDragEnd: () => "Перетаскивание завершено.",
  onDragCancel: () => "Перетаскивание отменено.",
};
const collision: CollisionDetection = (args) => {
  const rect = args.collisionRect;
  return pointerWithin({
    ...args,
    pointerCoordinates: args.pointerCoordinates ?? {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    },
  });
};
const nextColumn: KeyboardCoordinateGetter = (event, { context }) => {
  const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.code];
  if (!direction || !context.collisionRect) return;
  event.preventDefault();
  const current = context.over?.id ?? context.active?.data.current?.status;
  const target = stages[stages.indexOf(current as Status) + direction];
  const rect = context.droppableRects.get(target);
  if (rect)
    return {
      x: rect.left + (rect.width - context.collisionRect.width) / 2,
      y:
        rect.top +
        Math.min(rect.height, context.collisionRect.height) / 2 -
        context.collisionRect.height / 2,
    };
};

type MoveTask = (task: ManagerTask, status: Status) => void;

function BoardCard({
  task,
  pending,
  move,
}: {
  task: ManagerTask;
  pending: boolean;
  move: MoveTask;
}) {
  const { data } = useBoard();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, isDragging } =
    useDraggable({
      id: task.id,
      data: { title: task.title, status: task.status },
      disabled: pending,
      attributes: { roleDescription: "перенос задачи" },
    });
  const date = dateState(task, data.today);
  const Icon = date.caption === "Просрочено" ? ClockAlert : CalendarDays;
  return (
    <article
      ref={setNodeRef}
      data-task-id={task.id}
      className={"c-board-card" + (isDragging ? " is-dragging" : "")}
      aria-busy={pending}
      style={
        transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
      }
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (
          event.pointerType === "mouse" &&
          !(event.target as Element).closest("button, .c-popover")
        ) {
          listeners?.onPointerDown(event);
        }
      }}
    >
      <div className="c-board-card-top">
        <PriorityBadge value={task.priority} />
        <button
          type="button"
          className="c-drag-handle"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={pending}
          aria-label={"Перетащить задачу «" + task.title + "»"}
          title="Перетащить задачу"
        >
          <GripVertical size={17} />
        </button>
      </div>
      <h3>
        <TaskLink task={task} />
      </h3>
      {task.tag && <span className="c-tag">{task.tag}</span>}
      <div className="c-card-progress">
        <span>
          <ListChecks size={16} />
          {task.checklist.filter((item) => item.done).length} из {task.checklist.length}
        </span>
        <span>
          <MessageSquare size={16} />
          {task.comments.length}
        </span>
      </div>
      <div className="c-board-card-bottom">
        <StatusPicker
          className="c-card-status"
          label={"Изменить статус задачи «" + task.title + "»"}
          value={task.status}
          onChange={(status) => move(task, status)}
          disabled={pending}
        />
        <span className={date.className}>
          <Icon size={15} />
          {shortDate(task.due)}
          {date.caption && " · " + date.caption.toLocaleLowerCase("ru")}
        </span>
      </div>
    </article>
  );
}

function BoardColumn({
  status,
  project,
  tasks,
  pending,
  filtered,
  move,
}: {
  status: Status;
  project: string;
  tasks: ManagerTask[];
  pending: ReadonlySet<string>;
  filtered: boolean;
  move: MoveTask;
}) {
  const { setNodeRef, isOver, active } = useDroppable({ id: status });
  const highlight = isOver && active?.data.current?.status !== status;
  const Icon = statusIcons[status];
  return (
    <section
      ref={setNodeRef}
      className={"c-board-column" + (highlight ? " is-drop-target" : "")}
      aria-label={statusLabels[status]}
    >
      <div className="c-column-heading">
        <h2>
          <Icon size={18} />
          {statusLabels[status]}
          <span>{tasks.length}</span>
        </h2>
        <CreateTask
          project={project}
          status={status}
          className="c-icon-button"
          label={"Создать задачу: " + statusLabels[status]}
        >
          {null}
        </CreateTask>
      </div>
      <div className="c-column-cards">
        {tasks.length ? (
          tasks.map((task) => (
            <BoardCard key={task.id} task={task} pending={pending.has(task.id)} move={move} />
          ))
        ) : (
          <Empty>{filtered ? "Совпадений нет" : "Задач пока нет"}</Empty>
        )}
      </div>
      <CreateTask project={project} status={status} className="c-add-card">
        Добавить задачу
      </CreateTask>
    </section>
  );
}

export function ProjectBoard({
  project,
  tasks,
  filtered,
}: {
  project: string;
  tasks: ManagerTask[];
  filtered: boolean;
}) {
  const { save } = useBoard();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const saving = useRef(new Set<string>());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dragged = useRef<ManagerTask | undefined>(undefined);
  const board = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: nextColumn, scrollBehavior: "auto" }),
  );
  async function move(task: ManagerTask, status: Status) {
    if (task.status === status || saving.current.has(task.id)) return;
    saving.current.add(task.id);
    setPending(new Set(saving.current));
    setError("");
    setNotice("");
    const focus = document.activeElement;
    const restoreFocus = focus instanceof HTMLButtonElement && focus.closest(".c-board-card");
    try {
      await save({ op: "status", id: task.id, version: task.version, status });
      setNotice("Задача «" + task.title + "» в колонке «" + statusLabels[status] + "».");
      if (restoreFocus)
        requestAnimationFrame(() => {
          if (!focus.isConnected && document.activeElement === document.body) {
            const card = board.current?.querySelector(
              '[data-task-id="' + CSS.escape(task.id) + '"]',
            );
            card
              ?.querySelector<HTMLButtonElement>(
                focus.classList.contains("c-drag-handle") ? ".c-drag-handle" : ".c-card-status",
              )
              ?.focus({ preventScroll: true });
          }
        });
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      saving.current.delete(task.id);
      setPending(new Set(saving.current));
    }
  }
  return (
    <>
      {error && (
        <p className="tm-form-error" role="alert">
          {error}
        </p>
      )}
      <span className="sr-only" role="status">
        {notice}
      </span>
      <DndContext
        id={"project-board-" + project}
        sensors={sensors}
        collisionDetection={collision}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Нажмите пробел, выберите колонку стрелками и снова нажмите пробел. Escape отменяет перенос.",
          },
        }}
        onDragStart={({ active }) => {
          dragged.current = tasks.find((task) => task.id === active.id);
        }}
        onDragCancel={() => {
          dragged.current = undefined;
        }}
        onDragEnd={({ over }) => {
          const task = dragged.current;
          dragged.current = undefined;
          if (task && over && Object.hasOwn(statusLabels, over.id))
            void move(task, over.id as Status);
        }}
      >
        <div className="c-board" ref={board}>
          {stages.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              project={project}
              tasks={tasks.filter((task) => task.status === status)}
              pending={pending}
              filtered={filtered}
              move={move}
            />
          ))}
        </div>
      </DndContext>
    </>
  );
}
