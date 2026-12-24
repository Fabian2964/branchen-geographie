import { standText, zuAlt } from "./aktuell.js";
import { BRANCHEN, GRUPPEN, LAENDER, abstand, anteil, bewegung, fakten, geheimerWandel, jederWievielte, langfristig, rangliste, stufe, stufen, suche, wandel, wertVon, zwilling } from "./rechnen.js";

const $ = id => document.getElementById(id);
const element = (name, text = "", klasse = "") => Object.assign(document.createElement(name), { textContent: text, className: klasse });
const mit = (e, ...kinder) => { e.append(...kinder.filter(k => k !== null)); return e; };
const svg = (name, angaben, text = "") => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(angaben)) e.setAttribute(k, v);
  e.textContent = text;
  return e;
};
const ganz = n => Math.round(n).toLocaleString("de-DE");
const pz = n => `${n.toLocaleString("de-DE", { minimumFractionDigits: n < 10 ? 1 : 0, maximumFractionDigits: n < 10 ? 1 : 0 })}\u00a0%`;
const plus = (n, text) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${text}`;
const knopf = (text, tun) => { const b = Object.assign(element("button", text), { type: "button" }); b.addEventListener("click", tun); return b; };

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}

let daten, blaetter, kreise, de, karte, orte, gewaehlt = null, zweiter = null;
let sicht = "g", branche = 0, gruppe = null, alleBranchen = false, alleVergleiche = false;
const kreis = id => kreise.find(k => k.id === id);
const info = i => BRANCHEN[blaetter[i]];
const inOrt = k => k === de ? "in Deutschland" : `in ${k.name}`.replace(/^in (Landkreis|Kreis|Burgenlandkreis|Eifelkreis|Rhein-\S*[Kk]reis|\S+kreis)(?= |$)/, "im $1").replace(/^in Region /, "in der Region ").replace(/^in Städteregion/, "in der Städteregion").replace("in Regionalverband", "im Regionalverband");

function rolle(id, auch) {
  gewaehlt = id;
  if (zweiter === id) zweiter = null;
  adresse();
  zeige();
  if (auch) $("gebiet").scrollIntoView({ block: "center" });
}
const adresse = () => history.replaceState(null, "", gewaehlt ? `#${gewaehlt}${zweiter ? `-${zweiter}` : ""}` : location.pathname + location.search);

/* ---------- Karte ---------- */
function codeAufKarte(k) { return sicht === "g" ? k.g : k.t; }

