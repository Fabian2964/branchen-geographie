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
PAUSE = 30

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


def hole(url, versuche=4):
    for v in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": KENNUNG}), timeout=60) as a:
                return a.read()
        except urllib.error.HTTPError as f:
            if f.code == 404:
                return None
            fehler = f
        except OSError as f:
            fehler = f
        if v < versuche - 1:
            time.sleep(PAUSE * 2 ** v)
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
    ziele = a.nur.split(",") if a.nur else alle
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
