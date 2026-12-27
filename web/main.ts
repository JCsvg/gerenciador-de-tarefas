import { focusPanel } from "./focus";
import { offerUndo } from "./notice";
import { plain } from "./plan";
import {
  createIcons,
  Columns3,
  AudioLines,
  List,
  Circle,
  CircleDot,
  CircleCheck,
  Flag,
  Plus,
  CalendarDays,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Check,
  Search,
  PenLine,
  X,
  Repeat,
} from "lucide";
import "./style.css";
const stages = { todo: "A fazer", doing: "Em andamento", done: "Concluídas" };
type Stage = keyof typeof stages;
const demo = import.meta.env.MODE === "demo";
const repeats: Record<string, string> = {
  diaria: "diária",
  semanal: "semanal",
  mensal: "mensal",
};
// Etapa de antes de concluir, para "Reabrir" devolver a tarefa a ela.
const beforeKey = "ritmo-antes" + (demo ? "-demo" : "");
const beforeDone = (): Record<string, Stage> =>
  JSON.parse(localStorage.getItem(beforeKey) || "{}");
export type Task = {
  id: number;
  title: string;
  notes: string;
  category: string;
  due_on: string | null;
  status: Stage;
  priority: string;
  lock_version: number;
  repeat?: string;
};
const keys = Object.keys(stages) as Stage[];
const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const icons = () =>
  createIcons({
    icons: {
      Columns3,
      AudioLines,
      List,
      Circle,
      CircleDot,
      CircleCheck,
      Flag,
      Plus,
      CalendarDays,
      ArrowRight,
      ArrowLeft,
      Trash2,
      Check,
      Search,
      PenLine,
      X,
      Repeat,
    },
  });
const icon = (name: string) => '<i data-lucide="' + name + '"></i>';
const escape = (s: string) => {
  const el = document.createElement("span");
  el.textContent = s;
  return el.innerHTML.replaceAll('"', "&quot;");
};
let tasks: Task[] = [];
get("#root").innerHTML = `
<header><div class="wordmark">${icon("audio-lines")} Ritmo</div><span>Tarefas em faixas, foco em rotação</span>
<button id="theme" class="theme" type="button" aria-label="Alternar entre tema claro e escuro" title="Alternar entre tema claro e escuro"></button>
<button id="add" class="primary">${icon("plus")} Nova tarefa</button></header>
<main>
 <aside>
  <div class="sleeve">
   <div class="vinyl"><div id="percent"></div></div>
   <div class="meter"><b>Progresso geral</b><span id="summary"></span></div>
  </div>
  <nav aria-label="Prazos" id="deadlines"></nav>
  <div class="caption">Categorias</div><nav aria-label="Categorias" id="categories"></nav>
 </aside>
 <div class="workspace">
  <div class="heading"><div><time>${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</time><h1 id="heading">Minha agenda</h1></div>
  <div class="toggle"><button id="agenda" aria-pressed="true">${icon("list")} Agenda</button><button id="kanban" aria-pressed="false">${icon("columns-3")} Quadro</button></div></div>
  <div class="filters"><label class="find">${icon("search")}<input type="search" placeholder="Buscar tarefas" aria-label="Buscar tarefas" id="search"></label>
   <select id="priority" aria-label="Prioridade"><option value="">Todas as prioridades</option><option>Alta</option><option>Média</option><option>Baixa</option></select>
  </div>
  <p id="error" role="alert" class="text-red-700"></p>
  <div id="board">Carregando…</div>
 </div>
</main>
<dialog><form class="grid gap-4"><div class="flex justify-between"><h2 class="font-bold text-xl"></h2><button type="button" id="close" aria-label="Fechar">${icon("x")}</button></div>
<label>Título<input name="title" required maxlength="120"></label><label>Descrição<textarea name="notes" rows="3"></textarea></label>
<label>Categoria<input name="category" required maxlength="120"></label>
<label>Prazo<input type="date" name="due_on"></label><label>Repetir<select name="repeat"><option value="">Não repete</option><option value="diaria">Todo dia</option><option value="semanal">Toda semana</option><option value="mensal">Todo mês</option></select></label><label>Prioridade<select name="priority"><option>Alta</option><option>Média</option><option>Baixa</option></select></label>
<label>Etapa<select name="status">${keys.map((k) => '<option value="' + k + '">' + stages[k] + "</option>").join("")}</select></label>
<p role="alert" class="text-red-700"></p><div class="flex justify-between"><button type="button" id="delete" class="text-red-700">${icon("trash-2")} Excluir</button><button class="primary">Salvar tarefa</button></div></form></dialog>`;
const updateFocus = focusPanel();
const dialog = get<HTMLDialogElement>("dialog");
const form = get<HTMLFormElement>("form");
const value = (id: string) => get<HTMLInputElement>("#" + id).value;
const today = new Date().toLocaleDateString("sv-SE");

