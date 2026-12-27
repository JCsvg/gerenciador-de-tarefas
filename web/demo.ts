import type { Task } from "./main";
import { nextDue } from "./plan";
const key = "ritmo-demo-tasks";
const titles = [
  "Revisar fluxo de cadastro",
  "Estudar grafos",
  "Preparar apresentação",
  "Testar versão mobile",
  "Organizar a semana",
  "Publicar protótipo",
];
// Prazos sempre em volta de hoje.
function example(): Task[] {
  return titles.map((title, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i - 1);
    return {
      id: i + 1,
      title,
      notes: "",
      category: ["Design", "Estudo", "Projeto"][i % 3],
      priority: ["Alta", "Média", "Baixa"][i % 3],
      due_on: date.toLocaleDateString("sv-SE"),
      status: i === 5 ? "done" : i === 1 ? "doing" : "todo",
      repeat: i === 4 ? "semanal" : "",
      lock_version: 0,
    };
  });
}
// Exemplo que ninguém editou: pode ganhar datas novas sem apagar nada.
const untouched = (tasks: Task[]) =>
  tasks.length === titles.length &&
  tasks.every((t) => t.id <= titles.length && t.lock_version === 0);

export function demoTasks(method: string, task?: Task, data?: object): Task[] {
  const saved = localStorage.getItem(key);
  let tasks: Task[] = saved ? JSON.parse(saved) : example();
  if (saved && untouched(tasks)) tasks = example();
  const fields = { ...data } as Partial<Task>;
  for (const name of ["title", "category"] as const) {
    if (fields[name] === undefined) continue;
    fields[name] = fields[name].trim();
    if (!fields[name]) throw Error("Escreva um título e uma categoria.");
  }
  if (method === "POST")
    tasks.push({ ...fields, id: Date.now(), lock_version: 0 } as Task);
  // Desfazer exclusão: a tarefa volta com o mesmo id e mantém as sessões dela.
  if (method === "RESTORE") {
    const back = data as Task;
    if (!tasks.some((t) => t.id === back.id)) {
      tasks.push(back);
      tasks.sort((a, b) => a.id - b.id);
    }
  }
  if (task) {
    const i = tasks.findIndex((t) => t.id === task.id);
    if (tasks[i]?.lock_version !== task.lock_version)
      throw Error("Tarefa alterada em outra aba. Atualize a página.");
    if (method === "DELETE") tasks.splice(i, 1);
    if (method === "PATCH") {
      const old = tasks[i];
      const next = { ...old, ...fields, lock_version: task.lock_version + 1 };
      tasks[i] = next;
      if (next.status === "done" && old.status !== "done" && next.repeat) {
        tasks.push({
          ...next,
          id: Date.now(),
          status: "todo",
          due_on: nextDue(next.due_on, next.repeat, new Date()),
          lock_version: 0,
        });
        // A repetição passa para a nova, para reabrir não duplicar.
        next.repeat = "";
      }
    }
  }
  localStorage.setItem(key, JSON.stringify(tasks));
  return tasks;
}