function faerbe() {
  $("tipp").hidden = true;
  const eine = sicht === "b";
  $("karte-titel").textContent = eine ? info(branche).name : sicht === "g" ? "Die größte Branche je Kreis" : "Was jeden Kreis besonders macht";
  $("sicht-text").textContent = eine ? "Anteil an allen Jobs im Kreis" : sicht === "g"
    ? "Hier arbeiten die meisten Menschen." : "Diese Branche ist hier viel stärker als im Bundesschnitt.";
  $("wahl").hidden = $("skala").hidden = $("spitze").hidden = !eine;
  $("legende").hidden = eine;
  for (const b of document.querySelectorAll("[data-sicht]")) b.setAttribute("aria-pressed", b.dataset.sicht === sicht);
  const grenzen = eine ? stufen(kreise.map(k => anteil(k, branche))) : null, zahl = {};
  for (const p of $("landkarte").querySelectorAll("[data-id]")) {
    const k = kreis(p.dataset.id);
    if (!k) { p.setAttribute("class", "f-leer"); continue; }
    if (eine) {
      const w = anteil(k, branche);
      p.setAttribute("class", w === null ? "f-leer" : `s${stufe(w, grenzen)}`);
    } else {
      const g = BRANCHEN[codeAufKarte(k)]?.gruppe ?? "leer";
      zahl[g] = (zahl[g] ?? 0) + 1;
      p.setAttribute("class", `f-${g}${gruppe && gruppe !== g ? " matt" : ""}`);
    }
  }
  if (eine) {
    $("skala").replaceChildren(...[0, 1, 2, 3, 4].map(i => {
      const r = n => pz(n).replace("\u00a0%", "");
      return element("li", i === 0 ? `unter ${r(grenzen[0])}` : i === 4 ? `ab ${r(grenzen[3])} %` : `ab ${r(grenzen[i - 1])}`, `s${i}`);
    }));
    $("spitze-titel").textContent = "Hier ist der Anteil am höchsten";
    $("spitzenliste").replaceChildren(...rangliste(kreise, branche).slice(0, 5).map(k => {
      const b = knopf("", () => rolle(k.id, true));
      return mit(element("li"), mit(b, element("span", k.name), element("strong", pz(anteil(k, branche)))));
    }));
    const geheim = kreise.filter(k => k.b[branche] === null).length;
    if (geheim) $("spitzenliste").append(element("li", `In ${geheim} Kreisen ist die Zahl geheim (grau).`, "hinweis"));
  } else {
    $("legende").replaceChildren(...Object.keys(GRUPPEN).filter(g => zahl[g]).sort((a, b) => zahl[b] - zahl[a]).map(g => {
      const b = knopf(GRUPPEN[g], () => { gruppe = gruppe === g ? null : g; faerbe(); [...$("legende").querySelectorAll("button")].find(x => x.dataset.g === g)?.focus(); });
      b.dataset.g = g;
      b.className = `f-${g}`;
      b.setAttribute("aria-pressed", gruppe === g);
      return mit(element("li"), mit(b, element("small", zahl[g])));
    }));
  }
  const form = id => karte.find(x => x.id === id)?.d ?? "";
  $("umriss").setAttribute("d", gewaehlt ? form(gewaehlt) : "");
  $("umriss2").setAttribute("d", zweiter ? form(zweiter) : "");
}

function tippText(k) {
  if (sicht === "b") { const w = anteil(k, branche); return w === null ? "Zahl ist geheim" : `${pz(w)} der Jobs`; }
  const c = codeAufKarte(k), w = wertVon(k, c, blaetter);
  return c ? `${BRANCHEN[c].name}: ${pz(w)} der Jobs` : "Wegen geheimer Werte nicht bestimmbar";
}

function zeichne() {
  const feld = $("landkarte"), grenzen = karte.find(x => x.id === "grenzen"), tipp = $("tipp");
  feld.setAttribute("viewBox", `-8 -8 ${grenzen.masse[0] + 16} ${grenzen.masse[1] + 16}`);
  feld.replaceChildren(...karte.filter(x => x !== grenzen).map(x => svg("path", { d: x.d, "data-id": x.id })),
    svg("path", { d: grenzen.d, class: "grenzen" }), svg("path", { id: "umriss2", d: "" }), svg("path", { id: "umriss", d: "" }));
  const zeigTipp = (e, k) => {
    tipp.hidden = !k;
    if (!k) return;
    tipp.replaceChildren(element("strong", k.name), tippText(k));
    const r = feld.parentElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    tipp.style.left = `${Math.max(0, Math.min(x + 14, r.width - tipp.offsetWidth))}px`;
    tipp.style.top = `${y > r.height - 90 ? y - tipp.offsetHeight - 12 : y + 16}px`;
  };
  feld.addEventListener("click", e => {
    const k = kreis(e.target.dataset.id);
    if (!k) return;
    $("ort").value = k.name;
    rolle(k.id);
    zeigTipp(e, k);
  });
  feld.addEventListener("pointermove", e => e.pointerType === "mouse" && zeigTipp(e, kreis(e.target.dataset.id)));
  feld.addEventListener("pointerleave", () => { tipp.hidden = true; });
}

/* ---------- Profil ---------- */
function spur(wert, hoechstens, klasse = "", marke = null) {
  const s = element("span", "", `spur ${klasse}`), f = element("i");
  f.style.width = `${Math.min(wert / hoechstens, 1) * 100}%`;
  s.append(f);
  if (marke !== null) { const m = element("b"); m.style.left = `${Math.min(marke / hoechstens, 1) * 100}%`; s.append(m); }
  return s;
}

