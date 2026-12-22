import type { Task } from "./main";
const key = "ritmo-demo-tasks";
export function demoTasks(method: string, task?: Task, data?: object): Task[] {
  const saved = localStorage.getItem(key);
  const tasks: Task[] = saved
    ? JSON.parse(saved)
    : [
        "Revisar fluxo de cadastro",
        "Estudar grafos",
        "Preparar apresentação",
        "Testar versão mobile",
        "Organizar a semana",
        "Publicar protótipo",
      ].map((title, i) => {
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
          lock_version: 0,
        };
      });
  if (method === "POST")
    tasks.push({ ...data, id: Date.now(), lock_version: 0 } as Task);
  if (task) {
    const i = tasks.findIndex((t) => t.id === task.id);
    if (tasks[i]?.lock_version !== task.lock_version)
      throw Error("Tarefa alterada em outra aba. Atualize a página.");
    if (method === "DELETE") tasks.splice(i, 1);
    if (method === "PATCH")
      tasks[i] = { ...tasks[i], ...data, lock_version: task.lock_version + 1 };
  }
  localStorage.setItem(key, JSON.stringify(tasks));
  return tasks;
}
