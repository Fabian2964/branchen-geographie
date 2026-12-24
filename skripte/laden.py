"""Lädt je Kreis den Regionalreport der Bundesagentur für Arbeit und legt die Branchenwerte in daten/ba.json ab.

robots.txt der BA verlangt 30 Sekunden Pause zwischen Abrufen. Ein voller Lauf dauert deshalb gut drei Stunden.
Der Lauf ist wiederaufnehmbar: Kreise, die für das Quartal schon vorliegen, werden übersprungen.
"""
import argparse, csv, datetime, io, json, pathlib, sys, time, urllib.error, urllib.request

import openpyxl

ORDNER = pathlib.Path(__file__).parent.parent
ZIEL = ORDNER / "daten" / "ba.json"
KREISE = ORDNER / "daten" / "kreise.csv"
ADRESSE = ("https://statistik.arbeitsagentur.de/Statistikdaten/Detail/{q}/iiia6/beschaeftigung-reg-bst-reg/"
           "bst-reg-{ags}-0-{q}-xlsx.xlsx?__blob=publicationFile")
KENNUNG = "branchen-atlas/1.0"
PAUSE = 60  # robots.txt verlangt 30, damit kamen aber nach rund 50 Abrufen Sperren (429)
SPERRE = 900

# Schlüssel in Spalte 1 der Tabelle 2.3 -> kurzer Name in unseren Daten
ZEILEN = {
    "A": "A", "B,D,E": "BDE", "C": "C",
    "dav. 10-15, 18, 21, 31": "C1", "24-30, 32, 33": "C2", "16, 17, 19,  20, 22, 23": "C3",
    "F": "F", "G": "G", "H": "H", "I": "I", "J": "J", "K": "K", "L,M": "LM", "N": "N",
    "O, U": "OU", "P": "P", "86": "Q1", "87.88": "Q2", "R,S,T": "RST",
}
norm = lambda s: "".join(str(s).split())
SCHLUESSEL = {norm(k): v for k, v in ZEILEN.items()}


class Aufbau(Exception):
    """Die Tabelle sieht anders aus als erwartet."""


def zahl(wert):
    if wert is None or str(wert).strip() in {"*", ".", "x", "X"}:
        return None
    if str(wert).strip() == "-":
        return 0
    return int(wert)


def lies(inhalt, ags):
    """Tabelle 2.3 (Branchen) und Tabelle 6 (Zeitreihe insgesamt) eines Reports."""
    mappe = openpyxl.load_workbook(io.BytesIO(inhalt), read_only=True, data_only=True)
    zeilen = [[z for z in r if z is not None] for r in mappe["Tabelle 2.3"].iter_rows(values_only=True)]
    if not any(f"({ags})" in str(z) for r in zeilen[:8] for z in r):
        raise Aufbau(f"{ags}: Kreisschlüssel steht nicht in der Tabelle")
    daten, vorjahr = {}, {}
    for r in zeilen:
        if not r:
            continue
        kopf = norm(r[0])
        if kopf == "Insgesamt" and "S" not in daten:
            daten["S"], vorjahr["S"] = zahl(r[2]), zahl(r[6])
        elif kopf.startswith("davonnachSektoren"):
            break
        elif kopf in SCHLUESSEL and len(r) >= 8:
            daten[SCHLUESSEL[kopf]], vorjahr[SCHLUESSEL[kopf]] = zahl(r[3]), zahl(r[7])
    fehlt = ({"S"} | set(ZEILEN.values())) - set(daten)
    if fehlt:
        raise Aufbau(f"{ags}: Zeilen fehlen: {sorted(fehlt)}")
    reihe = {}
    jahr = None
    for r in mappe["Tabelle 6"].iter_rows(values_only=True):
        r = [z for z in r if z is not None]
        if len(r) < 3:
            continue
        kopf = str(r[0]).split()
        if kopf and kopf[0].isdigit() and len(kopf[0]) == 4:
            jahr = kopf.pop(0)
        if jahr and kopf and kopf[0] == "Mrz.":
            reihe[jahr] = zahl(r[1])
    if len(reihe) < 8:
        raise Aufbau(f"{ags}: Zeitreihe zu kurz")
    return {"jetzt": daten, "vorjahr": vorjahr, "maerz": reihe}


DE_ADRESSE = ("https://statistik.arbeitsagentur.de/Statistikdaten/Detail/Aktuell/iiia6/"
              "beschaeftigung-sozbe-wz2008-zeitreihe/wz2008-zeitreihe-d-0-xlsx.xlsx?__blob=publicationFile")
DE_ZIEL = ORDNER / "daten" / "deutschland.json"
# Wirtschaftsabteilungen (WZ 2008) je Branche, passend zu den Zeilen im Regionalreport
ABTEILUNGEN = {
    "A": [1, 2, 3], "BDE": [5, 6, 7, 8, 9, 35, 36, 37, 38, 39], "C": range(10, 34),
    "C1": [10, 11, 12, 13, 14, 15, 18, 21, 31], "C2": [24, 25, 26, 27, 28, 29, 30, 32, 33],
    "C3": [16, 17, 19, 20, 22, 23], "F": [41, 42, 43], "G": [45, 46, 47], "H": range(49, 54), "I": [55, 56],
    "J": range(58, 64), "K": [64, 65, 66], "LM": range(68, 76), "N": range(77, 83), "OU": [84, 99], "P": [85],
    "Q1": [86], "Q2": [87, 88], "RST": range(90, 99),
}