function zeigeMix(k) {
  const zeilen = k.b.map((_, i) => ({ i, w: anteil(k, i) })).filter(z => z.w !== null)
    .map(z => ({ name: info(z.i).name, gruppe: info(z.i).gruppe, w: z.w, bund: k === de ? null : anteil(de, z.i) }));
  for (const [f, n] of k.o ?? []) {
    if (n / k.s < .001) continue;
    zeilen.push({ name: `Zusammen: ${f.map(i => info(i).name).join(" + ")}`, gruppe: f.every(i => info(i).gruppe === "metall" || info(i).gruppe === "industrie" || blaetter[i] === "A") ? "geheim" : "leer",
      w: n / k.s * 100, bund: f.reduce((s, i) => s + anteil(de, i), 0) });
  }
  zeilen.sort((a, b) => b.w - a.w);
  const max = Math.max(...zeilen.map(z => Math.max(z.w, z.bund ?? 0)));
  $("mix").replaceChildren(...zeilen.slice(0, alleBranchen ? 99 : 6).map(z =>
    mit(element("li"), element("span", z.name), element("strong", pz(z.w)), spur(z.w, max, `f-${z.gruppe}`, z.bund))));
  $("mix-hinweis").replaceChildren(k === de ? "Anteil an allen Jobs" : mit(element("span"), "Anteil an allen Jobs. ", element("span", "", "marke"), "Bundesschnitt",
    k.o.length ? ". Einzelne Werte sind geheim, dann steht hier die Summe." : ""));
  $("mehr").textContent = alleBranchen ? "Weniger zeigen" : "Alle Branchen zeigen";
  $("mehr").setAttribute("aria-expanded", alleBranchen);
}

