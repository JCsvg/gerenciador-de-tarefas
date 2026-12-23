import type { Task } from "./main";
type Log = { end: number; minutes: number; id: number | null; title: string };
type Snapshot = {
  log: Log[];
  lengths: number[];
  end: number;
  phase: number;
  task: string;
};
const text = (tag: string, value: string) => {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
};
export function studio(
  panel: HTMLElement,
  history: HTMLElement,
  get: () => Snapshot,
  storage: string,
) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const field = (id: string) => $<HTMLInputElement>(id);
  const container = document.createElement("details");
  container.className = "studio";
  container.innerHTML = `<summary>Planejamento e retrospectiva</summary>
 <div class="studio-actions"><label>Ano <select id="year"></select></label><label>Minutos disponíveis <input type="number" min="1" max="720" value="120" id="budget"></label></div>
 <div id="recap"></div><div id="hours" aria-label="Minutos de foco por hora"></div>
 <h4>Plano do dia</h4><p>Prioridade por prazo e urgência. Ajuste a estimativa de cada tarefa em minutos. As pausas entram no orçamento.</p><div id="agenda"></div>`;
  history.append(container);
  const row = document.createElement("div");
  row.className = "studio-actions";
  row.innerHTML = `<button id="mini">Flutuar</button><button id="ambient">Ambiente</button><button id="room">Estudar juntos</button><small id="sync"></small>`;
  panel.append(row);
  const estKey = storage + "-estimate";
  const estimates: Record<number, number> = JSON.parse(
    localStorage.getItem(estKey) || "{}",
  );
  const year = $<HTMLSelectElement>("year");
  let tasks: Task[] = [];
  function render() {
    const { log, lengths } = get();
    const y = new Date().getFullYear();
    const years = [
      ...new Set([y, ...log.map((s) => new Date(s.end).getFullYear())]),
    ].sort((a, b) => b - a);
    if (year.options.length !== years.length)
      year.replaceChildren(
        ...years.map((n) => new Option(String(n), String(n))),
      );
    const sessions = log.filter(
      (s) => new Date(s.end).getFullYear() === +year.value,
    );
    const hours = Array<number>(24).fill(0),
      days = new Set<string>(),
      titles = new Map<string, number>();
    for (const s of sessions) {
      const d = new Date(s.end - s.minutes * 60000);
      hours[d.getHours()] += s.minutes;
      days.add(d.toDateString());
      titles.set(s.title, (titles.get(s.title) || 0) + s.minutes);
    }
    const best = Math.max(...hours);
    const top = [...titles].sort((a, b) => b[1] - a[1])[0];
    $("recap").textContent = sessions.length
      ? sessions.length +
        " sessões · " +
        hours.reduce((a, b) => a + b, 0) +
        " min · " +
        days.size +
        " dias de foco · Pico às " +
        hours.indexOf(best) +
        "h · Mais tempo em " +
        top[0]
      : "Sem sessões neste ano.";
    const hoursPanel = $("hours");
    hoursPanel.replaceChildren(
      ...hours.map((n, i) => {
        const bar = text("span", i % 3 === 0 ? i + "h" : "");
        bar.title = i + "h · " + n + " min";
        bar.style.setProperty("--ratio", (n / (best || 1)) * 80 + "px");
        return bar;
      }),
    );
    let available = Math.max(0, Math.min(720, +field("budget").value)),
      cycles = 0;
    const rank = ["Alta", "Média", "Baixa"];
    const rows = tasks
      .slice()
      .sort(
        (a, b) =>
          Number(a.status === "done") - Number(b.status === "done") ||
          (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") ||
          rank.indexOf(a.priority) - rank.indexOf(b.priority),
      );
    $("agenda").replaceChildren(
      ...rows.map((t) => {
        const total = log
            .filter((s) => s.id === t.id)
            .reduce((v, s) => v + s.minutes, 0),
          planned = estimates[t.id] ?? lengths[0];
        const line = document.createElement("div");
        const input = document.createElement("input");
        input.type = "number";
        input.min = "1";
        input.max = "1440";
        input.value = String(planned);
        input.ariaLabel = "Estimativa de " + t.title;
        input.onchange = () => {
          estimates[t.id] = Math.max(
            1,
            Math.min(1440, Math.round(+input.value)),
          );
          localStorage.setItem(estKey, JSON.stringify(estimates));
          render();
        };
        const pending = t.status === "done" ? 0 : Math.max(0, planned - total);
        let focus = 0;
        for (let i = 0; i < Math.ceil(pending / lengths[0]); i++) {
          const minutes =
            lengths[0] + (cycles === 0 ? 0 : lengths[cycles % 4 ? 1 : 2]);
          if (available < minutes) break;
          available -= minutes;
          cycles++;
          focus++;
        }
        const button = document.createElement("button");
        button.textContent = focus
          ? focus + "× foco"
          : t.status === "done"
            ? "Concluída"
            : pending
              ? "Depois"
              : "Reestimar";
        button.disabled = t.status === "done";
        button.onclick = () => {
          const choose = $<HTMLSelectElement>("focus-task");
          if (choose.disabled) {
            $("sync").textContent = "Termine o ciclo ativo primeiro.";
            return;
          }
          choose.value = String(t.id);
          panel.scrollIntoView({ block: "center" });
          $("toggle-focus").focus();
        };
        line.append(
          text("b", t.title),
          input,
          text("span", total + " min feitos · " + (total - planned) + " min"),
          button,
        );
        return line;
      }),
    );
  }
  year.onchange = render;
  field("budget").onchange = render;
  let mini = false;
  $("mini").onclick = () => {
    mini = !mini;
    panel.classList.toggle("mini", mini);
    $("mini").textContent = mini ? "Fixar na página" : "Flutuar";
  };
  let context: AudioContext | undefined;
  const close = () => {
    if (context) void context.close();
    context = undefined;
    $("ambient").textContent = "Ambiente";
    document.body.classList.remove("ambient");
  };
  $("ambient").onclick = () => {
    if (context) {
      close();
      return;
    }
    document.body.classList.add("ambient");
    $("ambient").textContent = "Sair do ambiente";
    if (!window.AudioContext) return;
    context = new AudioContext();
    const data = context.createBuffer(
        1,
        context.sampleRate * 4,
        context.sampleRate,
      ),
      samples = data.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < samples.length; i++) {
      prev = 0.96 * prev + 0.04 * (Math.random() * 2 - 1);
      samples[i] = prev * 0.4;
    }
    const source = context.createBufferSource();
    source.buffer = data;
    source.loop = true;
    source.connect(context.destination);
    source.start();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  const share = $("room");
  let end = Number(new URLSearchParams(location.hash.slice(1)).get("ate"));
  function sync() {
    const remaining = Math.ceil((end - Date.now()) / 1000);
    if (!Number.isSafeInteger(end) || !end || remaining > 7200) return;
    $("sync").textContent =
      remaining > 0
        ? "Sala por link · " +
          Math.floor(remaining / 60) +
          ":" +
          String(remaining % 60).padStart(2, "0")
        : "Sessão compartilhada encerrada";
  }
  share.onclick = async () => {
    const clock = get();
    end =
      clock.end && !clock.phase
        ? clock.end
        : Date.now() + clock.lengths[0] * 60000;
    const link = location.href.split("#")[0] + "#ate=" + end;
    historyUrl(link);
    sync();
    try {
      await navigator.clipboard.writeText(link);
      share.textContent = "Link copiado";
    } catch {
      window.prompt("Link para a mesma contagem", link);
    }
  };
  function historyUrl(link: string) {
    window.history.replaceState(null, "", link);
  }
  share.title =
    "Compartilha a mesma hora de término. Cada pessoa controla suas tarefas e pausas.";
  sync();
  setInterval(sync, 1000);
  return (next?: Task[]) => {
    if (next) tasks = next;
    render();
  };
}
