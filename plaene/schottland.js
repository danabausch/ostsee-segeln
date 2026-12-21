/* Ostsee-Segeln · Planpaket „Schottland“ (FR-12 Stufe 3): Westküste und Norden, Start und Ziel Oban.

   Datengetrieben: Raster, Häfen, Durchfahrten, Kartentexte und Bilder erzeugt app/werkzeuge/schottland-paket.py
   aus plan/schottland/ (Raster und Plan von IMPECCABLE, Kartentexte von Dan freigegeben) und CHAT-GPT/Graphics (Kartenbilder) als plaene/schottland-daten.js und
   assets/schottland/. Wechselt das Raster (z. B. die gestreckte Fassung), genügt ein neuer Lauf des Werkzeugs.

   Vorerst (COORDINATOR, Dan entscheidet noch):
   - Gefahren und Sturmgebiete aus raster.json → vorschlaege bleiben AUS. Sturmwarnungen für ein Gebiet treffen
     hier niemanden; die Karte „alle“ (Nordwest-Sturm) gilt wie überall.
   - Windkarten wie in der Ostsee, Aktionen der Ereigniskarten wie in der Ostsee (Wirkung im Kern).
   - Ortsbezogene Karten 035, 039, 042 ohne Ort: Sie kommen ins Kartenfach und wirken nicht (ohneOrt).
   - Keine weissen Linien, Brücken, Sperrzonen oder Verkehrstrennung. */
(function (OS) {
  'use strict';
  const D = (window.OS_PLANDATEN || {}).schottland;
  const OST = OS.plaene.von('ostsee');
  const kopie = x => JSON.parse(JSON.stringify(x));
  OS.plaene.registriere({
    id: 'schottland', name: 'Schottland', bereit: !!D,
    versteckt: true,   // Dans Entscheid 21.12.: vorerst nicht in der Planwahl (Überraschung). Diese Zeile löschen, dann ist er wählbar. ?plan=schottland geht immer.
    meta: 'Start und Ziel Oban · Westküste und Inseln',
    untertitel: 'ab Oban, alle Etappen, zurück nach Oban',
    sonderfelder: 'Wartefelder und Schleusen',
    bild: { vektor: 'assets/schottland/spielplan.svg', scan: 'assets/schottland/spielplan.jpg', alt: 'Spielplan Schottland von Oban bis Orkney', vorschau: 'assets/schottland/vorschau.jpg' },
    karteBild: nr => D && D.karten.includes(nr) ? `assets/schottland/karten/${nr}.jpg` : 'assets/schottland/karten/platzhalter.jpg',

    /* Start und Ziel: Oban (aus raster.json). Wind aus West wie in der Ostsee. */
    start: { hafen: D ? D.start.hafen : 'Oban', felder: D ? D.start.felder : [], wind: 6, windText: 'West' },
    ziel: D ? D.ziel : 'Oban',

    orte: {},                                   // 035, 039, 042: Orte entscheidet Dan noch
    ohneOrt: ['035', '039', '042'],
    sturmVonKarte: { alle: 'alle' },            // Sturmgebiete aus
    windkarten: OST.windkarten,                 // dieselben 22 Windkarten wie in der Ostsee
    hv: { h0: 0 },                              // Feldnamen: h = c + 1, v = 41 − r (Ostsee: h = c − 2)

    /* Daten für window.* (frische Kopien, der Kern ergänzt die Kartentexte) */
    daten: () => ({
      BOARD: kopie(D.BOARD), SONDERFELDER: kopie(D.SONDERFELDER), EREIGNISKARTEN: kopie(D.EREIGNISKARTEN),
      RICHTUNGEN_DAN: {}, RICHTUNGEN_GESPERRT: {}, RICHTUNGEN_KEIN_DURCHQUEREN: {}, RICHTUNGEN_SPEZIAL: {},
      STURMGEBIETE: [], ORTSGEBIETE: []
    })
  });
})(window.OS = window.OS || {});
