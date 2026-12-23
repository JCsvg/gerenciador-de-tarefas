import test from "node:test";
import assert from "node:assert/strict";
import { streaks, suggestion, weekPlan } from "./plan.ts";

const task = (id, due_on, priority = "Média") => ({
  id,
  title: "T" + id,
  category: "Estudo",
  priority,
  due_on,
  status: "todo",
});
const today = new Date(2026, 4, 14, 12);

test("a semana segue prazo e prioridade e conta as pausas", () => {
  const { days, left } = weekPlan(
    [task(1, null), task(2, "2026-05-14", "Alta")],
    () => 50,
    [25, 5, 15],
    55,
    today,
  );
  assert.deepEqual(
    days.slice(0, 2).map((d) => [d.minutes, d.items[0].task.id]),
    [
      [55, 2],
      [55, 1],
    ],
  );
  assert.equal(left.length, 0);
});

test("o que não cabe fica de fora e o atraso é marcado", () => {
  const plan = weekPlan(
    [task(1, "2026-05-14")],
    () => 250,
    [25, 5, 15],
    25,
    today,
  );
  assert.equal(plan.left[0].cycles, 3);
  assert.equal(plan.days[0].items[0].late, false);
  assert.equal(plan.days[1].items[0].late, true);
  const none = weekPlan([task(1, null)], () => 25, [25, 5, 15], 0, today);
  assert.equal(none.left[0].cycles, 1);
});

test("a sugestão usa a mediana da categoria a partir de 3 tarefas", () => {
  const log = [25, 50, 100].map((minutes, i) => ({
    end: 0,
    minutes,
    id: null,
    title: "antiga " + i,
    category: "Estudo",
  }));
  log.push({ end: 0, minutes: 500, id: null, title: "x", category: "Design" });
  assert.deepEqual(suggestion(log, task(9, null), []), {
    minutes: 50,
    tasks: 3,
    sameCategory: true,
  });
  assert.equal(suggestion([], task(9, null), []), undefined);
});

test("a sequência atual aceita o último dia sendo ontem", () => {
  const log = [10, 11, 12, 13].map((d) => ({
    end: new Date(2026, 4, d, 12).getTime(),
  }));
  assert.deepEqual(streaks(log, today), { current: 4, longest: 4 });
  assert.deepEqual(streaks(log, new Date(2026, 4, 20)), {
    current: 0,
    longest: 4,
  });
});
