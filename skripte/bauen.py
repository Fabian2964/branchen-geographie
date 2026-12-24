"""Baut aus daten/ die Dateien der Seite in docs/daten/. Bricht ab, wenn Daten fehlen oder nicht stimmen."""
import argparse, csv, json, pathlib, sys

ORDNER = pathlib.Path(__file__).parent.parent
# Reihenfolge der Branchen in allen Listen der Seite
BLAETTER = ["C2", "C3", "C1", "BDE", "F", "A", "G", "H", "I", "J", "K", "LM", "N", "OU", "P", "Q1", "Q2", "RST"]
INDUSTRIE = {"C1", "C2", "C3"}
# Bei gesperrten Werten: Sind nur diese Branchen offen, sprechen wir von Industrie.
INDUSTRIENAH = INDUSTRIE | {"A", "BDE"}

# Letzter Tag des Quartals
ENDE = {"03": "31", "06": "30", "09": "30", "12": "31"}


class Fehler(Exception):
    pass


def offen(d):
    """Gesperrte Branchen und wie viele Beschäftigte zusammen auf sie entfallen."""
    fehlt = [b for b in BLAETTER if d.get(b) is None]
    rest = d["S"] - sum(d[b] for b in BLAETTER if d.get(b) is not None)
    # Ist die Industrie insgesamt bekannt, lässt sich der Rest enger fassen.
    if d.get("C") is not None and any(b in INDUSTRIE for b in fehlt):
        rest_c = d["C"] - sum(d[b] for b in INDUSTRIE if d.get(b) is not None)
        fehlt_c = [b for b in fehlt if b in INDUSTRIE]
        gruppen = [(fehlt_c, rest_c)]
        if len(fehlt_c) < len(fehlt):
            gruppen.append(([b for b in fehlt if b not in INDUSTRIE], rest - rest_c))
        return gruppen
    return [(fehlt, rest)] if fehlt else []


def spitze(d, de, wert):
    """Branche mit dem höchsten Wert. 'X' = Industrie ohne Details, None = wegen Sperrung nicht bestimmbar."""
    bekannt = {b: wert(d[b] / d["S"], de[b] / de["S"]) for b in BLAETTER if d.get(b) is not None}
    beste = max(bekannt, key=bekannt.get)
    for fehlt, rest in offen(d):
        # Obergrenze: der ganze Rest gehört zur Branche mit dem kleinsten Bundesanteil.
        grenze = max(wert(rest / d["S"], de[b] / de["S"]) for b in fehlt)
        if grenze > bekannt[beste]:
            return "X" if set(fehlt) <= INDUSTRIENAH else None
    return beste


def zeile(ags, name, r, de, betriebe):
    d, v = r["jetzt"], r["vorjahr"]
    summe = sum(d[b] for b in BLAETTER if d.get(b) is not None)
    if summe > d["S"]:
        raise Fehler(f"{ags}: Branchen ergeben mehr als alle Beschäftigten")
    if all(d.get(b) is not None for b in BLAETTER) and d["S"] - summe > d["S"] * 0.002 + 20:
        raise Fehler(f"{ags}: Branchen ergeben zu wenig ({summe} von {d['S']})")
    aus = {
        "id": ags, "name": name, "s": d["S"], "v": v["S"], "c": d.get("C"),
        "b": [d.get(b) for b in BLAETTER], "p": [v.get(b) for b in BLAETTER],
        "m": [r["maerz"].get(str(j)) for j in range(2016, max(map(int, r["maerz"])) + 1)],
        "g": spitze(d, de, lambda a, b: a), "t": spitze(d, de, lambda a, b: a - b),
        "o": [[[BLAETTER.index(b) for b in f], n] for f, n in offen(d)],
    }
    b = betriebe[ags]
    aus["f"] = [int(b[k]) if b[k] else None for k in (
        "niederlassungen_2025", "beschaeftigte_2025", "niederlassungen_50_249_2024", "niederlassungen_ab_250_2024")]
    return aus


def lade(ordner):
    lies = lambda n: list(csv.DictReader((ordner / n).open(encoding="utf-8"), delimiter=";"))
    j = lambda n: json.loads((ordner / n).read_text(encoding="utf-8"))
    return {k["ags"]: k["name"] for k in lies("kreise.csv")}, {b["ags"]: b for b in lies("betriebe.csv")}, j("ba.json"), j("deutschland.json")


def baue(namen, betriebe, ba, de, teilweise=False):
    if de["quartal"] != ba["quartal"]:
        raise Fehler("Bund und Kreise haben verschiedene Stichtage")
    fehlt = sorted(set(namen) - set(ba["kreise"]))
    if fehlt and not teilweise:
        raise Fehler(f"{len(fehlt)} Kreise fehlen: {', '.join(fehlt[:10])}")
    kreise = [zeile(a, namen[a], ba["kreise"][a], de["jetzt"], betriebe) for a in sorted(ba["kreise"])]
    # Gegenprobe: Die Kreise ergeben zusammen Deutschland, bis auf wenige nicht zuordenbare Fälle.
    summe = sum(k["s"] for k in kreise)
    if not fehlt and abs(summe / de["jetzt"]["S"] - 1) > 0.002:
        raise Fehler(f"Summe der Kreise {summe} passt nicht zu Deutschland {de['jetzt']['S']}")
    q = ba["quartal"]
    return {
        "stand": f"{q[:4]}-{q[4:]}", "abgerufen": ba["abgerufen"], "blaetter": BLAETTER,
        "de": {"s": de["jetzt"]["S"], "v": de["vorjahr"]["S"], "c": de["jetzt"]["C"],
               "b": [de["jetzt"][b] for b in BLAETTER], "p": [de["vorjahr"][b] for b in BLAETTER],
               "m": [de["maerz"][str(j)] for j in range(2016, int(q[:4]) + 1)], "auto": de["auto"]},
        "kreise": kreise,
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--teilweise", action="store_true", help="nur zum Entwickeln: fehlende Kreise zulassen")
    a = p.parse_args()
    try:
        aus = baue(*lade(ORDNER / "daten"), teilweise=a.teilweise)
    except Fehler as f:
        sys.exit(str(f))
    daten = ORDNER / "docs" / "daten"
    ziel = daten / "branchen.json"
    if ziel.exists() and json.loads(ziel.read_text(encoding="utf-8"))["stand"] > aus["stand"]:
        sys.exit("Der neue Stand ist älter als der veröffentlichte")
    ziel.write_text(json.dumps(aus, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # Stand und Abrufdatum der Hauptquellen mitführen
    quellen = json.loads((daten / "quellen.json").read_text(encoding="utf-8"))
    for q in quellen:
        if q["rolle"] == "Hauptdaten":
            q["stand"], q["abgerufen"] = aus["stand"] + "-" + ENDE[aus["stand"][5:]], aus["abgerufen"]
    (daten / "quellen.json").write_text(
        "[\n " + ",\n ".join(json.dumps(q, ensure_ascii=False) for q in quellen) + "\n]\n", encoding="utf-8")
    print(len(aus["kreise"]), "Kreise,", ziel.stat().st_size, "Bytes")
