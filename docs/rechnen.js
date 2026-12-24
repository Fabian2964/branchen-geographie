// Rechenkern ohne Bezug zur Oberfläche.
export const LAENDER = {
  "01": "Schleswig-Holstein", "02": "Hamburg", "03": "Niedersachsen", "04": "Bremen", "05": "Nordrhein-Westfalen",
  "06": "Hessen", "07": "Rheinland-Pfalz", "08": "Baden-Württemberg", "09": "Bayern", "10": "Saarland", "11": "Berlin",
  "12": "Brandenburg", "13": "Mecklenburg-Vorpommern", "14": "Sachsen", "15": "Sachsen-Anhalt", "16": "Thüringen",
};

// name: in Listen, satz: nach "arbeitet", gruppe: Farbe auf der Karte
export const BRANCHEN = {
  C2: { name: "Metall, Autos, Maschinen", satz: "in der Metall-, Auto- und Elektroindustrie", gruppe: "metall" },
  C3: { name: "Chemie, Kunststoff, Holz", satz: "in Chemie, Kunststoff, Holz oder Baustoffen", gruppe: "industrie" },
  C1: { name: "Lebensmittel, Pharma, Möbel", satz: "in der Herstellung von Lebensmitteln, Arznei, Möbeln oder Kleidung", gruppe: "industrie" },
  BDE: { name: "Energie, Wasser, Bergbau", satz: "bei Energie, Wasser, Entsorgung oder im Bergbau", gruppe: "industrie" },
  F: { name: "Bau", satz: "auf dem Bau", gruppe: "land" },
  A: { name: "Landwirtschaft", satz: "in der Land- und Forstwirtschaft", gruppe: "land" },
  G: { name: "Handel und Kfz-Werkstätten", satz: "im Handel oder in der Kfz-Werkstatt", gruppe: "handel" },
  H: { name: "Verkehr und Logistik", satz: "in Verkehr und Logistik", gruppe: "handel" },
  I: { name: "Gastgewerbe", satz: "in Hotels und Restaurants", gruppe: "land" },
  J: { name: "IT und Medien", satz: "in IT und Medien", gruppe: "buero" },
  K: { name: "Banken und Versicherungen", satz: "bei Banken und Versicherungen", gruppe: "buero" },
  LM: { name: "Beratung, Forschung, Immobilien", satz: "in Beratung, Forschung oder Immobilien", gruppe: "buero" },
  N: { name: "Zeitarbeit, Reinigung, Sicherheit", satz: "in Zeitarbeit, Reinigung, Sicherheit und ähnlichen Diensten", gruppe: "buero" },
  OU: { name: "Öffentliche Verwaltung", satz: "in der öffentlichen Verwaltung", gruppe: "staat" },
  P: { name: "Schulen und Hochschulen", satz: "in Schulen und Hochschulen", gruppe: "staat" },
  Q1: { name: "Kliniken und Praxen", satz: "in Kliniken und Praxen", gruppe: "gesund" },
  Q2: { name: "Pflege und Soziales", satz: "in Pflege und Sozialem", gruppe: "gesund" },
  RST: { name: "Kultur, Sport, Vereine", satz: "in Kultur, Sport, Vereinen und persönlichen Diensten", gruppe: "land" },
  X: { name: "Industrie, Details geheim", satz: "in der Industrie", gruppe: "geheim" },
};
export const GRUPPEN = {
  metall: "Metall, Autos, Maschinen", industrie: "Übrige Industrie und Energie", geheim: "Industrie, Details geheim",
  handel: "Handel und Logistik", gesund: "Gesundheit und Soziales", buero: "Büro, IT und Dienste",
  staat: "Staat und Bildung", land: "Bau, Tourismus, Land, Kultur",
};

export const anteil = (k, i) => k.b[i] === null ? null : k.b[i] / k.s * 100;

// Beschäftigte der gesperrten Industriebranchen zusammen, wenn "X" vorne liegt.
export const industrieRest = (k, blaetter) => {
  const reste = k.o.filter(([f]) => f.every(i => ["C1", "C2", "C3", "A", "BDE"].includes(blaetter[i])));
  return reste.length ? reste.reduce((a, b) => b[1] > a[1] ? b : a) : null;
};

export function wertVon(k, code, blaetter) {
  if (!code) return null;
  if (code !== "X") return anteil(k, blaetter.indexOf(code));
  const r = industrieRest(k, blaetter);
  return r && r[1] / k.s * 100;
}

