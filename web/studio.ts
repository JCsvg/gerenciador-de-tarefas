import { alarmOn, setAlarm } from "./alarm";
import type { Task } from "./main";
import {
  byUrgency,
  day,
  streaks,
  suggestion,
  weekPlan,
  type Log,
} from "./plan";
import { play, sounds } from "./sound";
type Snapshot = {
  log: Log[];
  lengths: number[];
  end: number;
  remaining: number;
  phase: number;
  task: string;
};
type PictureInPicture = {
  requestWindow(size: { width: number; height: number }): Promise<Window>;
};
const text = (tag: string, value: string) => {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
};
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const months = "Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez".split(" ");
const time = (minutes: number) =>
  Math.floor(minutes / 60) + "h " + (minutes % 60) + "min";

export function studio(
  panel: HTMLElement,
  history: HTMLElement,
  get: () => Snapshot,
  storage: string,
  join: (end: number) => void,
) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const field = (id: string) => $<HTMLInputElement>(id);
  const container = document.createElement("details");
  container.className = "studio";
  container.innerHTML = `<summary>Planejamento e retrospectiva</summary>
 <h4>Retrospectiva</h4>
 <div class="studio-actions"><label>Período <select id="period"></select></label><label>Meta semanal (min) <input type="number" min="25" max="5000" id="goal"></label></div>
 <p id="week-goal"></p>
 <div id="recap"></div>
 <ul id="badges" aria-label="Conquistas"></ul>
 <h5>Foco por categoria</h5><div id="projects"></div>
 <h5>Por hora do dia</h5><div id="hours" class="bars" aria-label="Minutos de foco por hora"></div>
 <h5>Por dia da semana</h5><div id="weekdays" class="bars" aria-label="Minutos de foco por dia da semana"></div>
 <h4>Estimado e realizado</h4><p>Ajuste a estimativa de cada tarefa em minutos. A sugestão usa a mediana do tempo gasto em tarefas anteriores.</p><div id="estimates"></div>
 <h4>Semana planejada</h4><p>Ordem por prazo e prioridade, com as pausas dentro do tempo de cada dia.</p>
 <div class="studio-actions"><label>Minutos por dia <input type="number" min="0" max="720" value="120" id="budget"></label></div>
 <ol id="week"></ol><p id="overflow" role="status"></p>`;
  history.append(container);
  const row = document.createElement("div");
  row.className = "studio-actions deck-actions";
  row.innerHTML = `<button id="alarm" aria-pressed="${alarmOn()}">Avisar no fim</button><button id="mini">Flutuar</button><button id="ambient" aria-pressed="false">Ambiente</button><select id="sound" aria-label="Som ambiente">${Object.entries(
    sounds,
  )
    .map(([k, v]) => `<option value="${k}">${v}</option>`)
    .join(
      "",
    )}</select><button id="room">Estudar juntos</button><button id="join" hidden>Entrar na contagem</button><small id="sync"></small><time id="now"></time>`;
  panel.append(row);
  $("alarm").onclick = () => {
    setAlarm(!alarmOn());
    $("alarm").setAttribute("aria-pressed", String(alarmOn()));
  };
  const estKey = storage + "-estimate";
  const goalKey = storage + "-goal";
  // A demo já vem com estimativas, para a semana planejada ter o que distribuir.
  const estimates: Record<number, number> = JSON.parse(
    localStorage.getItem(estKey) ||
      (storage.endsWith("-demo")
        ? '{"1":50,"2":75,"3":125,"4":50,"5":50}'
        : "{}"),
  );
  const period = $<HTMLSelectElement>("period");
  field("goal").value = localStorage.getItem(goalKey) || "600";
  let tasks: Task[] = [];

  function bars(id: string, values: number[], names: (i: number) => string) {
    const best = Math.max(1, ...values);
    $(id).replaceChildren(
      ...values.map((n, i) => {
        const bar = text("span", names(i));
        bar.title = (names(i) || i + "h") + " · " + n + " min";
        bar.style.setProperty("--ratio", (n / best) * 80 + "px");
        return bar;
      }),
    );
  }

  function recap() {
    const { log } = get();
    const now = new Date();
    const keys = new Set<string>([String(now.getFullYear())]);
    for (const s of log) {
      const d = day(new Date(s.end));
      keys.add(d.slice(0, 4));
      keys.add(d.slice(0, 7));
    }
    const sorted = [...keys].sort().reverse();
    if (sorted.join() !== Array.from(period.options, (o) => o.value).join()) {
      const old = period.value;
      period.replaceChildren(
        ...sorted.map(
          (k) =>
            new Option(
              k.length === 4
                ? "Ano " + k
                : months[+k.slice(5) - 1] + " " + k.slice(0, 4),
              k,
            ),
        ),
      );
      period.value = sorted.includes(old) ? old : String(now.getFullYear());
    }
    const sessions = log.filter((s) =>
      day(new Date(s.end)).startsWith(period.value),
    );
    const hours = Array<number>(24).fill(0),
      week = Array<number>(7).fill(0),
      days = new Set<string>(),
      titles = new Map<string, number>(),
      categories = new Map<string, number>();
    let total = 0;
    for (const s of sessions) {
      const d = new Date(s.end - s.minutes * 60000);
      total += s.minutes;
      hours[d.getHours()] += s.minutes;
      week[d.getDay()] += s.minutes;
      days.add(day(d));
      titles.set(s.title, (titles.get(s.title) || 0) + s.minutes);
      const c = s.category || "Sem categoria";
      categories.set(c, (categories.get(c) || 0) + s.minutes);
    }
    const top = [...titles].sort((a, b) => b[1] - a[1])[0];
    const streak = streaks(sessions, now);
    const facts: [string, string][] = sessions.length
      ? [
          ["Sessões", String(sessions.length)],
          ["Tempo", time(total)],
          ["Dias de foco", String(days.size)],
          ["Pico", "às " + hours.indexOf(Math.max(...hours)) + "h"],
          ["Melhor dia", weekdays[week.indexOf(Math.max(...week))]],
          ["Maior sequência", streak.longest + " dias"],
          ["Mais tocada", top[0]],
        ]
      : [["Sessões", "nenhuma neste período"]];
    const list = document.createElement("dl");
    for (const [name, value] of facts) {
      const box = document.createElement("div");
      box.append(text("dt", name), text("dd", value));
      list.append(box);
    }
    $("recap").replaceChildren(list);
    const badges: [boolean, string][] = [
      [sessions.length >= 1, "Primeira faixa"],
      [sessions.length >= 25, "25 sessões"],
      [sessions.length >= 100, "100 sessões"],
      [total >= 1200, "20 horas de foco"],
      [streak.longest >= 5, "5 dias seguidos"],
    ];
    $("badges").replaceChildren(
      ...badges.filter(([ok]) => ok).map(([, name]) => text("li", name)),
    );
    const most = Math.max(1, ...categories.values());
    $("projects").replaceChildren(
      ...[...categories]
        .sort((a, b) => b[1] - a[1])
        .map(([name, minutes]) => {
          const line = text("div", name + " · " + time(minutes));
          line.style.setProperty("--share", (minutes / most) * 100 + "%");
          return line;
        }),
    );
    bars("hours", hours, (i) => (i % 3 === 0 ? i + "h" : ""));
    bars("weekdays", week, (i) => weekdays[i]);

    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ((now.getDay() + 6) % 7),
    );
    const done = log
      .filter((s) => s.end >= monday.getTime())
      .reduce((n, s) => n + s.minutes, 0);
    const goal = Math.max(1, +field("goal").value || 600);
    const meter = document.createElement("progress");
    meter.max = goal;
    meter.value = Math.min(goal, done);
    meter.ariaLabel = "Meta semanal";
    $("week-goal").replaceChildren(
      `Esta semana: ${done} de ${goal} min, sequência atual de ${streaks(log, now).current} dias. `,
      meter,
    );
  }

  function planning() {
    const { log, lengths } = get();
    const spent = (id: number) =>
      log.filter((s) => s.id === id).reduce((v, s) => v + s.minutes, 0);
    const planned = (t: Task) => estimates[t.id] ?? lengths[0];
    const pending = (t: Task) => Math.max(0, planned(t) - spent(t.id));
    const store = (t: Task, value: number) => {
      estimates[t.id] = Math.max(1, Math.min(1440, Math.round(value)));
      localStorage.setItem(estKey, JSON.stringify(estimates));
      planning();
    };
    $("estimates").replaceChildren(
      ...tasks
        .slice()
        .sort(byUrgency)
        .map((t) => {
          const total = spent(t.id);
          const line = document.createElement("div");
          const input = document.createElement("input");
          input.type = "number";
          input.min = "1";
          input.max = "1440";
          input.value = String(planned(t));
          input.ariaLabel = "Estimativa de " + t.title;
          input.onchange = () => store(t, +input.value);
          const button = document.createElement("button");
          button.textContent =
            t.status === "done"
              ? "Concluída"
              : pending(t)
                ? "Focar"
                : "Reestimar";
          button.disabled = t.status === "done";
          button.onclick = () => {
            if (!pending(t)) return input.focus();
            const choose = $<HTMLSelectElement>("focus-task");
            if (choose.disabled) {
              $("sync").textContent = "Termine o ciclo ativo primeiro.";
              return;
            }
            choose.value = String(t.id);
            panel.scrollIntoView({ block: "center" });
            $("toggle-focus").focus();
          };
          const balance = planned(t) - total;
          line.append(
            text("b", t.title),
            input,
            text(
              "span",
              total +
                " min feitos, " +
                (balance >= 0 ? "faltam " + balance : "passou " + -balance) +
                " min",
            ),
            button,
          );
          const hint = t.status !== "done" && suggestion(log, t, tasks);
          if (hint && hint.minutes !== planned(t)) {
            const use = document.createElement("button");
            use.className = "hint";
            const count = Math.ceil(hint.minutes / lengths[0]);
            use.textContent = `Sugestão: ${count} ${count === 1 ? "pomodoro" : "pomodoros"} (${hint.minutes} min, base em ${hint.tasks} ${hint.sameCategory ? "tarefas de " + t.category : "tarefas anteriores"})`;
            use.onclick = () => store(t, hint.minutes);
            line.append(use);
          }
          return line;
        }),
    );
    const budget = Math.max(0, Math.min(720, +field("budget").value));
    const { days, left } = weekPlan(
      tasks,
      pending,
      lengths,
      budget,
      new Date(),
    );
    $("week").replaceChildren(
      ...days.map((d) => {
        const li = document.createElement("li");
        const date = new Date(d.date + "T12:00");
        li.append(
          text(
            "b",
            weekdays[date.getDay()] +
              " " +
              date.toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
              }) +
              ", " +
              d.minutes +
              " min",
          ),
        );
        for (const item of d.items)
          li.append(
            text(
              "span",
              item.cycles +
                "× " +
                item.task.title +
                (item.late ? " (depois do prazo)" : ""),
            ),
          );
        if (!d.items.length) li.append(text("span", "Livre"));
        return li;
      }),
    );
    $("overflow").textContent = left.length
      ? "Não coube na semana: " +
        left.map((l) => l.cycles + "× " + l.task.title).join(", ")
      : "";
  }

  function render() {
    recap();
    planning();
  }
  period.onchange = recap;
  field("goal").onchange = () => {
    localStorage.setItem(goalKey, field("goal").value);
    recap();
  };
  field("budget").onchange = planning;

  // Janela flutuante real (Document Picture-in-Picture), com painel fixo como reserva.
  let floating: Window | undefined;
  let mini = false;
  $("mini").onclick = async () => {
    if (floating) return floating.close();
    const pip = (
      window as unknown as { documentPictureInPicture?: PictureInPicture }
    ).documentPictureInPicture;
    if (pip && !mini) {
      try {
        const win = await pip.requestWindow({ width: 260, height: 180 });
        floating = win;
        const body = win.document.body;
        body.style.cssText =
          "font:14px system-ui;text-align:center;background:#704ad4;color:#faf1ff";
        const phase = win.document.createElement("div");
        const clock = win.document.createElement("div");
        clock.style.cssText = "font:900 56px Impact,sans-serif";
        const button = win.document.createElement("button");
        button.style.cssText =
          "background:#d7fa8c;color:#32204d;border:0;padding:8px 22px;font-weight:700";
        body.append(phase, clock, button);
        const update = () => {
          phase.textContent = $("phase").textContent;
          clock.textContent = $("clock").textContent;
          button.textContent = $("toggle-focus").textContent;
        };
        button.onclick = () => {
          $("toggle-focus").click();
          update();
        };
        update();
        const timer = setInterval(update, 500);
        $("mini").textContent = "Fechar janela";
        win.addEventListener("pagehide", () => {
          clearInterval(timer);
          floating = undefined;
          $("mini").textContent = "Flutuar";
        });
        return;
      } catch {
        floating = undefined;
      }
    }
    mini = !mini;
    panel.classList.toggle("mini", mini);
    $("mini").textContent = mini ? "Fixar na página" : "Flutuar";
  };

  let stop: (() => void) | undefined;
  const clockNow = () =>
    ($("now").textContent = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }));
  const close = () => {
    stop?.();
    stop = undefined;
    $("ambient").textContent = "Ambiente";
    $("ambient").setAttribute("aria-pressed", "false");
    document.body.classList.remove("ambient");
  };
  $("ambient").onclick = () => {
    if (stop) return close();
    document.body.classList.add("ambient");
    $("ambient").textContent = "Sair do ambiente";
    $("ambient").setAttribute("aria-pressed", "true");
    clockNow();
    stop = play($<HTMLSelectElement>("sound").value);
  };
  $("sound").onchange = () => {
    if (!stop) return;
    stop();
    stop = play($<HTMLSelectElement>("sound").value);
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  const share = $("room");
  const read = () =>
    Number(new URLSearchParams(location.hash.slice(1)).get("ate"));
  let end = read();
  function sync() {
    if (stop) clockNow();
    const remaining = Math.ceil((end - Date.now()) / 1000);
    const valid = Number.isSafeInteger(end) && !!end && remaining <= 7200;
    const clock = get();
    $("join").hidden = !(
      valid &&
      remaining > 0 &&
      !clock.end &&
      !clock.remaining &&
      !clock.phase
    );
    if (!valid) return;
    $("sync").textContent =
      remaining > 0
        ? "Sala por link, termina em " +
          Math.floor(remaining / 60) +
          ":" +
          String(remaining % 60).padStart(2, "0")
        : "Sessão compartilhada encerrada";
    if (clock.phase && remaining > 0)
      $("sync").textContent += ". Sua pausa continua.";
  }
  $("join").onclick = () => {
    if (end > Date.now()) join(end);
    sync();
  };
  window.addEventListener("hashchange", () => {
    end = read();
    sync();
  });
  share.onclick = async () => {
    // Quem chama a sala entra nela: o próprio relógio começa junto.
    const idle = !get().phase && !get().end;
    if (idle && !get().remaining && end > Date.now() + 1000) join(end);
    else if (idle) $("toggle-focus").click();
    const clock = get();
    end =
      clock.end && !clock.phase
        ? clock.end
        : Date.now() + clock.lengths[0] * 60000;
    const link = location.href.split("#")[0] + "#ate=" + end;
    window.history.replaceState(null, "", link);
    sync();
    try {
      await navigator.clipboard.writeText(link);
      share.textContent = "Link copiado";
      setTimeout(() => (share.textContent = "Estudar juntos"), 2500);
    } catch {
      window.prompt("Link para a mesma contagem", link);
    }
  };
  share.title =
    "Compartilha a mesma hora de término. Cada pessoa controla suas tarefas e pausas.";
  sync();
  setInterval(sync, 1000);
  return (next?: Task[]) => {
    if (next) tasks = next;
    render();
  };
}
