// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { expect, it, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuickAdd } from "@/components/quick-add";
import type { Change } from "@/lib/model";
afterEach(cleanup);
it("сохраняет черновик после ошибки и повторяет запрос с тем же идентификатором", async () => {
  const save = vi
    .fn<(change: Change) => Promise<{ added?: number }>>()
    .mockRejectedValueOnce(new Error("Нет связи"))
    .mockResolvedValue({});
  const user = userEvent.setup();
  render(<QuickAdd save={save} project={null} date={null} />);
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Новая задача" });
  await user.type(input, "  Две заметки  {Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Нет связи");
  expect(input.value).toBe("  Две заметки  ");
  await user.click(screen.getByRole("button", { name: "Добавить" }));
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
  expect(input.value).toBe("");
});
it("не отправляет пустой ввод и удерживает повторное нажатие до ответа", async () => {
  let finish!: () => void;
  const save = vi.fn(
    () =>
      new Promise<{ added?: number }>((resolve) => {
        finish = () => resolve({});
      }),
  );
  const user = userEvent.setup();
  render(<QuickAdd save={save} project={null} date={null} />);
  const input = screen.getByRole<HTMLInputElement>("textbox");
  await user.type(input, "   {Enter}");
  expect(save).not.toHaveBeenCalled();
  await user.type(input, "План{Enter}{Enter}");
  expect(save).toHaveBeenCalledTimes(1);
  expect(input.value).toContain("План");
  await user.click(screen.getByRole("button"));
  expect(save).toHaveBeenCalledTimes(1);
  const { act } = await import("@testing-library/react");
  await act(async () => finish());
  expect(input.value).toBe("");
});