const ZAHLWORT = { 1: "jeder", 2: "jeder zweite", 3: "jeder dritte", 4: "jeder vierte", 5: "jeder fünfte", 6: "jeder sechste",
  7: "jeder siebte", 8: "jeder achte", 9: "jeder neunte", 10: "jeder zehnte" };
// 26 -> "Mehr als jeder vierte", 32 -> "Fast jeder dritte", 25 -> "Jeder vierte"
export function jederWievielte(prozent) {
  let n = 2;
  for (let i = 2; i <= 10; i++) if (Math.abs(100 / i - prozent) < Math.abs(100 / n - prozent)) n = i;
  if (prozent < 9) return null;
  const ab = prozent - 100 / n, wort = ZAHLWORT[n];
  if (Math.abs(ab) < 0.5) return wort[0].toUpperCase() + wort.slice(1);
  return `${ab > 0 ? "Mehr als" : "Fast"} ${wort}`;
}

// Wie viele Punkte über oder unter dem Bundesanteil
export const abstand = (k, i, de) => k.b[i] === null ? null : (k.b[i] / k.s - de.b[i] / de.s) * 100;

// Kreise mit bekanntem Wert, höchster zuerst
export const rangliste = (kreise, i) => kreise.filter(k => k.b[i] !== null).sort((a, b) => b.b[i] / b.s - a.b[i] / a.s);

// Spitzenreiter einer Branche. sicher ist false, wenn ein gesperrter Wert höher liegen könnte.
export function spitzenreiter(kreise, i) {
  const erster = rangliste(kreise, i)[0];
  const sicher = kreise.every(k => k.b[i] !== null || !k.o.some(([f, n]) => f.includes(i) && n / k.s > erster.b[i] / erster.s));
  return { kreis: erster, sicher };
}

// Abstand zweier Kreise: halbe Summe der Unterschiede in Punkten. Gesperrte Branchen werden zusammengefasst.
export function unterschied(a, b) {
  let summe = 0, restA = 100, restB = 100;
  a.b.forEach((_, i) => {
    if (a.b[i] === null || b.b[i] === null) return;
    const x = anteil(a, i), y = anteil(b, i);
    summe += Math.abs(x - y); restA -= x; restB -= y;
  });
  return (summe + Math.abs(restA - restB)) / 2;
}
export function zwilling(kreise, k) {
  // Mit vielen gesperrten Werten wäre die Ähnlichkeit Zufall.
  const offen = x => x.b.filter(w => w === null).length;
  if (offen(k) > 4) return null;
  return kreise.filter(x => x.id !== k.id && offen(x) <= 4)
    .map(x => ({ kreis: x, wert: unterschied(k, x) })).sort((a, b) => a.wert - b.wert)[0] ?? null;
}

export const wandel = (neu, alt) => (neu / alt - 1) * 100;

// Branchen mit dem größten Plus und Minus an Beschäftigten in einem Jahr
export function bewegung(k) {
  const x = k.b.map((n, i) => ({ i, plus: n === null || k.p[i] === null ? null : n - k.p[i] })).filter(z => z.plus !== null);
  return {
    plus: x.filter(z => z.plus > 0).sort((a, b) => b.plus - a.plus).slice(0, 3),
    minus: x.filter(z => z.plus < 0).sort((a, b) => a.plus - b.plus).slice(0, 3),
  };
}

// Grenzen für fünf etwa gleich große Gruppen auf der Karte
export function stufen(werte) {
  const w = werte.filter(x => x !== null).sort((a, b) => a - b);
  return [.2, .4, .6, .8].map(q => w[Math.floor(q * w.length)]);
}
export const stufe = (wert, grenzen) => grenzen.filter(g => wert >= g).length;

const prozent = n => `${n.toLocaleString("de-DE", { maximumFractionDigits: n < 10 ? 1 : 0 })}\u00a0%`;

// Wandel der Jobs seit dem ersten Jahr mit Daten. Bremen und Bremerhaven beginnen erst 2018.
export function langfristig(k, de) {
  const start = k.m.findIndex(w => w !== null);
  return { start, jahr: 2016 + start, eigen: wandel(k.m.at(-1), k.m[start]), bund: wandel(de.m.at(-1), de.m[start]) };
}

// Veränderung aller Branchen ohne veröffentlichten Wert zusammen, null wenn nichts gesperrt ist
export function geheimerWandel(k) {
  const offen = k.b.map((w, i) => w === null || k.p[i] === null);
  return offen.includes(true) ? k.s - k.v - k.b.reduce((s, w, i) => offen[i] ? s : s + w - k.p[i], 0) : null;
}

