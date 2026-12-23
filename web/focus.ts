import { studio } from "./studio";
import type { Task } from "./main";
import "./focus.css";
type Session = {
  end: number;
  minutes: number;
  title: string;
  id: number | null;
};
type Clock = {
  phase: number;
  end: number;
  remaining: number;
  cycle: number;
  task: string;
  id: number | null;
  lengths: number[];
  log: Session[];
};
const demo = import.meta.env.MODE === "demo";
const key = "ritmo-focus-1" + (demo ? "-demo" : "");
const day = (date: Date) => date.toLocaleDateString("sv-SE");
const phases = ["Foco", "Pausa curta", "Pausa longa"];
function sampleHistory() {
  const log: Session[] = [];
  const now = new Date();
  for (let i = 350; i > 0; i--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i,
      9,
    );
    const n =
      date.getDay() === 0
        ? 0
        : Math.floor(5 * Math.pow(Math.sin(i * 15.47), 4));
    for (let j = 0; j < n; j++)
      log.push({
        end: date.getTime() + j * 1800000,
        minutes: 25,
        title: [
          "Estudar grafos",
          "Preparar apresentação",
          "Revisar fluxo de cadastro",
        ][j % 3],
        id: [2, 3, 1][j % 3],
      });
  }
  return log;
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
 <div class="scroll-days"><div id="days"></div></div>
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
    shownDay = "";
  const report = studio(panel, history, () => state, key);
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
      minutes = 0;
    for (; day(start) <= shownDay; start.setDate(start.getDate() + 1)) {
      const date = day(start),
        list = groups.get(date) || [];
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
    grid.parentElement!.scrollLeft = grid.scrollWidth;
  }
  function render() {
    const active = !!(state.end || state.remaining);
    const left = Math.ceil(
      (state.end ? state.end - Date.now() : state.remaining || full()) / 1000,
    );
    el("clock").textContent = [Math.floor(left / 60), left % 60]
      .map((n) => String(Math.max(0, n)).padStart(2, "0"))
      .join(":");
    el("phase").textContent = phases[state.phase] + " · " + state.cycle + "/4";
    choose.disabled = active || !!state.phase;
    if (active && state.id !== null) choose.value = String(state.id);
    toggle.textContent = state.end
      ? "Pausar"
      : state.remaining
        ? "Retomar"
        : "Iniciar";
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
      if (state.phase === 0) {
        state.log.push({
          end: state.end,
          minutes: state.lengths[0],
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
    tick();
    el("news").textContent = "";
    if (state.end) {
      state.remaining = Math.max(1, state.end - Date.now());
      state.end = 0;
    } else {
      if (!state.remaining && !state.phase) {
        state.id = Number(choose.value) || null;
        state.task = choose.selectedOptions[0]?.textContent || "Foco livre";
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
      if (input.validity.valid && input.value && !state.end && !state.remaining)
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
