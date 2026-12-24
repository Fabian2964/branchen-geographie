"""Prüft Abruf und Aufbau mit erfundenen Zahlen, ohne Netz."""
import json, pathlib, subprocess, sys, tempfile, unittest
from datetime import date

ORDNER = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ORDNER / "skripte"))
import bauen

DE = {b: 50 for b in bauen.BLAETTER} | {"S": 900, "C": 150}


def kreis(**neu):
    d = {b: 50 for b in bauen.BLAETTER} | {"S": 900, "C": 150}
    return d | neu


class Bauen(unittest.TestCase):
    def test_groesste_branche(self):
        self.assertEqual(bauen.spitze(kreis(G=200, S=1050), DE, lambda a, b: a), "G")

    def test_gesperrte_industrie_heisst_x(self):
        self.assertEqual(bauen.spitze(kreis(C2=None, C3=None, C=None, S=1500), DE, lambda a, b: a), "X")

    def test_gesperrte_dienste_bleiben_offen(self):
        self.assertIsNone(bauen.spitze(kreis(J=None, K=None, S=1500), DE, lambda a, b: a))

    def test_kleine_luecke_aendert_die_spitze_nicht(self):
        self.assertEqual(bauen.spitze(kreis(A=None, G=200, S=1050), DE, lambda a, b: a), "G")

    def test_bekannte_industrie_grenzt_rest_ein(self):
        self.assertEqual(bauen.offen(kreis(C1=None, A=None)), [(["C1"], 50), (["A"], 50)])

    def test_zu_grosse_summe_bricht_ab(self):
        r = {"jetzt": kreis(S=100), "vorjahr": kreis(), "maerz": {}}
        with self.assertRaises(bauen.Fehler):
            bauen.zeile("00000", "Test", r, DE, {})

    def test_fehlende_kreise_brechen_ab(self):
        with self.assertRaises(bauen.Fehler):
            bauen.baue({"1": "Test"}, {}, {"quartal": "202603", "kreise": {}}, {"quartal": "202603", "jetzt": DE})

    def test_beispieldaten_haben_alle_kreise(self):
        with tempfile.TemporaryDirectory() as t:
            ziel = pathlib.Path(t) / "b.json"
            subprocess.run([sys.executable, ORDNER / "tests" / "beispieldaten.py", ziel], check=True, capture_output=True)
            d = json.loads(ziel.read_text(encoding="utf-8"))
        self.assertTrue(d["beispiel"])
        self.assertEqual(len(d["kreise"]), 401)


class Veroeffentlicht(unittest.TestCase):
    """Prüft die Dateien, die wirklich auf die Seite gehen."""

    @classmethod
    def setUpClass(cls):
        lies = lambda n: json.loads((ORDNER / "docs" / "daten" / n).read_text(encoding="utf-8"))
        cls.d, cls.karte, cls.orte, cls.quellen = map(lies, ("branchen.json", "karte.json", "orte.json", "quellen.json"))

    def test_keine_beispieldaten(self):
        self.assertNotIn("beispiel", self.d)

    def test_alle_kreise_auf_karte_und_in_daten(self):
        ids = {k["id"] for k in self.d["kreise"]}
        self.assertEqual(len(ids), 401)
        self.assertEqual(ids, {k["id"] for k in self.karte if k["id"] != "grenzen"})

    def test_summe_passt_zu_deutschland(self):
        summe = sum(k["s"] for k in self.d["kreise"])
        self.assertLess(abs(summe / self.d["de"]["s"] - 1), 0.002)

    def test_gegen_veroeffentlichte_zahl(self):
        """Destatis nennt für den 31. März 2026 insgesamt 34 825 934 Beschäftigte:
        https://www.destatis.de/DE/Themen/Arbeit/Arbeitsmarkt/Erwerbstaetigkeit/Tabellen/berufsbereiche-geschlecht.html"""
        de = json.loads((ORDNER / "daten" / "deutschland.json").read_text(encoding="utf-8"))
        self.assertEqual(de["maerz"]["2026"], 34825934)

    def test_quellen_nicht_zu_alt(self):
        heute = date.today()
        for q in self.quellen:
            jahr, monat = (int(x) for x in (q["stand"] + "-12").split("-")[:2])
            alter = (heute.year - jahr) * 12 + heute.month - monat
            self.assertLessEqual(alter, q["hoechstalterMonate"], q["id"])

    def test_stand_der_seite_gleich_quelle(self):
        self.assertTrue(next(q for q in self.quellen if q["id"] == "ba")["stand"].startswith(self.d["stand"][:7]))


if __name__ == "__main__":
    unittest.main()
