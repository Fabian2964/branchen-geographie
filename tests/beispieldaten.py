"""Schreibt frei erfundene Branchendaten für alle Kreise, damit Tests ohne Netz und ohne echte Zahlen laufen."""
import json, pathlib, random, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "skripte"))
import bauen

z = random.Random(7)
namen, betriebe, _, de = bauen.lade(bauen.ORDNER / "daten")
anteile = {b: de["jetzt"][b] / de["jetzt"]["S"] for b in bauen.BLAETTER}
kreise = {}
for i, ags in enumerate(sorted(namen)):
    s = int(betriebe[ags]["beschaeftigte_2025"] or 60000) * 9 // 10
    g = {b: a * z.lognormvariate(0, .35) for b, a in anteile.items()}
    g[z.choice(bauen.BLAETTER)] *= 2.5
    n = sum(g.values())
    d = {b: int(s * w / n) for b, w in g.items()}
    d["S"] = sum(d.values())
    d["C"] = d["C1"] + d["C2"] + d["C3"]
    v = {b: int(w * z.uniform(.96, 1.05)) for b, w in d.items()}
    if i % 9 == 0:  # gesperrte Werte wie in der Quelle
        for x in (d, v):
            x["C2"] = x["C3"] = None
    if i % 25 == 1:
        for x in (d, v):
            x["C2"] = x["C3"] = x["C"] = x["A"] = None
    m, w = {}, d["S"]
    for j in range(2026, 2015, -1):
        m[str(j)] = w
        w = int(w / z.uniform(.985, 1.03))
    kreise[ags] = {"jetzt": d, "vorjahr": v, "maerz": m}
ba = {"quartal": de["quartal"], "abgerufen": "2026-12-24", "kreise": kreise}
summe = sum(k["jetzt"]["S"] for k in kreise.values())
de = {**de, "jetzt": {**de["jetzt"], "S": summe}}
aus = bauen.baue(namen, betriebe, ba, de)
aus["beispiel"] = True
pathlib.Path(sys.argv[1]).write_text(json.dumps(aus, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
