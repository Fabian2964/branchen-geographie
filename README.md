# Branchen-Atlas: Wovon lebt Ihr Kreis?

Karte und Branchenprofil für alle 401 Kreise. Die Seite liegt in `docs/` und braucht keinen Server, keine Cookies und keine Statistik.

## Quellen
| Quelle | Inhalt | Stand | Lizenz |
|---|---|---|---|
| Bundesagentur für Arbeit, Regionalreport über Beschäftigte | Beschäftigte je Kreis nach 18 Branchen, Vorjahr, Märzwerte seit 2016 | 31. März 2026 | mit Quellenangabe |
| Bundesagentur für Arbeit, Zeitreihe Wirtschaftszweige | Deutschlandwerte | 31. März 2026 | mit Quellenangabe |
| Destatis, Regionale Wirtschaftsstruktur | Niederlassungen, Beschäftigte | 2025 | mit Quellenangabe |
| Regionalstatistik, Tabelle 52111-01-02-4 | Größenklassen | 2024 | dl-de/by-2-0 |
| BKG | Kreisgrenzen, vereinfacht | 1. Januar 2026 | dl-de/by-2-0 |
| Destatis, OpenStreetMap | Orte, Postleitzahlen | 2025, 2026 | dl-de/by-2-0, ODbL |

## Bekannte Lücken
- Die Autoindustrie ist je Kreis nicht einzeln ausgewiesen, nur in „Metall, Autos, Maschinen“.
- Branchen je Kreis gibt es im Report nur für das aktuelle und das vorige Jahr. Der Verlauf seit 2016 gilt für alle Jobs.
- Gesperrte Werte werden nicht geschätzt, sondern als Summe gezeigt.
- Größenklassen fehlen für Hanau und den Main-Kinzig-Kreis (Hanau ist seit 2026 kreisfrei).
- Ein Tracker für Stellenabbau fehlt, weil es keine vollständige amtliche Quelle gibt.

## Befehle
```
python3 skripte/laden.py     # Kreise laden, 60 Sekunden Pause je Abruf, rund 7 Stunden, macht nach Abbruch weiter
python3 skripte/bauen.py     # docs/daten/branchen.json bauen und prüfen
npm ci && npm test           # Daten und Rechnung
npm run test:seite           # Bedienung und Barrierefreiheit, ECHT=1 für echte Daten
```

Aktualisieren: siehe [aktualisieren.md](aktualisieren.md).
