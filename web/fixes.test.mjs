import { chromium } from "playwright-core";
import { preview } from "vite";
import test from "node:test";
import assert from "node:assert/strict";
import { nextDue, weekPlan } from "./plan.ts";

test("tarefa sem prazo entra na semana depois das que têm data", () => {
  const task = (id, due_on) => ({
    id,
    title: "T" + id,
    category: "Estudo",
    priority: "Média",
    due_on,
    status: "todo",
  });
  const { days } = weekPlan(
    [task(1, ""), task(2, "2026-05-10")],
    () => 25,
    [25, 5, 15],
    55,
    new Date(2026, 4, 14, 12),
  );
  assert.deepEqual(
    days[0].items.map((i) => i.task.id),
    [2, 1],
  );
});

test("a próxima data da recorrência fica depois de hoje", () => {
  const today = new Date(2026, 4, 14, 12);
  assert.equal(nextDue("2026-05-14", "diaria", today), "2026-05-15");
  assert.equal(nextDue("2026-04-01", "semanal", today), "2026-05-20");
  assert.equal(nextDue("", "semanal", today), "2026-05-21");
  const january = new Date(2026, 0, 31, 12);
  assert.equal(nextDue("2026-01-31", "mensal", january), "2026-02-28");
});

let server, browser, url;
test.before(async () => {
  server = await preview({
    build: { outDir: "build/demo" },
    preview: { host: "127.0.0.1", port: 4177 },
  });
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
});
test.after(async () => {
  await browser?.close();
  await server?.close();
});
async function open(width = 1280, hash = "") {
  const context = await browser.newContext({
    viewport: { width, height: 850 },
  });
  const p = await context.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.clock.install({ time: new Date(2026, 4, 14, 12) });
  await p.goto(url + hash);
  await p.waitForSelector("article");
  return p;
}
// Na demo o salvamento é assíncrono: espera a tela mostrar antes de seguir.
const see = (p, selector) => p.waitForSelector(selector);
const gone = (p, selector) =>
  p.waitForSelector(selector, { state: "detached" });
const count = (p) => p.locator("#summary").innerText();
const stage = (p, id) =>
  p.locator(`article[data-id="${id}"]`).getAttribute("class");
async function create(p, title, extra = {}) {
  await p.click("#add");
  await p.fill("input[name=title]", title);
  for (const [name, value] of Object.entries(extra))
    await p.locator(`dialog [name=${name}]`).selectOption(value);
  await p.click("form .primary");
  if (title.trim()) await p.waitForSelector("dialog", { state: "hidden" });
}

test("título só com espaços é recusado", async () => {
  const p = await open();
  await create(p, "   ");
  assert.match(await p.locator("dialog p").innerText(), /título/);
  await p.click("#close");
  assert.equal(await count(p), "1 de 6 concluídas");
});

test("a busca ignora acento", async () => {
  const p = await open();
  await p.fill("#search", "apresentacao");
  assert.equal(await p.locator("article").count(), 1);
});

test("quem cria a sala começa a contar e o botão volta ao nome", async () => {
  const p = await open();
  await p.click("#room");
  await p.clock.runFor(5000);
  assert.match(await p.locator("#clock").innerText(), /^24:5\d$/);
  assert.equal(await p.locator("#room").innerText(), "Estudar juntos");
});

test("exemplo não editado ganha datas novas, o editado é preservado", async () => {
  const p = await open();
  await p.clock.setSystemTime(new Date(2026, 6, 2, 12));
  await p.reload();
  await p.waitForSelector("article");
  assert.match(await p.locator("#deadlines").innerText(), /Hoje\s*1/);
  await create(p, "Minha");
  await p.clock.setSystemTime(new Date(2026, 7, 2, 12));
  await p.reload();
  await p.waitForSelector("article");
  assert.equal(await count(p), "1 de 7 concluídas");
  assert.match(await p.locator("#deadlines").innerText(), /Hoje\s*0/);

  await p.click("#restore");
  await p.waitForSelector("#undo:not([hidden])");
  assert.equal(await count(p), "1 de 6 concluídas");
  assert.match(await p.locator("#deadlines").innerText(), /Hoje\s*1/);
  await p.click("#undo button");
  await p.waitForSelector("article:has-text('Minha')");
  assert.equal(await count(p), "1 de 7 concluídas");
});

test("reabrir devolve a tarefa à etapa em que estava", async () => {
  const p = await open();
  await p.click('article[data-id="2"] [data-finish]');
  await see(p, 'article[data-id="2"].done');
  await p.click('article[data-id="2"] [data-finish]');
  await see(p, 'article[data-id="2"].doing');
});

test("duração fora do limite é explicada", async () => {
  const p = await open();
  await p.click("#config");
  await p.fill('[data-duration="0"]', "200");
  await p.press('[data-duration="0"]', "Tab");
  assert.equal(await p.locator("#news").innerText(), "Use de 1 a 120 minutos.");
});

test("o fim do ciclo avisa só com a opção ligada", async () => {
  const p = await open();
  await p.evaluate(() => {
    window.sent = [];
    window.Notification = class {
      static permission = "granted";
      constructor(title, options) {
        window.sent.push(options.body);
      }
    };
  });
  await p.click("#toggle-focus");
  await p.clock.fastForward("25:01");
  assert.deepEqual(await p.evaluate(() => window.sent), []);
  await p.click("#cancel-focus");
  await p.click("#alarm");
  assert.equal(await p.getAttribute("#alarm", "aria-pressed"), "true");
  await p.click("#toggle-focus");
  await p.clock.fastForward("25:01");
  assert.deepEqual(await p.evaluate(() => window.sent), [
    "Foco concluído. Hora da pausa.",
  ]);
});

test("desfazer traz de volta exclusão e conclusão", async () => {
  const p = await open(390);
  await p.click('article[data-id="3"] button.task');
  await p.click("#delete");
  await p.waitForSelector("#undo:not([hidden])");
  assert.equal(await count(p), "1 de 5 concluídas");
  await p.click("#undo button");
  await see(p, 'article[data-id="3"]');
  assert.equal(await count(p), "1 de 6 concluídas");
  await p.click('article[data-id="2"] [data-finish]');
  await see(p, 'article[data-id="2"].done');
  await p.click("#undo button");
  await see(p, 'article[data-id="2"].doing');
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(p.errors, []);
});

test("concluir tarefa recorrente cria a próxima e desfazer remove", async () => {
  const p = await open(390);
  await create(p, "Regar", { repeat: "diaria" });
  await p.click('article:has-text("Regar") [data-finish]');
  await see(p, "#undo:not([hidden])");
  assert.equal(await p.locator('article:has-text("Regar")').count(), 2);
  assert.equal(await count(p), "2 de 8 concluídas");
  assert.match(await p.locator("#undo span").innerText(), /Próxima em 15\/05/);
  assert.match(
    await p.locator('article.todo:has-text("Regar")').innerText(),
    /diária/,
  );
  await p.click("#undo button");
  await gone(p, 'article.done:has-text("Regar")');
  await see(p, 'article.todo:has-text("Regar"):has-text("diária")');
  assert.equal(await p.locator('article:has-text("Regar")').count(), 1);
  assert.equal(await count(p), "1 de 7 concluídas");
  assert.match(await p.locator('article:has-text("Regar")').innerText(), /diá/);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
});