function zeigeZeit(k) {
  const { start, jahr: ab, eigen: seit, bund } = langfristig(k, de), menge = k.m.slice(start), jahr = wandel(k.s, k.v);
  const jahre = menge.map((_, i) => ab + i), ix = x => x.m.slice(start).map(w => w / x.m[start] * 100), a = ix(k), b = ix(de);
  $("zeit-titel").textContent = `Jobs seit ${ab}`;
  $("zeit-text").textContent = `${ganz(k.s)} Beschäftigte, ${plus(seit, pz(Math.abs(seit)))} seit ${ab}` + (k === de ? ". " : ` (Deutschland ${plus(bund, pz(Math.abs(bund)))}). `) +
    `Im letzten Jahr: ${plus(jahr, pz(Math.abs(jahr)))}.`;
  const feld = $("zeit"), W = feld.clientWidth || 320, H = 170, l = 4, r = 44, o = 12, u = 24;
  const werte = k === de ? a : [...a, ...b], min = Math.min(100, ...werte) - 1, max = Math.max(100, ...werte) + 1;
  const x = i => l + i / (jahre.length - 1) * (W - l - r), y = w => o + (max - w) / (max - min) * (H - o - u);
  const linie = w => w.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const lot = svg("line", { class: "lot", y1: o, y2: H - u, x1: -9, x2: -9 });
  feld.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const ende = (w, n) => svg("text", { x: x(jahre.length - 1) + 7, y: n }, plus(w - 100, String(Math.abs(Math.round(w - 100)))) + "\u00a0%");
  let ya = y(a.at(-1)) + 4, yb = y(b.at(-1)) + 4;
  if (Math.abs(ya - yb) < 15) { const m = (ya + yb) / 2, s = ya <= yb ? -1 : 1; ya = m + s * 8; yb = m - s * 8; }
  feld.replaceChildren(svg("line", { class: "null", x1: l, x2: W - r, y1: y(100), y2: y(100) }), lot,
    ...(k === de ? [] : [svg("path", { class: "l2", d: linie(b) }), ende(b.at(-1), yb)]), svg("path", { class: "l1", d: linie(a) }), ende(a.at(-1), k === de ? y(a.at(-1)) + 4 : ya),
    svg("text", { x: l, y: H - 4 }, String(ab)), svg("text", { x: x(jahre.length - 1), y: H - 4, "text-anchor": "end" }, String(jahre.at(-1))));
  const grund = k === de ? "Stand jeweils Ende März" : `Blau: ${k.name}. Grau: Deutschland. Stand jeweils Ende März.`;
  $("zeit-legende").textContent = grund;
  feld.onpointermove = e => {
    const i = Math.max(0, Math.min(jahre.length - 1, Math.round(((e.clientX - feld.getBoundingClientRect().left) - l) / (W - l - r) * (jahre.length - 1))));
    lot.setAttribute("x1", x(i)); lot.setAttribute("x2", x(i));
    $("zeit-legende").textContent = `März ${jahre[i]}: ${ganz(menge[i])} Beschäftigte` + (i ? `, ${plus(a[i] - 100, pz(Math.abs(a[i] - 100)))} seit ${ab}` : "") + (k === de || !i ? "" : ` (Deutschland ${plus(b[i] - 100, pz(Math.abs(b[i] - 100)))})`);
  };
  feld.onpointerleave = () => { lot.setAttribute("x1", -9); lot.setAttribute("x2", -9); $("zeit-legende").textContent = grund; };

  const { plus: hoch, minus } = bewegung(k);
  const liste = (titel, z) => mit(element("div"), element("h3", titel), mit(element("ul"), ...z.map(({ i, plus: n }) =>
    mit(element("li"), element("span", info(i).name), element("strong", plus(n, ganz(Math.abs(n))))))));
  $("bewegung").replaceChildren(...[hoch.length ? liste("Neue Jobs in einem Jahr", hoch) : null, minus.length ? liste("Verlorene Jobs in einem Jahr", minus) : null].filter(Boolean));
  const geheim = k === de ? null : geheimerWandel(k);
  $("bewegung-geheim").hidden = !geheim || Math.abs(geheim) < 20;
  $("bewegung-geheim").textContent = geheim ? `Dazu kommen Branchen mit geheimen Werten: zusammen ${plus(geheim, ganz(Math.abs(geheim)))} Jobs.` : "";
}

function zeigeBetriebe(k) {
  const [n, besch, mittel, gross] = k.f ?? [];
  $("betriebe").hidden = k === de || (!n && gross == null);
  if ($("betriebe").hidden) return;
  const z = (wert, text) => mit(element("div"), element("dt", text), element("dd", wert));
  const schnitt = n && besch ? besch / n : null, bund = de.f[1] / de.f[0];
  $("kennzahlen").replaceChildren(...[
    gross != null ? z(ganz(gross), gross === 1 ? "Betrieb ab 250 Beschäftigten" : "Betriebe ab 250 Beschäftigten") : null,
    mittel != null ? z(ganz(mittel), "Betriebe mit 50 bis 249") : null,
    schnitt ? z(ganz(schnitt), "Beschäftigte je Betrieb im Schnitt") : null].filter(Boolean));
  $("betriebe-text").textContent = schnitt ? (Math.abs(schnitt / bund - 1) < .1 ? `Das entspricht etwa dem Bundesschnitt von ${ganz(bund)} je Betrieb.`
    : `Die Betriebe sind im Schnitt ${schnitt > bund ? "größer" : "kleiner"} als in Deutschland (${ganz(bund)}).`) : "";
}

function hauptsatz(k) {
  const w = wertVon(k, k.g, blaetter);
  if (!k.g) return { zahl: "geheim", satz: "Zu viele Werte sind gesperrt, um die größte Branche zu nennen." };
  const j = jederWievielte(w);
  return { zahl: pz(w), satz: `${j ? `${j} arbeitet` : "der Beschäftigten arbeiten"} ${BRANCHEN[k.g].satz}.`, code: k.g };
}

