import { describe, expect, it } from "vitest";
import { calendarDay, fields, legacyList, titleSchema, querySchema } from "@/lib/model";
import { longDate, tasksByDeadline, type ManagerTask } from "@/lib/taskmanager/model";
describe("Поля задачи", () => {
  it("обрезает пробелы, считает символы Unicode и сохраняет пользовательский текст", () => {
    expect(titleSchema.parse(" \u00a0<b>идея 🌿</b>\n")).toBe("<b>идея 🌿</b>");
    expect(titleSchema.safeParse("🌿".repeat(200)).success).toBe(true);
    for (const text of ["", " \n\t", "🌿".repeat(201), "а\0б"])
      expect(titleSchema.safeParse(text).success).toBe(false);
  });
  it("проверяет описание, календарь и допустимые приоритеты", () => {
    const draft = {
      title: "Дело",
      description: "🌿".repeat(5000),
      due_date: "2028-02-29",
      project_id: null,
      priority: "normal",
    };
    expect(fields.safeParse(draft).success).toBe(true);
    for (const patch of [
      { description: "я".repeat(5001) },
      { due_date: "2026-02-29" },
      { due_date: "0000-11-02" },
      { priority: "urgent" },
    ])
      expect(fields.safeParse({ ...draft, ...patch }).success).toBe(false);
  });
});
describe("Календарные границы", () => {
  it("возвращает разные локальные даты для одного мгновения, включая границу года", () => {
    const midnight = new Date("2026-12-31T22:15:00Z");
    expect(calendarDay("Europe/Moscow", midnight)).toBe("2027-01-01");
    expect(calendarDay("America/Los_Angeles", midnight)).toBe("2026-12-31");
    expect(calendarDay("America/New_York", new Date("2026-03-08T07:01:00Z"))).toBe("2026-03-08");
    expect(longDate("2026-01-01")).toBe("1 января 2026");
    expect(querySchema.safeParse({ zone: "Unknown/Zone" }).success).toBe(false);
  });
  it("показывает в напоминаниях открытые задачи на сегодня и просроченные", () => {
    const tasks = [
      { due: "2026-11-30", status: "progress" },
      { due: "2026-12-01", status: "todo" },
      { due: "2026-12-01", status: "done" },
      { due: "2026-11-29", status: "done" },
      { due: "2026-12-02", status: "todo" },
      { due: null, status: "todo" },
    ] as ManagerTask[];
    expect(tasksByDeadline(tasks, "2026-12-01")).toEqual({
      today: [tasks[1]],
      overdue: [tasks[0]],
    });
  });
});
describe("Экспорт старой версии", () => {
  it("принимает старые строковые идентификаторы и различает одинаковые названия", () => {
    const a = { id: "task-1711890000-1", text: "  Купить хлеб ", completed: true };
    expect(legacyList.parse([a, { ...a, id: "другой id" }])).toHaveLength(2);
    expect(legacyList.safeParse([a, a]).success).toBe(false);
    expect(legacyList.safeParse([{ ...a, completed: 1 }]).success).toBe(false);
    expect(legacyList.safeParse([{ ...a, text: "я".repeat(201) }]).success).toBe(false);
  });
});
