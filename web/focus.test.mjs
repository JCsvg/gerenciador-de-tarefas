import { chromium } from "playwright-core";
import { preview } from "vite";
import test from "node:test";
import assert from "node:assert/strict";
test("mantém o foco pausado, registra cada ciclo uma vez e oferece pausa longa", async (t) => {
  const server = await preview({
    build: { outDir: "build/demo" },
    preview: { host: "127.0.0.1", port: 4175 },
  });
  t.after(() => server.close());
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  t.after(() => browser.close());
  const p = await browser.newPage();
  await p.clock.install({ time: new Date(2026, 4, 14, 12) });
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForSelector("article");
  await p.selectOption("#focus-task", "2");
  await p.click("#config");
  await p.fill('input[data-duration="0"]', "1");
  await p.press('input[data-duration="0"]', "Tab");
  await p.click("#toggle-focus");
  await p.clock.fastForward(20000);
  await p.click("#toggle-focus");
  const paused = await p.innerText("#clock");
  await p.reload();
  await p.waitForSelector("article");
  assert.equal(await p.innerText("#clock"), paused);
  await p.click("#toggle-focus");
  await p.clock.fastForward(42000);
  assert.match(await p.innerText("#entries"), /Estudar grafos/);
  await p.reload();
  assert.equal(await p.locator("#entries li").count(), 1);
  for (let i = 0; i < 3; i++) {
    await p.click("#cancel-focus");
    await p.click("#toggle-focus");
    await p.clock.fastForward(61000);
  }
  assert.equal(await p.locator("#entries li").count(), 4);
  assert.match(await p.innerText("#phase"), /longa/);
  await p.locator(".studio summary").click();
  assert.equal(await p.locator("#hours span").count(),24);
  await p.locator("#agenda input").first().fill("60");
  await p.locator("#budget").fill("100");
  await p.click("#mini");
  assert.equal(await p.locator(".focus-panel.mini").count(),1);
  await p.click("#mini");
  await p.click("#ambient");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("body.ambient").count(),0);
  await p.setViewportSize({ width: 360, height: 800 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
});
