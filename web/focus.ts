import { ring, unlock } from "./alarm";
import { studio } from "./studio";
import type { Task } from "./main";
import "./focus.css";
type Session = {
  end: number;
  minutes: number;
  title: string;
  id: number | null;
  category?: string;
};
type Clock = {
  phase: number;
  end: number;
  remaining: number;
  cycle: number;
  task: string;
  id: number | null;
  lengths: number[];
  span?: number;
  log: Session[];
};
const demo = import.meta.env.MODE === "demo";
const key = "ritmo-focus-1" + (demo ? "-demo" : "");
const day = (date: Date) => date.toLocaleDateString("sv-SE");
const phases = ["Foco", "Pausa curta", "Pausa longa"];
// Histórico de exemplo: tarefas antigas com 1 a 6 ciclos, mais poucas sessões das atuais.
function sampleHistory() {
  const log: Session[] = [];
  const now = new Date();
  const at = (back: number, hour: number, minute = 0) =>
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - back,
      hour,
      minute,
    );
  const subjects = [
    ["Ler artigo", "Estudo"],
    ["Ajustar layout", "Design"],
    ["Entregar módulo", "Projeto"],
  ];
  let task = 1,
    left = 0;
  for (let i = 350; i > 0; i--) {
    const date = at(i, 8 + ((i * 7) % 11));
    const n =
      date.getDay() === 0
        ? 0
        : Math.floor(5 * Math.pow(Math.sin(i * 15.47), 4));
    for (let j = 0; j < n; j++) {
      if (!left) left = 1 + (++task % 6);
      left--;
      const [name, category] = subjects[task % 3];
      log.push({
        end: date.getTime() + j * 1800000,
        minutes: 25,
        title: name + " " + task,
        id: null,
        category,
      });
    }
  }
  for (const [back, id, title, category] of [
    [2, 2, "Estudar grafos", "Estudo"],
    [1, 2, "Estudar grafos", "Estudo"],
    [1, 3, "Preparar apresentação", "Projeto"],
  ] as const)
    log.push({
      end: at(back, 20, id * 10).getTime(),
      minutes: 25,
      title,
      id,
      category,
    });
  return log.sort((a, b) => a.end - b.end);
}
function load(): Clock {
  const raw = localStorage.getItem(key);
  if (raw) return JSON.parse(raw);
  return {
    phase: 0,
    end: 0,
    remaining: 0,
    cycle: 0,
    task: "",
    id: null,
    lengths: [25, 5, 15],
    log: demo ? sampleHistory() : [],
  };
}
export function focusPanel() {
  const panel = document.createElement("section");
  panel.className = "focus-panel";
  document.querySelector(".sleeve")!.after(panel);
  panel.innerHTML = `
 <div class="focus-title"><b>Pomodoro</b><button id="config" aria-label="Configurar durações" aria-expanded="false">Ajustar</button></div>
 <div class="durations" hidden>${phases.map((p, i) => "<label>" + p + ' (min)<input type="number" min="1" max="120" data-duration="' + i + '"></label>').join("")}</div>
 <select aria-label="Tarefa de foco" id="focus-task"><option value="">Foco livre</option></select>
 <div id="phase"></div><div id="clock" role="timer"></div>
 <div class="commands"><button id="toggle-focus"></button><button id="cancel-focus"></button></div>
 <div id="news" role="status"></div>`;
  const history = document.createElement("section");
  history.className = "activity";
  document.querySelector(".filters")!.before(history);
  history.innerHTML = `<div class="focus-title"><b>Ritmo de foco</b><span id="stats"></span></div>
 <div class="scroll-days"><div class="calendar"><div id="months" aria-hidden="true"></div><div id="weeknames" aria-hidden="true"><span>Seg</span><span></span><span>Qua</span><span></span><span>Sex</span><span></span><span></span></div><div id="days"></div></div></div>
 <div class="legend">Últimas 52 semanas <span>Menos <i></i><i></i><i></i><i></i><i></i> Mais</span></div>
 <details><summary id="day-title"></summary><ul id="entries"></ul></details>
 <small>Histórico neste navegador${demo ? " · Inclui sessões de exemplo" : ""}</small>`;
  const el = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.querySelector<T>("#" + id)!;
  const choose = el<HTMLSelectElement>("focus-task");
  const toggle = el<HTMLButtonElement>("toggle-focus");
  const cancel = el<HTMLButtonElement>("cancel-focus");
  const config = el<HTMLButtonElement>("config");
  const durations = panel.querySelector<HTMLElement>(".durations")!;
  let state = load(),
    shownDay = "",
    known: Task[] = [];
  const title = document.title;
  // Um temporizador único no horário exato: em aba oculta, o intervalo atrasa.
  let alarm = 0,
    alarmAt = 0;
  const report = studio(
    panel,
    history,
    () => state,
    key,
    (end) => {
      state.id = Number(choose.value) || null;
      state.task = choose.selectedOptions[0]?.textContent || "Foco livre";
      state.end = end;
      state.span = Math.max(1, Math.round((end - Date.now()) / 60000));
      state.remaining = 0;
      save();
      render();
    },
  );
  const full = () => state.lengths[state.phase] * 60000;
  function save() {
    localStorage.setItem(key, JSON.stringify(state));
  }
  function calendar() {
    report();
    const now = new Date();
    shownDay = day(now);
    const groups = new Map<string, Session[]>();
    for (const s of state.log) {
      const d = day(new Date(s.end));
      if (!groups.has(d)) groups.set(d, []);
      groups.get(d)!.push(s);
    }
    const grid = el("days");
    grid.replaceChildren();
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
    );
    start.setDate(start.getDate() - 51 * 7 - ((start.getDay() + 6) % 7));
    let count = 0,
      minutes = 0,
      month = -1,
      index = 0;
    el("months").replaceChildren();
    for (; day(start) <= shownDay; start.setDate(start.getDate() + 1)) {
      const date = day(start),
        list = groups.get(date) || [];
      if (index % 7 === 0) {
        const label = document.createElement("span");
        const sunday = new Date(start);
        sunday.setDate(sunday.getDate() + 6);
        if (sunday.getMonth() !== month) {
          month = sunday.getMonth();
          // O primeiro mês costuma ocupar uma coluna só, sem espaço para o nome.
          if (index || sunday.getDate() <= 14)
            label.textContent = sunday
              .toLocaleDateString("pt-BR", { month: "short" })
              .replace(".", "");
        }
        el("months").append(label);
      }
      index++;
      const total = list.reduce((n, s) => n + s.minutes, 0);
      count += list.length;
      minutes += total;
      const cell = document.createElement("button");
      cell.dataset.level = String(Math.min(4, list.length));
      const label =
        start.toLocaleDateString("pt-BR") +
        " · " +
        list.length +
        (list.length === 1 ? " sessão · " : " sessões · ") +
        total +
        " min";
      cell.title = label;
      cell.setAttribute("aria-label", label);
      cell.tabIndex = -1;
      cell.onclick = () => {
        grid.querySelector("[aria-current]")?.removeAttribute("aria-current");
        grid
          .querySelector<HTMLElement>('[tabindex="0"]')
          ?.setAttribute("tabindex", "-1");
        cell.tabIndex = 0;
        cell.setAttribute("aria-current", "date");
        el("day-title").textContent = label;
        const entries = el("entries");
        entries.replaceChildren();
        for (const s of list) {
          const li = document.createElement("li");
          li.textContent =
            new Date(s.end).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            }) +
            " · " +
            s.title +
            " · " +
            s.minutes +
            " min";
          entries.append(li);
        }
        history.querySelector("details")!.open = list.length > 0;
      };
      cell.onkeydown = (e) => {
        const offset = (
          { ArrowLeft: -7, ArrowRight: 7, ArrowDown: 1, ArrowUp: -1 } as Record<
            string,
            number
          >
        )[e.key];
        if (!offset) return;
        e.preventDefault();
        const other = grid.children[
          Array.from(grid.children).indexOf(cell) + offset
        ] as HTMLElement | undefined;
        other?.focus();
        other?.click();
      };
      grid.append(cell);
      if (date === shownDay) cell.click();
    }
    el("stats").textContent =
      count +
      (count === 1 ? " sessão · " : " sessões · ") +
      Math.floor(minutes / 60) +
      "h " +
      (minutes % 60) +
      "min";
    const scroller = grid.closest(".scroll-days")!;
    scroller.scrollLeft = scroller.scrollWidth;
  }
  function render() {
    if (state.end !== alarmAt) {
      clearTimeout(alarm);
      alarmAt = state.end;
      if (alarmAt) alarm = window.setTimeout(tick, alarmAt - Date.now() + 50);
    }
    const active = !!(state.end || state.remaining);
    const left = Math.ceil(
      (state.end ? state.end - Date.now() : state.remaining || full()) / 1000,
    );
    const shown = [Math.floor(left / 60), left % 60]
      .map((n) => String(Math.max(0, n)).padStart(2, "0"))
      .join(":");
    el("clock").textContent = shown;
    document.title = state.end
      ? shown + " · " + phases[state.phase] + " | Ritmo"
      : title;
    // O braço do toca-discos avança pelos sulcos junto com a sessão.
    const span = (state.phase ? state.lengths[state.phase] : state.span) || 1;
    const sleeve = document.querySelector<HTMLElement>(".sleeve")!;
    sleeve.style.setProperty(
      "--arm",
      active && !state.phase
        ? String(Math.min(1, Math.max(0, 1 - left / (span * 60))))
        : "0",
    );
    sleeve.classList.toggle("playing", !!state.end && !state.phase);
    el("phase").textContent = phases[state.phase] + " · " + state.cycle + "/4";
    choose.disabled = active || !!state.phase;
    if (active && state.id !== null) choose.value = String(state.id);
    toggle.textContent = state.end
      ? "Pausar"
      : state.remaining
        ? "Retomar"
        : "Tocar";
    cancel.textContent = state.phase ? "Pular pausa" : "Zerar";
    cancel.disabled = !state.phase && !active;
    config.disabled = active;
    if (active) {
      durations.hidden = true;
      config.setAttribute("aria-expanded", "false");
    }
    document
      .querySelector(".vinyl")!
      .classList.toggle("spinning", !!state.end && !state.phase);
  }
  function tick() {
    if (state.end && Date.now() >= state.end) {
      // Quem reabre a página muito depois não recebe o aviso atrasado.
      if (Date.now() - state.end < 90000)
        ring(
          state.phase
            ? "Pausa concluída. Hora de focar."
            : "Foco concluído. Hora da pausa.",
        );
      if (state.phase === 0) {
        state.log.push({
          end: state.end,
          minutes: state.span ?? state.lengths[0],
          category: known.find((t) => t.id === state.id)?.category,
          id: state.id,
          title: state.task,
        });
        state.cycle++;
        state.phase = state.cycle === 4 ? 2 : 1;
        el("news").textContent = "Foco concluído! Hora de descansar.";
        calendar();
      } else {
        if (state.phase === 2) state.cycle = 0;
        state.phase = 0;
        el("news").textContent = "Pausa concluída.";
      }
      state.end = state.remaining = 0;
      save();
    }
    if (day(new Date()) !== shownDay) calendar();
    render();
  }
  toggle.onclick = () => {
    unlock();
    tick();
    el("news").textContent = "";
    if (state.end) {
      state.remaining = Math.max(1, state.end - Date.now());
      state.end = 0;
    } else {
      if (!state.remaining && !state.phase) {
        state.id = Number(choose.value) || null;
        state.task = choose.selectedOptions[0]?.textContent || "Foco livre";
        state.span = state.lengths[0];
      }
      state.end = Date.now() + (state.remaining || full());
      state.remaining = 0;
    }
    save();
    render();
  };
  cancel.onclick = () => {
    if (state.phase === 2) state.cycle = 0;
    state.end = state.remaining = state.phase = 0;
    el("news").textContent = "";
    save();
    render();
  };
  config.onclick = () => {
    durations.hidden = !durations.hidden;
    config.setAttribute("aria-expanded", String(!durations.hidden));
  };
  const inputs = panel.querySelectorAll<HTMLInputElement>("input");
  inputs.forEach((input, i) => {
    input.value = String(state.lengths[i]);
    input.onchange = () => {
      const valid = input.validity.valid && !!input.value;
      el("news").textContent = valid ? "" : "Use de 1 a 120 minutos.";
      if (valid && !state.end && !state.remaining)
        state.lengths[i] = Number(input.value);
      input.value = String(state.lengths[i]);
      save();
      render();
    };
  });
  window.addEventListener("storage", (e) => {
    if (e.key === key) {
      state = load();
      inputs.forEach((input, i) => (input.value = String(state.lengths[i])));
      calendar();
      tick();
    }
  });
  calendar();
  tick();
  setInterval(() => {
    if (state.end || shownDay !== day(new Date())) tick();
  }, 500);
  return (tasks: Task[]) => {
    known = tasks;
    report(tasks);
    const old = choose.value;
    choose.length = 1;
    for (const task of tasks.filter(
      (t) => t.status !== "done" || t.id === state.id,
    ))
      choose.add(new Option(task.title, String(task.id)));
    if (
      state.id &&
      (state.end || state.remaining) &&
      !tasks.some((t) => t.id === state.id)
    )
      choose.add(new Option(state.task, String(state.id)));
    choose.value = old;
    if (choose.selectedIndex === -1) choose.selectedIndex = 0;
    render();
  };
}
