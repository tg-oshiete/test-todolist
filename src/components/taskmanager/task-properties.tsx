import type { ComponentType, ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Priority } from "@/lib/model";
import { priorityLabels, statusLabels, type Status } from "@/lib/taskmanager/model";
import { Popover, PriorityBadge, StatusBadge } from "./elements";

type PickerProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  disabled: boolean;
  label: string;
  className?: string;
};

function ChoicePicker<T extends string>({
  value,
  onChange,
  disabled,
  label,
  className = "c-property-action",
  labels,
  Badge,
}: PickerProps<T> & { labels: Record<T, string>; Badge: ComponentType<{ value: T }> }) {
  return (
    <Popover
      className={className}
      label={label}
      disabled={disabled}
      returnFocus
      trigger={
        <>
          <Badge value={value} />
          <ChevronDown size={15} />
        </>
      }
    >
      <div className="c-property-options" role="group" aria-label={label}>
        {(Object.keys(labels) as T[]).map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={option === value}
            onClick={() => {
              if (option !== value) onChange(option);
            }}
          >
            <Badge value={option} />
            {option === value && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </Popover>
  );
}

export function StatusPicker(props: PickerProps<Status>) {
  return <ChoicePicker {...props} labels={statusLabels} Badge={StatusBadge} />;
}

export function PriorityPicker(props: PickerProps<Priority>) {
  return <ChoicePicker {...props} labels={priorityLabels} Badge={PriorityBadge} />;
}

export function DuePicker({
  value,
  disabled,
  onChange,
  children,
}: {
  value: string | null;
  disabled: boolean;
  onChange: (value: string | null) => void;
  children: ReactNode;
}) {
  function choose(due: string | null) {
    if (value !== due) onChange(due);
  }
  return (
    <Popover
      label="Изменить срок"
      className="c-property-action"
      disabled={disabled}
      returnFocus
      trigger={
        <>
          {children}
          <ChevronDown size={15} />
        </>
      }
    >
      <form
        className="c-due-editor"
        onSubmit={(event) => {
          event.preventDefault();
          const input = event.currentTarget.elements.namedItem("due") as HTMLInputElement;
          choose(input.value || null);
        }}
      >
        <label>
          Срок задачи
          <input
            autoFocus
            type="date"
            name="due"
            defaultValue={value ?? ""}
            min="0001-01-01"
            max="9999-12-31"
          />
        </label>
        <div>
          <button type="button" disabled={!value} onClick={() => choose(null)}>
            Без срока
          </button>
          <button type="submit">Сохранить</button>
        </div>
      </form>
    </Popover>
  );
}
