import test from "node:test";
import assert from "node:assert/strict";
import { abstand, anteil, geheimerWandel, industrieRest, langfristig, jederWievielte, rangliste, stufe, suche, wandel, wertVon, zwilling } from "../docs/rechnen.js";
import { zuAlt } from "../docs/aktuell.js";

const blaetter = ["C2", "C3", "G"];
const k = (id, name, b, o = []) => ({ id, name, s: 100, v: 100, b, p: b, m: [90, 100], o });
const a = k("01001", "Flensburg", [30, 10, 60]), b = k("01002", "Kiel", [31, 9, 60]), c = k("09162", "München", [5, 5, 90]);
const x = k("03103", "Wolfsburg", [null, null, 40], [[[0, 1], 60]]);
const de = { s: 1000, b: [100, 100, 800] };

test("Anteil, Abstand und Wandel", () => {
  assert.equal(anteil(a, 0), 30);
  assert.equal(anteil(x, 0), null);
  assert.equal(abstand(a, 0, de), 20);
  assert.equal(wandel(110, 100).toFixed(4), "10.0000");
});
test("Wandel gesperrter Branchen als Rest", () => {
  assert.equal(geheimerWandel({ s: 90, v: 100, b: [null, 40], p: [58, 42] }), -8);
  assert.equal(geheimerWandel({ s: 90, v: 100, b: [50, 40], p: [58, 42] }), null);
});
test("Verlauf beginnt beim ersten Jahr mit Daten", () => {
  assert.deepEqual(langfristig({ m: [null, 50, 55] }, { m: [80, 100, 120] }), { start: 1, jahr: 2017, eigen: wandel(55, 50), bund: wandel(120, 100) });
});
test("Geheime Industrie zählt zusammen", () => {
  assert.equal(industrieRest(x, blaetter)[1], 60);
  assert.equal(wertVon(x, "X", blaetter), 60);
});
test("Wortlaut der Anteile", () => {
  assert.equal(jederWievielte(25), "Jeder vierte");
  assert.equal(jederWievielte(26), "Mehr als jeder vierte");
  assert.equal(jederWievielte(32), "Fast jeder dritte");
  assert.equal(jederWievielte(5), null);
});
test("Rangliste und Zwilling", () => {
  assert.deepEqual(rangliste([a, b, c, x], 0).map(z => z.id), ["01002", "01001", "09162"]);
  assert.equal(zwilling([a, b, c], a).kreis.id, "01002");
});
test("Stufen", () => {
  assert.equal(stufe(1, [2, 4, 6, 8]), 0);
  assert.equal(stufe(9, [2, 4, 6, 8]), 4);
});
test("Suche ohne Umlaute und mit leerem Feld", () => {
  const orte = { plz: {}, orte: [] };
  assert.equal(suche("munchen", [a, b, c], orte)[0]?.id ?? suche("muenchen", [a, b, c], orte)[0]?.id, "09162");
  assert.equal(suche("", [a], orte).length, 0);
});
test("Warnung bei alten Daten", () => {
  assert.equal(zuAlt({ stand: "2020-03-31", hoechstalterMonate: 15 }), true);
});
