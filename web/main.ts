import {
  createIcons,
  Columns3,
  Plus,
  CalendarDays,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Check,
  Search,
  PenLine,
  X,
} from "lucide";
import "./style.css";
const stages = { todo: "A fazer", doing: "Em andamento", done: "Concluídas" };
type Stage = keyof typeof stages;
type Task = {
  id: number;
  title: string;
  notes: string;
  category: string;
  due_on: string | null;
  status: Stage;
  priority: string;
  lock_version: number;
};
const keys = Object.keys(stages) as Stage[];
const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const icons = () =>
  createIcons({
    icons: {
      Columns3,
      Plus,
      CalendarDays,
      ArrowRight,
      ArrowLeft,
      Trash2,
      Check,
      Search,
      PenLine,
      X,
    },
  });
const icon = (name: string) => '<i data-lucide="' + name + '"></i>';
const escape = (s: string) => {
  const el = document.createElement("span");
  el.textContent = s;
  return el.innerHTML;
};
let tasks: Task[] = [];
get("#root").innerHTML = `
<header class="bg-white border-b border-slate-200"><div class="max-w-7xl mx-auto px-6 h-18 flex items-center gap-3"><div class="rounded-xl bg-violet-700 text-white p-2">${icon("columns-3")}</div><b class="text-xl tracking-tight">Ritmo</b><span class="ml-5 border-l border-slate-200 pl-6 text-sm text-slate-500">Espaço pessoal</span><span class="ml-auto hidden md:block text-sm text-slate-600">${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</span></div></header>
<main class="max-w-7xl mx-auto p-6 md:pt-11"><div class="flex flex-wrap items-center justify-between gap-3"><div><h1 class="text-3xl font-bold tracking-tight">Minhas tarefas</h1><p class="text-slate-500 mt-2 text-sm" id="summary"></p></div><button id="add" class="primary">${icon("plus")} Nova tarefa</button></div>
<div class="h-1.5 bg-slate-200 rounded-full mt-6"><div class="h-full rounded-full bg-violet-600" id="progress"></div></div>
<div class="flex flex-wrap gap-3 my-7"><input type="search" class="grow max-w-xs" placeholder="Buscar tarefas..." aria-label="Buscar tarefas" id="search"><select id="priority" aria-label="Prioridade"><option value="">Todas as prioridades</option><option>Alta</option><option>Média</option><option>Baixa</option></select><select id="filter" aria-label="Prazo"><option value="">Todos os prazos</option><option>Hoje</option><option>Atrasadas</option></select></div>
<p id="error" role="alert" class="text-red-700"></p>
<div id="board" class="grid gap-5 md:grid-cols-3 items-start">Carregando…</div></main>
<dialog><form class="grid gap-4"><div class="flex justify-between"><h2 class="font-bold text-xl"></h2><button type="button" id="close" aria-label="Fechar">${icon("x")}</button></div>
<label>Título<input name="title" required maxlength="120"></label><label>Descrição<textarea name="notes" rows="3"></textarea></label>
<label>Categoria<input name="category" required maxlength="120"></label>
<label>Prazo<input type="date" name="due_on"></label><label>Prioridade<select name="priority"><option>Alta</option><option>Média</option><option>Baixa</option></select></label>
<label>Etapa<select name="status">${keys.map((k) => '<option value="' + k + '">' + stages[k] + "</option>").join("")}</select></label>
<p role="alert" class="text-red-700"></p><div class="flex justify-between"><button type="button" id="delete" class="text-red-700">${icon("trash-2")} Excluir</button><button class="primary">Salvar tarefa</button></div></form></dialog>`;
const dialog = get<HTMLDialogElement>("dialog");
const form = get<HTMLFormElement>("form");
const value = (id: string) => get<HTMLInputElement>("#" + id).value;
const today = new Date().toLocaleDateString("sv-SE");
const stagesColor = ["bg-slate-400", "bg-violet-600", "bg-emerald-500"];
function draw() {
  const done = tasks.filter((t) => t.status === "done").length;
  get("#summary").textContent = done + " de " + tasks.length + " concluídas";
  get("#progress").style.width = (100 * done) / (tasks.length || 1) + "%";
  const visible = tasks.filter(
    (t) =>
      [t.title, t.notes, t.category]
        .join(" ")
        .toLowerCase()
        .includes(value("search").toLowerCase()) &&
      (!value("priority") || t.priority === value("priority")) &&
      (!value("filter") ||
        (value("filter") === "Hoje"
          ? t.due_on === today
          : t.due_on && t.due_on < today && t.status !== "done")),
  );
  get("#board").innerHTML = keys
    .map((stage, i) => {
      const list = visible.filter((t) => t.status === stage);
      return `<section class="lane" data-stage="${stage}"><div class="flex items-center gap-2 px-2 py-1"><span class="rounded-full size-2.5 ${stagesColor[i]}"></span><b>${stages[stage]}</b><small class="bg-white px-2 rounded-lg">${list.length}</small><button class="ml-auto" aria-label="Adicionar em ${stages[stage]}">${icon("plus")}</button></div>
 ${
   list
     .map(
       (
         t,
       ) => `<article draggable="true" class="card" data-id="${t.id}"><div class="flex items-center justify-between gap-2 text-xs font-semibold"><span class="bg-violet-50 text-violet-800 px-2 py-1 rounded-md">${escape(t.category)}</span><span class="${t.priority === "Alta" ? "text-rose-700" : t.priority === "Média" ? "text-amber-700" : "text-teal-700"}">${escape(t.priority)}</span></div>
 <button class="text-left font-semibold mt-4 ${i === 2 ? "line-through text-slate-500" : ""}">${escape(t.title)}</button><p class="text-sm mt-1 text-slate-500">${escape(t.notes || "")}</p>
 <div class="flex items-center gap-2 border-t border-slate-100 pt-3 mt-4 text-xs text-slate-500">${icon("calendar-days")}${t.due_on === today ? "Hoje" : (t.due_on?.split("-").reverse().join("/") ?? "Sem prazo")}<div class="ml-auto"></div>
 ${i > 0 ? '<button data-step="-1" aria-label="Voltar etapa">' + icon("arrow-left") + "</button>" : ""}
 ${i < 2 ? '<button data-step="1" aria-label="Avançar etapa" class="bg-violet-50 text-violet-700 p-1 rounded-lg">' + icon(i ? "check" : "arrow-right") + "</button>" : ""}</div></article>`,
     )
     .join("") || '<p class="p-4 text-slate-500">Nenhuma tarefa</p>'
 }</section>`;
    })
    .join("");
  icons();
}
async function sync(method = "GET", task?: Task, data?: object) {
  const error = get(dialog.open ? "dialog p" : "#error");
  error.textContent = "";
  try {
    const res = await fetch("/api/v1/tasks" + (task ? "/" + task.id : ""), {
      method,
      headers: { "Content-Type": "application/json" },
      body:
        method === "GET"
          ? undefined
          : JSON.stringify({ ...data, lock_version: task?.lock_version }),
    });
    if (!res.ok) throw Error((await res.json()).error);
    if (method !== "GET") {
      dialog.close();
      return await sync();
    }
    tasks = await res.json();
    draw();
  } catch (e) {
    error.textContent = String(e);
  }
}
function edit(stage: Stage, task?: Task) {
  form.reset();
  get("h2").textContent = task ? "Editar tarefa" : "Nova tarefa";
  get("dialog p").textContent = "";
  for (const [key, v] of Object.entries(
    task ?? { status: stage, priority: "Média", category: "Pessoal" },
  )) {
    const field = form.elements.namedItem(key);
    if (field && "value" in field) field.value = String(v ?? "");
  }
  get("#delete").hidden = !task;
  get("#delete").onclick = () => {
    if (confirm("Excluir esta tarefa?")) void sync("DELETE", task);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    void sync(
      task ? "PATCH" : "POST",
      task,
      Object.fromEntries(new FormData(form)),
    );
  };
  dialog.showModal();
}
get("#add").onclick = () => edit("todo");
get("#close").onclick = () => dialog.close();
get("main").oninput = draw;
get("#board").onclick = (e) => {
  const el = e.target as HTMLElement;
  const section = el.closest("section");
  if (!section) return;
  const task = tasks.find(
    (t) => t.id === Number(el.closest("article")?.dataset.id),
  );
  const step = Number(el.closest("button")?.dataset.step);
  if (task && step)
    void sync("PATCH", task, {
      status: keys[keys.indexOf(task.status) + step],
    });
  else if (task || el.closest("button"))
    edit(section.dataset.stage as Stage, task);
};
get("#board").ondragstart = (e) =>
  e.dataTransfer?.setData(
    "text/plain",
    (e.target as HTMLElement).closest("article")?.dataset.id ?? "",
  );
get("#board").ondragover = (e) => e.preventDefault();
get("#board").ondrop = (e) => {
  e.preventDefault();
  const task = tasks.find(
    (t) => t.id === Number(e.dataTransfer?.getData("text/plain")),
  );
  const status = (e.target as HTMLElement).closest("section")?.dataset.stage;
  if (task && status) void sync("PATCH", task, { status });
};
icons();
void sync();