def lies_deutschland(inhalt, quartal):
    """Amtliche Bundeswerte zum selben Stichtag und Zeitreihe jeweils Ende März."""
    blatt = openpyxl.load_workbook(io.BytesIO(inhalt), read_only=True, data_only=True)["1"]
    kopf, reihe, monat = None, {}, {"03": "März", "06": "Juni", "09": "September", "12": "Dezember"}
    jahr = None
    for r in blatt.iter_rows(values_only=True):
        r = list(r)
        if any(str(z or "").startswith("99 ") for z in r):
            kopf = {int(str(z)[:2]): i for i, z in enumerate(r) if str(z or "")[:2].isdigit() and str(z)[2:3] == " "}
        if kopf and len(r) > 2:
            if str(r[0] or "").strip().isdigit():
                jahr = str(r[0]).strip()
            name = str(r[1] or "").strip()
            if jahr and name in monat.values() and isinstance(r[2], (int, float)):
                reihe[jahr, name] = r
    def werte(j):
        r = reihe[j, monat[quartal[4:]]]
        aus = {k: sum(int(r[kopf[a]]) for a in ab if a in kopf) for k, ab in ABTEILUNGEN.items()}
        return {"S": int(r[2]), **aus}
    j = int(quartal[:4])
    jetzt = werte(str(j))
    fehlen = {a for ab in ABTEILUNGEN.values() for a in ab} - set(kopf)
    ohne = jetzt["S"] - sum(v for k, v in jetzt.items() if k not in {"S", "C1", "C2", "C3"})
    if not 0 <= ohne < 10000:
        raise Aufbau(f"Deutschland: Summe der Branchen passt nicht ({ohne}, fehlend {sorted(fehlen)})")
    return {"quartal": quartal, "jetzt": jetzt, "vorjahr": werte(str(j - 1)),
            "maerz": {a: int(r[2]) for (a, m), r in reihe.items() if m == "März" and int(a) >= 2016},
            "auto": {a: int(r[kopf[29]]) for (a, m), r in reihe.items() if m == "März" and int(a) >= 2016}}


def hole(url, versuche=5):
    for v in range(versuche):
        warte = PAUSE * 2 ** v
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": KENNUNG}), timeout=60) as a:
                return a.read()
        except urllib.error.HTTPError as f:
            if f.code == 404:
                return None
            fehler = f
            if f.code == 429:
                warte = SPERRE
            if (f.headers.get("Retry-After") or "").isdigit():
                warte = max(warte, min(int(f.headers["Retry-After"]), 900))
        except OSError as f:
            fehler = f
        if v < versuche - 1:
            print("Neuer Versuch in", warte, "Sekunden:", fehler, flush=True)
            time.sleep(warte)
    raise RuntimeError(f"Abruf gescheitert: {url}: {fehler}")


def quartale(heute):
    """Mögliche Stichtage, jüngster zuerst. Veröffentlicht wird rund ein halbes Jahr später."""
    q = [(j, m) for j in (heute.year, heute.year - 1) for m in (12, 9, 6, 3)]
    return [f"{j}{m:02d}" for j, m in q if datetime.date(j, m, 28) < heute]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--nur", help="nur diese Schlüssel, mit Komma getrennt")
    p.add_argument("--quartal", help="z. B. 202603, sonst das jüngste veröffentlichte")
    a = p.parse_args()
    alle = [z["ags"] for z in csv.DictReader(KREISE.open(encoding="utf-8"), delimiter=";")]
    # Gemischte Reihenfolge, damit auch ein halber Lauf Kreise aus allen Ländern enthält.
    ziele = a.nur.split(",") if a.nur else sorted(alle, key=lambda s: s[::-1])
    bestand = json.loads(ZIEL.read_text(encoding="utf-8")) if ZIEL.exists() else {}

    q, erster = a.quartal, None
    if not q:
        for q in quartale(datetime.date.today()):
            erster = hole(ADRESSE.format(q=q, ags=ziele[0]))
            time.sleep(PAUSE)
            if erster:
                break
        else:
            sys.exit("Kein Quartal gefunden")
    if not a.nur:
        inhalt = hole(DE_ADRESSE)
        if not inhalt:
            sys.exit("Bundeswerte nicht gefunden")
        DE_ZIEL.write_text(json.dumps(lies_deutschland(inhalt, q), ensure_ascii=False, indent=1), encoding="utf-8")
        time.sleep(PAUSE)
    if bestand.get("quartal") != q:
        bestand = {"quartal": q, "abgerufen": None, "kreise": {}}
    print("Quartal", q, flush=True)
    fehler = []
    for ags in ziele:
        if ags in bestand["kreise"]:
            continue
        try:
            inhalt = erster if erster and ags == ziele[0] else hole(ADRESSE.format(q=q, ags=ags))
            if not inhalt:
                raise RuntimeError(f"{ags}: 404")
            bestand["kreise"][ags] = lies(inhalt, ags)
            bestand["abgerufen"] = datetime.date.today().isoformat()
            ZIEL.write_text(json.dumps(bestand, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
        except (RuntimeError, Aufbau, KeyError, ValueError) as f:
            fehler.append(ags)
            print("Fehler", ags, f, flush=True)
            if len(fehler) > 15:
                sys.exit("Zu viele Fehler, Abbruch")
        print(ags, len(bestand["kreise"]), flush=True)
        if ags != ziele[-1]:
            time.sleep(PAUSE)
    if fehler:
        sys.exit(f"Nicht geladen: {', '.join(fehler)}")


if __name__ == "__main__":
    main()