// Überraschungsfakten. Nur Aussagen, die trotz gesperrter Werte sicher stimmen.
export function fakten({ kreise, de, blaetter }) {
  const aus = [], i = c => blaetter.indexOf(c);
  const top = (code, titel) => {
    const { kreis, sicher } = spitzenreiter(kreise, i(code));
    if (!sicher) return;
    aus.push({ art: code, id: kreis.id, titel, zahl: prozent(anteil(kreis, i(code))),
      text: `der Jobs. In Deutschland sind es ${prozent(de.b[i(code)] / de.s * 100)}.` });
  };
  top("C2", "Hochburg von Metall, Autos und Maschinen");
  top("I", "Am stärksten vom Tourismus geprägt");
  top("K", "Hauptstadt der Banken und Versicherungen");
  top("J", "Hier sitzt die IT");
  top("Q1", "Die Stadt der Kliniken");
  top("OU", "Hier arbeitet der Staat");
  top("P", "Hier wird gelehrt und geforscht");
  top("H", "Drehkreuz der Logistik");
  top("C1", "Hier wird gekocht, gebraut und geschreinert");
  top("C3", "Heimat der Chemie, Kunststoffe und Baustoffe");
  top("A", "Hier wächst unser Essen");
  top("LM", "Hier wird beraten und geforscht");
  const seit = k => wandel(k.m.at(-1), k.m[0]);
  const nach = kreise.filter(k => k.m[0] !== null).sort((a, b) => seit(b) - seit(a));
  const mal = (k, titel) => aus.push({ art: "seit", id: k.id, titel, zahl: `${seit(k) > 0 ? "+" : "−"}${prozent(Math.abs(seit(k)))}`,
    text: `Jobs seit 2016. Deutschland: ${seit(de) > 0 ? "+" : "−"}${prozent(Math.abs(seit(de)))}.` });
  mal(nach[0], "Der Jobmotor des Landes");
  mal(nach.at(-1), "Hier gingen am meisten Jobs verloren");
  // Der durchschnittlichste Kreis
  const mitte = kreise.filter(k => k.b.every(w => w !== null)).map(k => ({ k, w: unterschied(k, de) })).sort((a, b) => a.w - b.w)[0];
  if (mitte) aus.push({ art: "mitte", id: mitte.k.id, titel: "Deutschland im Kleinen", zahl: prozent(100 - mitte.w),
    text: "des Branchenmix stimmen mit dem Bundesschnitt überein. Kein anderer Kreis mit vollständigen Zahlen kommt näher heran." });
  return aus;
}

export const normal = t => t.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

// Sucht Postleitzahl, Kreis oder Gemeinde. Liefert höchstens acht Treffer { id, name, ort }.
export function suche(text, kreise, { plz, orte }, hoechstens = 8) {
  const t = normal(text);
  const name = Object.fromEntries(kreise.map(k => [k.id, k.name]));
  if (/^\d+$/.test(t)) {
    if (t.length < 5) return [];
    return (plz[t] ?? []).filter(id => name[id]).map(id => ({ id, name: name[id], ort: t }));
  }
  if (t.length < 2) return [];
  const treffer = [];
  const guete = n => n === t ? 0 : n.startsWith(t) ? 1 : ` ${n}`.includes(` ${t}`) ? 2 : -1;
  for (const k of kreise) {
    // "München" soll die Stadt vor dem Landkreis zeigen.
    const kurz = k.name.replace(/^(Landkreis|Kreis|Region|Städteregion|Regionalverband) /, "");
    const g = [guete(normal(k.name)) * 10, guete(normal(kurz)) * 10 + (kurz === k.name ? 0 : 2)].filter(x => x >= 0);
    if (g.length) treffer.push({ id: k.id, name: k.name, ort: null, g: Math.min(...g), n: 0 });
    (orte[k.id] ?? []).forEach((o, i) => {
      const go = guete(normal(o));
      // Die kreisfreie Stadt steht schon als Kreis in der Liste.
      if (go >= 0 && orte[k.id].length !== 1) treffer.push({ id: k.id, name: k.name, ort: o, g: go * 10 + 1, n: i });
    });
  }
  return treffer.sort((a, b) => a.g - b.g || a.n - b.n || (a.ort ?? a.name).localeCompare(b.ort ?? b.name, "de"))
    .slice(0, hoechstens).map(({ id, name, ort }) => ({ id, name, ort }));
}
