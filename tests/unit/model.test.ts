import { describe, expect, it } from "vitest";
import {
  calendarDay,
  displayDate,
  fields,
  legacyList,
  titleSchema,
  taskGroups,
  querySchema,
  type Task,
} from "@/lib/model";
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
    expect(displayDate("2026-01-01", { year: "numeric", month: "2-digit", day: "2-digit" })).toBe(
      "01.01.2026",
    );
    expect(querySchema.safeParse({ zone: "Unknown/Zone" }).success).toBe(false);
  });
  it("разделяет просроченные и сегодняшние задачи", () => {
    const tasks = [{ due_date: "2026-11-30" }, { due_date: "2026-12-01" }] as Task[];
    expect(
      taskGroups(tasks, "today", "2026-12-01").map(([name, group]) => [name, group[0].due_date]),
    ).toEqual([
      ["Просроченные", "2026-11-30"],
      ["На сегодня", "2026-12-01"],
    ]);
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
