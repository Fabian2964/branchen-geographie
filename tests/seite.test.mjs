// Bedienung im Browser. Läuft mit erfundenen Zahlen oder mit ECHT=1 mit den echten Daten.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import * as playwright from "playwright";

const docs = new URL("../docs", import.meta.url).pathname;
const typ = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml" };
let server, basis, beispiel;
before(async () => {
  beispiel = join(mkdtempSync(join(tmpdir(), "branchen-")), "b.json");
  if (!process.env.ECHT) execFileSync("python3", [new URL("beispieldaten.py", import.meta.url).pathname, beispiel]);
  server = http.createServer((q, r) => {
    let p = q.url.split("?")[0];
    if (p === "/") p = "/index.html";
    try {
      const inhalt = readFileSync(!process.env.ECHT && p === "/daten/branchen.json" ? beispiel : join(docs, p));
      r.writeHead(200, { "content-type": typ[p.split(".").pop()] ?? "" }).end(inhalt);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise(ok => server.listen(0, ok));
  basis = `http://localhost:${server.address().port}/`;
});
after(() => server.close());

for (const name of (process.env.BROWSER ?? "chromium,webkit").split(",")) test(name, async t => {
  const browser = await playwright[name].launch(process.env.CHROMIUM && name === "chromium" ? { executablePath: process.env.CHROMIUM } : {});
  t.after(() => browser.close());
  const auf = async (hash = "", o = {}) => {
    const s = await (await browser.newContext({ viewport: { width: 1100, height: 850 }, reducedMotion: "reduce", ...o })).newPage();
    s.fehler = [];
    s.on("pageerror", e => s.fehler.push(e.message));
    s.on("console", m => m.type() === "error" && s.fehler.push(m.text()));
    await s.goto(basis + hash);
    await s.waitForFunction(() => document.querySelectorAll("#landkarte [data-id]").length > 400 && document.querySelector("#quiz-wahl button"));
    return s;
  };
  const text = (s, id) => s.locator(`#${id}`).innerText();

  for (const colorScheme of ["light", "dark"]) await t.test(`barrierefrei ${colorScheme}`, async () => {
    const s = await auf("#03103-09162", { colorScheme });
    await s.locator("summary").click();
    for (const sicht of ["g", "b"]) {
      await s.locator(`[data-sicht=${sicht}]`).click();
      const { violations } = await new AxeBuilder({ page: s }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(violations.map(v => [v.id, v.nodes[0].html]), []);
    }
    assert.deepEqual(s.fehler, []);
  });
  await t.test("Suche nur mit der Tastatur", async () => {
    const s = await auf();
    await s.locator("#ort").focus();
    await s.keyboard.type("Wolfsb");
    await s.keyboard.press("ArrowDown");
    await s.keyboard.press("Enter");
    assert.equal(await text(s, "gebiet"), "Wolfsburg");
    assert.match(s.url(), /#03103$/);
  });
  await t.test("Postleitzahl führt direkt zum Kreis", async () => {
    const s = await auf();
    await s.locator("#ort").fill("61348");
    assert.equal(await text(s, "gebiet"), "Hochtaunuskreis");
    await s.locator("#ort").fill("99999");
    assert.match(await text(s, "suche-status"), /Nichts gefunden/);
  });
  await t.test("Vergleich, Karte, Legende und Quiz", async () => {
    const s = await auf("#09162");
    await s.locator("#zwilling button").click();
    assert.equal(await s.locator(".paare li").count(), 6);
    await s.locator("#gegen .textknopf").click();
    assert.ok(await s.locator(".paare li").count() >= 15);
    assert.match(s.url(), /#09162-\d{5}$/);
    await s.locator("#landkarte [data-id='03103']").dispatchEvent("click");
    assert.equal(await text(s, "gebiet"), "Wolfsburg");
    const erste = s.locator("#legende button").first();
    await erste.click();
    assert.equal(await erste.getAttribute("aria-pressed"), "true");
    assert.ok(await s.locator("#landkarte .matt").count() > 0);
    await s.locator("#quiz-wahl button").first().click();
    assert.match(await text(s, "quiz-antwort"), /Richtig|Leider/);
    assert.deepEqual(s.fehler, []);
  });
  await t.test("Bild sichern", async () => {
    const s = await auf("#03103");
    const [datei] = await Promise.all([s.waitForEvent("download"), s.locator("#bild").click()]);
    assert.equal(datei.suggestedFilename(), "branchen-03103.png");
  });
  await t.test("320 Pixel ohne Querscrollen", async () => {
    const s = await auf("#03103-09162", { viewport: { width: 320, height: 640 } });
    assert.equal(await s.evaluate(() => document.documentElement.scrollWidth), 320);
  });
});
