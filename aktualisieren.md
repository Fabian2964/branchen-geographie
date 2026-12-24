# Daten aktualisieren

**Automatisch:** „Daten laden“ sucht am 12. jedes Monats ein neues Quartal, lädt es und baut die Seite neu. Fehlen Kreise, bleibt die letzte Fassung stehen, der nächste Lauf macht weiter. „Prüfen“ schlägt am 3. jedes Monats fehl, wenn Daten zu alt sind. Die Seite warnt dann auch selbst.

**Von Hand, einmal im Jahr:** `daten/betriebe.csv`. Regionalstatistik.de blockt automatische Abrufe. Tabelle 52111-01-02-4 im Browser öffnen, Werte übernehmen, Stand in `docs/daten/quellen.json` anpassen, `python3 skripte/bauen.py` starten.

**Bei Kreisreformen:** `daten/kreise.csv`, `daten/betriebe.csv`, `docs/daten/karte.json` und `orte.json` anpassen.

**Veröffentlichen:** Erst wenn die Repository-Variable `VEROEFFENTLICHEN` auf `ja` steht, geht jede geprüfte Fassung online.