function zeige() {
  const k = gewaehlt ? kreis(gewaehlt) : de, h = hauptsatz(k);
  $("gebiet").textContent = k === de ? "Deutschland" : k.name;
  $("wert").textContent = h.zahl;
  $("erklaerung").textContent = h.satz;
  const ab = k !== de && k.t && k.t !== "X" ? abstand(k, blaetter.indexOf(k.t), de) : null;
  $("typisch").textContent = k === de ? "Suchen Sie Ihren Ort oder tippen Sie auf die Karte." : ab === null ? "" :
    `${k.t === k.g ? "Das ist" : `Typisch ${inOrt(k)}: ${BRANCHEN[k.t].name}, `}${k.t === k.g ? " " : ""}${pz(wertVon(k, k.t, blaetter)) === h.zahl && k.t === k.g ? "" : `${pz(wertVon(k, k.t, blaetter))}, `}` +
    `${ab.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Punkte mehr als in Deutschland.`;
  $("teilen-knoepfe").hidden = k === de;
  $("teilen-status").textContent = "";
  $("mix-titel").textContent = `Wo die Menschen ${inOrt(k)} arbeiten`;
  zeigeMix(k);
  zeigeZeit(k);
  zeigeBetriebe(k);
  zeigeVergleich();
  faerbe();
}

/* ---------- Vergleich ---------- */
function zeigeVergleich() {
  const a = gewaehlt && kreis(gewaehlt), b = zweiter && kreis(zweiter), z = a && zwilling(kreise, a);
  $("ort2-text").textContent = a ? `${a.name} vergleichen mit` : "Wählen Sie zuerst oben Ihren Kreis, dann hier den zweiten";
  $("zwilling").replaceChildren(...(z ? [`Den ähnlichsten Branchenmix hat ${z.kreis.name}. `, knopf("Vergleichen", () => { zweiter = z.kreis.id; $("ort2").value = z.kreis.name; adresse(); zeige(); })] : []));
  $("zwilling").querySelector("button")?.classList.add("textknopf");
  $("zwilling").hidden = !z || zweiter === z.kreis.id;
  if (!a || !b) return $("gegen").replaceChildren();
  const unterschied = q => q.x === null || q.y === null ? -1 : Math.abs(q.x - q.y);
  const zeilen = blaetter.map((_, i) => ({ i, x: anteil(a, i), y: anteil(b, i) })).filter(q => q.x !== null || q.y !== null)
    .sort((p, q) => unterschied(q) - unterschied(p));
  const max = Math.max(...zeilen.map(q => Math.max(q.x ?? 0, q.y ?? 0)));
  const groesster = unterschied(zeilen[0]) >= 0 ? zeilen[0] : null;
  const satz = groesster && element("p", `Der größte Unterschied: ${info(groesster.i).name} mit ${pz(groesster.x)} gegen ${pz(groesster.y)}.`);
  const seit = k => { const { eigen: w, jahr } = langfristig(k, de); return `${ganz(k.s)} Jobs, ${plus(w, pz(Math.abs(w)))} seit ${jahr}`; };
  const mehr = knopf(alleVergleiche ? "Weniger zeigen" : "Alle Branchen vergleichen", () => { alleVergleiche = !alleVergleiche; zeigeVergleich(); $("gegen").querySelector(".textknopf").focus(); });
  mehr.className = "textknopf";
  mehr.setAttribute("aria-expanded", alleVergleiche);
  const wert = w => element("em", w === null ? "geheim" : pz(w));
  $("gegen").replaceChildren(mit(element("p", "", "namen"), element("span", `${a.name}: ${seit(a)}`), element("span", `${b.name}: ${seit(b)}`)), satz ?? "",
    mit(element("ul", "", "paare"), ...zeilen.slice(0, alleVergleiche ? 99 : 6).map(q => mit(element("li"), element("span", info(q.i).name),
      mit(element("div", "", "paar"), spur(q.x ?? 0, max), wert(q.x), spur(q.y ?? 0, max, "b"), wert(q.y))))), mehr);
}

