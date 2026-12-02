"use strict";

const STORAGE_KEY = "test-todolist.tasks.v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const inputError = document.querySelector("#input-error");
const list = document.querySelector("#task-list");
const template = document.querySelector("#task-template");
const emptyState = document.querySelector("#empty-state");
const progressLabel = document.querySelector("#progress-label");
const progressFill = document.querySelector("#progress-fill");
const storageNotice = document.querySelector("#storage-notice");
const storageMessage = document.querySelector("#storage-message");
const storageLabel = document.querySelector("#storage-label");
const replaceStorage = document.querySelector("#replace-storage");

const storageMessages = {
  read: "Браузер закрыл доступ к сохранённым задачам. Можно работать в этой вкладке, но после перезагрузки изменения исчезнут.",
  corrupt: "Не удалось восстановить список. Исходные данные сохранены. Чтобы записать задачи из этой вкладки, замените повреждённый список.",
  write: "Не удалось сохранить изменения. Они останутся в этой вкладке до перезагрузки. При следующем изменении попробуем снова."
};

let storageProblem = null;
let sequence = 0;
let tasks = readTasks();

function showStorageProblem(problem) {
  storageProblem = problem;
  storageNotice.hidden = !problem;
  storageMessage.textContent = storageMessages[problem] ?? "";
  storageLabel.textContent = problem ? "Только в этой вкладке" : "Хранится в браузере";
  replaceStorage.hidden = problem !== "corrupt";
}

function isTaskList(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  for (const task of value) {
    if (!task || typeof task.id !== "string" || !task.id.trim() || ids.has(task.id)
        || typeof task.text !== "string" || !task.text.trim()
        || typeof task.completed !== "boolean") {
      return false;
    }
    ids.add(task.id);
  }
  return true;
}

function readTasks() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    showStorageProblem("read");
    return [];
  }
  if (raw === null) return [];

  try {
    const saved = JSON.parse(raw);
    if (isTaskList(saved)) return saved;
  } catch {
    // Некорректный JSON и неверная структура требуют одного способа восстановления.
  }
  showStorageProblem("corrupt");
  return [];
}

function saveTasks() {
  // Запись после ошибки чтения могла бы затереть список, которого мы не видим.
  if (storageProblem === "read" || storageProblem === "corrupt") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    if (storageProblem) showStorageProblem(null);
  } catch {
    showStorageProblem("write");
  }
}

function createTaskId() {
  let id;
  do {
    id = globalThis.crypto?.randomUUID?.() ?? `task-${Date.now()}-${++sequence}`;
  } while (tasks.some(task => task.id === id));
  return id;
}

function updateSummary() {
  const completed = tasks.filter(task => task.completed).length;
  emptyState.hidden = tasks.length > 0;
  progressLabel.textContent = `Выполнено ${completed} из ${tasks.length}`;
  progressFill.style.width = `${tasks.length ? completed / tasks.length * 100 : 0}%`;
}

function commitChange() {
  updateSummary();
  saveTasks();
}

function appendTask(task) {
  const row = template.content.firstElementChild.cloneNode(true);
  const checkbox = row.querySelector(".task-checkbox");
  const remove = row.querySelector(".delete-task");

  row.querySelector(".task-text").textContent = task.text;
  checkbox.checked = task.completed;
  remove.setAttribute("aria-label", `Удалить задачу «${task.text}»`);

  checkbox.addEventListener("change", () => {
    task.completed = checkbox.checked;
    commitChange();
  });

  remove.addEventListener("click", () => {
    const neighbor = row.nextElementSibling ?? row.previousElementSibling;
    tasks = tasks.filter(item => item.id !== task.id);
    row.remove();
    commitChange();
    (neighbor?.querySelector(".delete-task") ?? input).focus();
  });

  list.append(row);
}

input.addEventListener("input", () => {
  input.removeAttribute("aria-invalid");
  inputError.hidden = true;
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    input.setAttribute("aria-invalid", "true");
    inputError.hidden = false;
    input.focus();
    return;
  }

  const task = { id: createTaskId(), text, completed: false };
  tasks.push(task);
  appendTask(task);
  commitChange();
  input.value = "";
  input.focus();
});

replaceStorage.addEventListener("click", () => {
  showStorageProblem(null);
  saveTasks();
  input.focus();
});

tasks.forEach(appendTask);
updateSummary();

document.querySelector("#export-tasks").addEventListener("click", () => {
  const status = document.querySelector("#export-result");
  try {
    const raw = storageProblem === "corrupt" ? localStorage.getItem(STORAGE_KEY) : JSON.stringify(tasks, null, 2);
    if (raw === null) throw new Error();
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "listok-v1.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = storageProblem === "corrupt"
      ? "Скачана исходная копия. Исправьте повреждённые записи перед импортом."
      : "Копия подготовлена. Задачи остаются в этом браузере.";
  } catch {
    status.textContent = "Не удалось подготовить копию. Проверьте доступ браузера к хранилищу.";
  }
});