let kanban = false;
let category = "";
let period = "Todas";
const deadlines: Record<string, (t: Task) => boolean> = {
  Todas: () => true,
  Hoje: (t) => t.due_on === today,
  Atrasadas: (t) => !!t.due_on && t.due_on < today && t.status !== "done",
  "Sem prazo": (t) => !t.due_on,
};
function navigation(
  id: string,
  names: string[],
  current: string,
  match: (task: Task, name: string) => boolean,
  choose: (name: string) => void,
) {
  const container = get(id);
  container.replaceChildren();
  for (const name of names) {
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", String(name === current));
    const caption = document.createElement("span");
    caption.textContent = name || "Todas as categorias";
    const count = document.createElement("small");
    count.textContent = String(tasks.filter((t) => match(t, name)).length);
    button.append(caption, count);
    button.onclick = () => {
      choose(name);
      draw();
      get<HTMLButtonElement>(id + " [aria-pressed=true]").focus({
        preventScroll: true,
      });
    };
    container.append(button);
  }
}
function taskRow(t: Task) {
  const i = keys.indexOf(t.status);
  const due =
    t.due_on === today
      ? "Hoje"
      : (t.due_on?.split("-").reverse().slice(0, 2).join("/") ?? "Sem prazo");
  const stageIcon = ["circle", "circle-dot", "circle-check"][i];
  return `<article draggable="${kanban}" data-id="${t.id}" class="${t.status}">
 <button class="check" data-finish aria-label="${i === 2 ? "Reabrir" : "Concluir"} ${escape(t.title)}">${icon(stageIcon)}</button>
 <button class="task" aria-label="Editar tarefa"><b>${escape(t.title)}</b><small>${escape(t.notes || "")}</small></button>
 <span class="category">${escape(t.category)}</span>
 <span class="priority" data-level="${t.priority}">${icon("flag")} ${t.priority}</span>
 <time class="${deadlines.Atrasadas(t) ? "late" : ""}">${icon("calendar-days")} ${due}${t.repeat ? " " + icon("repeat") + " " + repeats[t.repeat] : ""}</time>
 <div class="steps">
 ${i > 0 ? '<button data-step="-1" aria-label="Voltar etapa">' + icon("arrow-left") + "</button>" : ""}
 ${i < 2 ? '<button data-step="1" aria-label="Avançar etapa">' + icon(i ? "check" : "arrow-right") + "</button>" : ""}</div>
 </article>`;
}
function draw() {
  const done = tasks.filter((t) => t.status === "done").length;
  const progress = Math.round((100 * done) / (tasks.length || 1));
  get("#percent").textContent = progress + "%";
  get(".vinyl").style.setProperty("--turn", progress + "%");
  get("#summary").textContent = done + " de " + tasks.length + " concluídas";
  get("#heading").textContent = kanban ? "Meu quadro" : "Minha agenda";
  get("#agenda").setAttribute("aria-pressed", String(!kanban));
  get("#kanban").setAttribute("aria-pressed", String(kanban));
  const categories = [...new Set(tasks.map((t) => t.category))].sort();
  if (!categories.includes(category)) category = "";
  navigation(
    "#deadlines",
    Object.keys(deadlines),
    period,
    (t, n) => deadlines[n](t),
    (n) => (period = n),
  );
  navigation(
    "#categories",
    ["", ...categories],
    category,
    (t, n) => !n || t.category === n,
    (n) => (category = n),
  );
  const visible = tasks.filter(
    (t) =>
      plain([t.title, t.notes, t.category].join(" ")).includes(
        plain(value("search")),
      ) &&
      (!value("priority") || t.priority === value("priority")) &&
      deadlines[period](t) &&
      (!category || category === t.category),
  );
  get("#board").className = kanban ? "columns" : "agenda";
  const groups = kanban
    ? keys
    : ["Atrasadas", "Hoje", "Próximas", "Sem prazo", "Concluídas"];
  get("#board").innerHTML =
    groups
      .map((group) => {
        const list = visible.filter((t) =>
          kanban
            ? t.status === group
            : group ===
              (t.status === "done"
                ? "Concluídas"
                : deadlines.Atrasadas(t)
                  ? "Atrasadas"
                  : deadlines.Hoje(t)
                    ? "Hoje"
                    : t.due_on
                      ? "Próximas"
                      : "Sem prazo"),
        );
        if (!kanban && !list.length) return "";
        const stage = group as Stage;
        return `<section ${kanban ? 'data-stage="' + stage + '"' : ""}><h3>${kanban ? stages[stage] : group} <small>${list.length}</small>${kanban ? '<button aria-label="Adicionar em ' + stages[stage] + '">' + icon("plus") + "</button>" : ""}</h3>
   ${list.map(taskRow).join("") || "<p>Arraste uma tarefa para cá.</p>"}</section>`;
      })
      .join("") || '<p class="empty">Nenhuma tarefa para estes filtros.</p>';
  icons();
}
get("#agenda").onclick = () => {
  kanban = false;
  draw();
};
get("#kanban").onclick = () => {
  kanban = true;
  draw();
};
async function sync(
  method = "GET",
  task?: Task,
  data?: object,
): Promise<boolean> {
  const error = get(dialog.open ? "dialog p" : "#error");
  error.textContent = "";
  try {
    if (import.meta.env.MODE === "demo") {
      tasks = (await import("./demo")).demoTasks(method, task, data);
      dialog.close();
      updateFocus(tasks);
      draw();
      return true;
    }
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
    updateFocus(tasks);
    draw();
    return true;
  } catch (e) {
    error.textContent = e instanceof Error ? e.message : String(e);
    return false;
  }
}
const fields = (t: Task) => ({
  title: t.title,
  notes: t.notes,
  category: t.category,
  priority: t.priority,
  due_on: t.due_on,
  status: t.status,
  repeat: t.repeat ?? "",
});
async function change(task: Task, data: Partial<Task>) {
  const before = { ...task };
  const known = new Set(tasks.map((t) => t.id));
  if (!(await sync("PATCH", task, data))) return;
  if (!data.status || data.status === before.status) return;
  if (data.status === "done")
    localStorage.setItem(
      beforeKey,
      JSON.stringify({ ...beforeDone(), [before.id]: before.status }),
    );
  const created = tasks.filter((t) => !known.has(t.id));
  const next = created[0]?.due_on?.split("-").reverse().slice(0, 2).join("/");
  offerUndo(
    created.length
      ? "Concluída. Próxima em " + next + "."
      : data.status === "done"
        ? "Tarefa concluída."
        : "Tarefa movida.",
    async () => {
      for (const t of created) await sync("DELETE", t);
      const current = tasks.find((t) => t.id === before.id);
      if (current)
        await sync("PATCH", current, {
          status: before.status,
          repeat: before.repeat ?? "",
        });
    },
  );
}
async function remove(task: Task) {
  const before = { ...task };
  if (!(await sync("DELETE", task))) return;
  offerUndo("Tarefa excluída.", () =>
    demo
      ? sync("RESTORE", undefined, before)
      : sync("POST", undefined, fields(before)),
  );
}
function edit(stage: Stage, task?: Task) {
  form.reset();
  get("h2").textContent = task ? "Editar tarefa" : "Nova tarefa";
  get("dialog p").textContent = "";
  for (const [key, v] of Object.entries(
    task ?? {
      status: stage,
      priority: "Média",
      category: category || "Pessoal",
      due_on: period === "Hoje" ? today : "",
    },
  )) {
    const field = form.elements.namedItem(key);
    if (field && "value" in field) field.value = String(v ?? "");
  }
  get("#delete").hidden = !task;
  get("#delete").onclick = () => {
    if (task && confirm("Excluir esta tarefa?")) void remove(task);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form)) as Partial<Task>;
    data.title = data.title?.trim();
    data.category = data.category?.trim();
    if (!data.title || !data.category) {
      get("dialog p").textContent = "Escreva um título e uma categoria.";
      return;
    }
    if (task) void change(task, data);
    else void sync("POST", undefined, data);
  };
  dialog.showModal();
}
get("#theme").onclick = () => {
  const theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("ritmo-tema", theme);
};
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
  if (task && el.closest("[data-finish]"))
    void change(task, {
      status:
        task.status === "done" ? (beforeDone()[task.id] ?? "todo") : "done",
    });
  else if (task && step)
    void change(task, { status: keys[keys.indexOf(task.status) + step] });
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
  if (task && status && status !== task.status)
    void change(task, { status: status as Stage });
};
// Só a demo tem exemplo para restaurar. O desfazer guarda o que havia antes.
if (demo) {
  const stored = [
    "ritmo-demo-tasks",
    "ritmo-focus-1-demo",
    "ritmo-focus-1-demo-estimate",
    beforeKey,
  ];
  const button = document.createElement("button");
  button.id = "restore";
  button.type = "button";
  button.textContent = "Restaurar exemplo";
  button.onclick = () => {
    const snapshot = stored.map((k) => [k, localStorage.getItem(k)]);
    sessionStorage.setItem("ritmo-desfazer", JSON.stringify(snapshot));
    for (const k of stored) localStorage.removeItem(k);
    location.reload();
  };
  get(".workspace").append(button);
  const snapshot = sessionStorage.getItem("ritmo-desfazer");
  sessionStorage.removeItem("ritmo-desfazer");
  if (snapshot)
    offerUndo("Exemplo restaurado.", () => {
      for (const [k, v] of JSON.parse(snapshot) as [string, string | null][])
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      location.reload();
    });
}
icons();
void sync();