/* ---------- Teilen ---------- */
async function teile(titel, text, id, melde) {
  const url = `${location.origin}${location.pathname}#${id}`;
  try {
    if (navigator.share && matchMedia("(pointer:coarse)").matches) return await navigator.share({ title: titel, text, url });
    await navigator.clipboard.writeText(`${text} ${url}`);
    melde("Text und Link sind kopiert.");
  } catch (f) { if (f.name !== "AbortError") melde(`Zum Kopieren: ${url}`); }
}

function bild(k) {
  const c = Object.assign(document.createElement("canvas"), { width: 1080, height: 1080 }), g = c.getContext("2d");
  const schrift = (gr, dick = 400) => { g.font = `${dick} ${gr}px -apple-system, "Segoe UI", system-ui, sans-serif`; };
  const farbe = n => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim();
  const [bg, text, grau] = ["karte", "text", "grau"].map(farbe);
  const umbruch = (t, x, y, breite, hoehe) => {
    let z = "";
    for (const w of t.split(" ")) { if (z && g.measureText(`${z} ${w}`).width > breite) { g.fillText(z, x, y); y += hoehe; z = w; } else z = z ? `${z} ${w}` : w; }
    g.fillText(z, x, y); return y + hoehe;
  };
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1080);
  // Deutschland klein, der Kreis hervorgehoben
  g.save(); g.translate(760, 60); g.scale(.155, .155);
  for (const x of karte) if (x.id !== "grenzen") { g.fillStyle = farbe(x.id === k.id ? "blau" : "feld"); g.fill(new Path2D(x.d)); }
  g.restore();
  const h = hauptsatz(k);
  g.fillStyle = grau; schrift(34, 600); g.fillText("Wovon lebt der Kreis?", 70, 110);
  g.fillStyle = text; schrift(56, 700); let y = umbruch(k.name, 70, 185, 640, 64);
  schrift(170, 700); g.fillText(h.zahl, 62, y + 125);
  schrift(38, 600); y = umbruch(h.satz, 70, Math.max(y + 200, 470), 940, 48) + 20;
  const top = k.b.map((_, i) => ({ i, w: anteil(k, i) })).filter(z => z.w !== null).sort((a, b) => b.w - a.w).slice(0, 5), max = Math.max(...top.map(z => z.w));
  for (const z of top) {
    schrift(29); g.fillStyle = text; g.fillText(info(z.i).name, 70, y);
    g.textAlign = "right"; schrift(29, 700); g.fillText(pz(z.w), 1010, y); g.textAlign = "left";
    g.fillStyle = farbe("feld"); g.beginPath(); g.roundRect(70, y + 13, 940, 16, 8); g.fill();
    g.fillStyle = farbe(info(z.i).gruppe); g.beginPath(); g.roundRect(70, y + 13, 940 * z.w / max, 16, 8); g.fill();
    y += 78;
  }
  g.fillStyle = grau; schrift(23); g.fillText(`Branchen-Atlas. Quelle: Bundesagentur für Arbeit, ${standText(daten.stand)}`, 70, 1040);
  c.toBlob(b => {
    const a = Object.assign(element("a"), { href: URL.createObjectURL(b), download: `branchen-${k.id}.png` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

/* ---------- Fakten und Quiz ---------- */
function zeigeFakten() {
  $("fakten").replaceChildren(...fakten(daten).map(f => {
    const k = kreis(f.id), status = element("p", "", "hinweis");
    status.setAttribute("role", "status");
    const kn = mit(element("div", "", "knoepfe"), knopf("Ansehen", () => rolle(k.id, true)), knopf("Teilen", () => teile(f.titel, `${f.titel}: ${k.name}. ${f.zahl} ${f.text}`, k.id, t => { status.textContent = t; })));
    kn.firstChild.setAttribute("aria-label", `${k.name} ansehen`);
    kn.lastChild.setAttribute("aria-label", `${f.titel} teilen`);
    return mit(element("li"), mit(element("article"), element("h3", f.titel), element("p", f.zahl, "zahl"), element("p", k.name, "ort"), element("p", f.text, "hinweis"), kn, status));
  }));
}

function quiz() {
  const zieh = l => l[Math.floor(Math.random() * l.length)];
  const auf = kreise.filter(k => k.o.length === 0 && k.t && abstand(k, blaetter.indexOf(k.t), de) > 6);
  const k = zieh(auf.length ? auf : kreise), wahl = [k];
  while (wahl.length < 3) { const x = zieh(kreise); if (!wahl.includes(x) && x.t !== k.t) wahl.push(x); }
  wahl.sort((a, b) => a.name.localeCompare(b.name, "de"));
  const drei = k.b.map((_, i) => ({ i, w: anteil(k, i), a: abstand(k, i, de) ?? -99 })).sort((a, b) => b.a - a.a).slice(0, 3);
  const max = Math.max(...drei.map(z => z.w));
  $("quiz-mix").replaceChildren(...drei.map(z => mit(element("li"), element("span", info(z.i).name), element("strong", pz(z.w)), spur(z.w, max, `f-${info(z.i).gruppe}`, anteil(de, z.i)))));
  $("quiz-antwort").textContent = "";
  $("quiz-neu").hidden = true;
  $("quiz-wahl").replaceChildren(...wahl.map(x => {
    const b = knopf(x.name, () => {
      for (const y of $("quiz-wahl").children) { y.disabled = true; if (y.textContent === k.name) y.className = "richtig"; else if (y === b) y.className = "falsch"; }
      $("quiz-antwort").textContent = x === k ? "Richtig!" : `Leider nein. Es ist ${k.name}.`;
      $("quiz-neu").hidden = false;
      $("quiz-neu").focus();
    });
    return b;
  }));
}

/* ---------- Suchfelder ---------- */
function suchfeld(feld, liste, status, nimm) {
  let treffer = [], aktiv = -1;
  const markiere = nr => {
    aktiv = nr;
    [...liste.children].forEach((li, i) => li.setAttribute("aria-selected", i === nr));
    if (nr >= 0) { feld.setAttribute("aria-activedescendant", `${liste.id}-${nr}`); liste.children[nr].scrollIntoView({ block: "nearest" }); }
    else feld.removeAttribute("aria-activedescendant");
  };
  const schliesse = () => { liste.hidden = true; feld.setAttribute("aria-expanded", "false"); markiere(-1); };
  const uebernimm = t => { feld.value = t.ort ?? t.name; status.textContent = ""; schliesse(); nimm(t.id); };
  feld.addEventListener("input", () => {
    const text = feld.value;
    treffer = suche(text, kreise, orte);
    liste.replaceChildren(...treffer.map((t, i) => {
      const li = Object.assign(element("li"), { id: `${liste.id}-${i}` });
      li.setAttribute("role", "option");
      li.append(element("span", t.ort ?? t.name), element("small", t.ort ? t.name : LAENDER[t.id.slice(0, 2)]));
      li.addEventListener("pointerdown", e => e.preventDefault());
      li.addEventListener("click", () => uebernimm(t));
      return li;
    }));
    markiere(-1);
    liste.hidden = !treffer.length;
    feld.setAttribute("aria-expanded", String(treffer.length > 0));
    const plz = /^\s*\d{5}\s*$/.test(text);
    status.textContent = !treffer.length && (plz || (!/^\s*\d/.test(text) && text.trim().length > 2)) ? "Nichts gefunden. Bitte prüfen Sie die Schreibweise oder tippen Sie auf die Karte." : "";
    if (treffer.length === 1 && plz) { schliesse(); nimm(treffer[0].id); }
  });
  feld.addEventListener("focus", () => feld.select());
  feld.addEventListener("blur", schliesse);
  feld.addEventListener("keydown", e => {
    if (e.key === "Escape") return schliesse();
    if (e.key === "Enter") { e.preventDefault(); if (!liste.hidden && treffer.length) uebernimm(treffer[Math.max(aktiv, 0)]); return; }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || liste.hidden) return;
    e.preventDefault();
    markiere((aktiv + (e.key === "ArrowDown" ? 1 : aktiv < 0 ? 0 : -1) + treffer.length) % treffer.length);
  });
}

/* ---------- Start ---------- */
$("form").addEventListener("submit", e => e.preventDefault());
try {
  const [quellen, d, m, o] = await Promise.all(["quellen.json", "branchen.json", "karte.json", "orte.json"].map(lade));
  [daten, karte, orte, blaetter, kreise] = [d, m, o, d.blaetter, d.kreise];
  const sum = j => kreise.reduce((s, k) => s + (k.f[0] && k.f[1] ? k.f[j] : 0), 0);
  de = Object.assign(d.de, { id: "de", name: "Deutschland", o: [], f: [sum(0), sum(1)], g: blaetter[d.de.b.indexOf(Math.max(...d.de.b))] });
  $("beispiel").hidden = !d.beispiel;
  $("stichtag").textContent = standText(quellen.find(q => q.id === "ba").stand);
  $("warnung").hidden = !quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q));
  $("quellen").replaceChildren(...quellen.map(q => mit(element("li"), Object.assign(element("a", q.name), { href: q.url, rel: "noopener" }), ` Stand ${standText(q.stand)}. Lizenz: `,
    Object.assign(element("a", q.lizenz.name), { href: q.lizenz.url, rel: "noopener" }), ".")));
  $("branche").replaceChildren(...blaetter.map((_, i) => Object.assign(element("option", info(i).name), { value: i })));

  zeichne();
  const lies = () => {
    const [a, b] = location.hash.slice(1).split("-");
    gewaehlt = kreis(a) ? a : null;
    zweiter = gewaehlt && kreis(b) && a !== b ? b : null;
    if (gewaehlt) $("ort").value = kreis(gewaehlt).name;
    if (zweiter) $("ort2").value = kreis(zweiter).name;
  };
  lies();
  zeige();
  zeigeFakten();
  quiz();
  addEventListener("hashchange", () => { lies(); zeige(); });
  let breite = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== breite) { breite = innerWidth; zeigeZeit(gewaehlt ? kreis(gewaehlt) : de); } });

  suchfeld($("ort"), $("treffer"), $("suche-status"), id => rolle(id));
  suchfeld($("ort2"), $("treffer2"), $("suche2-status"), id => {
    if (!gewaehlt) return void ($("suche2-status").textContent = "Bitte wählen Sie zuerst oben Ihren Kreis.");
    if (id === gewaehlt) return void ($("suche2-status").textContent = "Das ist schon Ihr erster Kreis. Bitte wählen Sie einen anderen.");
    zweiter = id; adresse(); zeige();
  });
  $("zufall").addEventListener("click", () => { const k = kreise[Math.floor(Math.random() * kreise.length)]; $("ort").value = k.name; rolle(k.id); });
  for (const b of document.querySelectorAll("[data-sicht]")) b.addEventListener("click", () => { sicht = b.dataset.sicht; gruppe = null; faerbe(); });
  $("branche").addEventListener("change", e => { branche = Number(e.target.value); faerbe(); });
  $("mehr").addEventListener("click", () => { alleBranchen = !alleBranchen; zeigeMix(gewaehlt ? kreis(gewaehlt) : de); });
  $("teilen").addEventListener("click", () => { const k = kreis(gewaehlt), h = hauptsatz(k); teile("Branchen-Atlas", `${k.name}: ${h.zahl}. ${h.satz}`, k.id, t => { $("teilen-status").textContent = t; }); });
  $("bild").addEventListener("click", () => bild(kreis(gewaehlt)));
  $("quiz-neu").addEventListener("click", quiz);
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) new ResizeObserver(() => parent.postMessage({ typ: "branchen-atlas:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
