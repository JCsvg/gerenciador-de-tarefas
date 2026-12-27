// Regras puras de planejamento e retrospectiva, sem acesso ao navegador.
export type Log = {
  end: number;
  minutes: number;
  id: number | null;
  title: string;
  category?: string;
};
export type Item = {
  id: number;
  title: string;
  category: string;
  priority: string;
  due_on: string | null;
  status: string;
};
export const day = (date: Date) => date.toLocaleDateString("sv-SE");
const rank = ["Alta", "Média", "Baixa"];
export const byUrgency = (a: Item, b: Item) =>
  Number(a.status === "done") - Number(b.status === "done") ||
  (a.due_on || "9999").localeCompare(b.due_on || "9999") ||
  rank.indexOf(a.priority) - rank.indexOf(b.priority);

/** Minúsculas e sem acento, para a busca. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Próxima data de uma tarefa recorrente, sempre depois de hoje. */
export function nextDue(due: string | null, repeat: string, today: Date) {
  const base = new Date((due || day(today)) + "T12:00");
  const step = (n: number) => {
    const date = new Date(base);
    if (repeat === "mensal") {
      date.setDate(1);
      date.setMonth(base.getMonth() + n);
      const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      date.setDate(Math.min(base.getDate(), last.getDate()));
    } else date.setDate(base.getDate() + n * (repeat === "semanal" ? 7 : 1));
    return day(date);
  };
  let n = 1;
  while (step(n) <= day(today)) n++;
  return step(n);
}

/** Distribui os ciclos pendentes em 7 dias. As pausas entram no tempo do dia. */
export function weekPlan<T extends Item>(
  tasks: T[],
  pending: (task: T) => number,
  lengths: number[],
  budget: number,
  today: Date,
) {
  const [focus, short, long] = lengths;
  const days = Array.from({ length: 7 }, (_, i) => ({
    date: day(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12),
    ),
    minutes: 0,
    cycles: 0,
    items: [] as { task: T; cycles: number; late: boolean }[],
  }));
  const left: { task: T; cycles: number }[] = [];
  let d = 0;
  for (const task of tasks.slice().sort(byUrgency)) {
    if (task.status === "done") continue;
    let cycles = Math.ceil(pending(task) / focus);
    while (cycles > 0 && d < 7) {
      const target = days[d];
      const cost =
        focus +
        (target.cycles === 0 ? 0 : target.cycles % 4 === 0 ? long : short);
      if (target.minutes + cost > budget) {
        d++;
        continue;
      }
      target.minutes += cost;
      target.cycles++;
      cycles--;
      const last = target.items.at(-1);
      if (last?.task === task) last.cycles++;
      else
        target.items.push({
          task,
          cycles: 1,
          late: !!task.due_on && task.due_on < target.date,
        });
    }
    if (cycles) left.push({ task, cycles });
  }
  return { days, left };
}

/** Mediana do tempo gasto em tarefas anteriores, da mesma categoria se houver 3. */
export function suggestion(log: Log[], task: Item, open: Item[]) {
  const skip = new Set(
    open.filter((t) => t.status !== "done").map((t) => t.id),
  );
  const groups = new Map<string, { minutes: number; category?: string }>();
  for (const s of log) {
    if (s.id === task.id || (s.id !== null && skip.has(s.id))) continue;
    if (s.id === null && s.title === "Foco livre") continue;
    const k = s.id === null ? s.title : String(s.id);
    const g = groups.get(k) || { minutes: 0, category: s.category };
    g.minutes += s.minutes;
    groups.set(k, g);
  }
  const all = [...groups.values()];
  const same = all.filter((g) => g.category === task.category);
  const base = same.length >= 3 ? same : all;
  if (!base.length) return;
  const values = base.map((g) => g.minutes).sort((a, b) => a - b);
  return {
    minutes: values[Math.floor((values.length - 1) / 2)],
    tasks: base.length,
    sameCategory: base === same,
  };
}

/** Sequência atual (até hoje ou ontem) e maior sequência de dias com foco. */
export function streaks(log: { end: number }[], today: Date) {
  const days = new Set(log.map((s) => day(new Date(s.end))));
  const previous = (value: string) => {
    const date = new Date(value + "T12:00");
    date.setDate(date.getDate() - 1);
    return day(date);
  };
  let longest = 0;
  const length = new Map<string, number>();
  for (const d of [...days].sort()) {
    const n = (length.get(previous(d)) || 0) + 1;
    length.set(d, n);
    longest = Math.max(longest, n);
  }
  const now = day(today);
  return {
    current: length.get(now) ?? length.get(previous(now)) ?? 0,
    longest,
  };
}
