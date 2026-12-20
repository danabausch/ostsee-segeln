/* Ostsee-Segeln · Planpaket „Ostsee“ (FR-12): das Original von Dans Brett, Start und Ziel Kiel.

   Daten dieses Pakets (unverändert, liegen seit Stufe A im App-Ordner und setzen ihre Globalen selbst):
     data.js          window.BOARD (Raster 60 × 41, Häfen), window.EREIGNISKARTEN
     sonderfelder.js  window.SONDERFELDER (Wartefelder, Durchfahrten, Brücken, Sperrzonen, VTG, Korrekturen)
     richtungen.js    window.RICHTUNGEN_* (weisse Linien, von Dan abgenommen)
     sturmgebiete.js  window.STURMGEBIETE, window.ORTSGEBIETE und ihre Abfragen
     assets/spielplan.svg (Vektorplan, IMPECCABLE), assets/spielplan.jpg (Scan), assets/karten/NNN.jpg (Fotokarten)
   Hier stehen dazu: Lage des Rasters auf dem Bild, Handkorrekturen am Raster (aus kern/regeln.js hierher
   verschoben, Wortlaut gleich), Start, Windkarten, Ortsbezüge der Ereigniskarten. „Die Ostsee fassen wir
   nicht an“ (Dan, 2026-12-20): Änderungen hier nur auf Zuruf von Dan. */
(function (OS) {
  'use strict';
  OS.plaene.registriere({
    id: 'ostsee', name: 'Ostsee', bereit: true,
    meta: 'Start und Ziel Kiel · das Original',
    untertitel: 'ab Kiel, alle Etappen, zurück nach Kiel',
    sonderfelder: 'Wartefelder, Durchfahrten, Brücken und Fähren, Sperrzonen und Verkehrstrennung',
    bild: { vektor: 'assets/spielplan.svg', scan: 'assets/spielplan.jpg', alt: 'Spielplan Ostsee von Kiel bis Bornholm', vorschau: 'assets/spielplan.svg' },
    karteBild: nr => `assets/karten/${nr}.jpg`,

    /* Start und Ziel: Kiel. Startplätze zuerst r36 c15 und r37 c15 (mit Ausfahrt nach Norden), dann die
       übrigen Hafenfelder von Kiel. Wind aus West (6). */
    start: { hafen: 'Kiel', felder: [[36, 15], [37, 15]], wind: 6, windText: 'West' },
    ziel: 'Kiel',

    /* Ortsbezüge der Ereigniskarten (die Wirkung steht im Kern, WIRKUNG in kern/spiel.js) */
    orte: {
      nyhavn: 'København',             // 042: diesen Hafen als Etappe aufnehmen
      shelter: 'Burg',                 // 039: nach diesem Hafen 1 Feld mehr pro Zug
      belt: 'grosser-belt',            // 035: Ortsgebiet aus sturmgebiete.js
      beltTitel: 'Grosse Belt-Passage'
    },
    kartenHinweise: {
      '039': 'Sobald du in Burg warst, ziehst du jeden Zug 1 Feld mehr.',
      '035': 'Sobald du im Grossen Belt bist, kannst du zu Zugbeginn 3 Felder nach Nord oder Süd vorrücken.'
    },
    /* Alte Spielstände: umbenannte Häfen (CR-10, Dan) */
    umbenannt: { Maasholm: 'Kappeln', Eckenförde: 'Eckernförde' },   // Eckenförde: Schreibweise korrigiert (Dan)

    /* Sturmkarte (Wert sturm) → Gebiet in sturmgebiete.js */
    sturmVonKarte: { 'Kieler Bucht': 'kieler-bucht', Fehmarnbelt: 'fehmarnbelt', Kattegat: 'kattegat', 'mittlere Ostsee': 'mittlere-ostsee', Belte: 'belte', Öresund: 'oeresund', alle: 'alle' },

    /* Windkarten in der Reihenfolge der Karten-ids (Spielstände speichern die id). Sturmwarnungen sind
       ortsbezogen, Winddrehungen gleich wie überall. */
    windkarten: [].concat(
      Array(3).fill({ titel: 'Winddrehung', text: 'Der Wind dreht um 45° recht.', dreh: 1 }),
      Array(3).fill({ titel: 'Winddrehung', text: 'Der Wind dreht um 45° rück.', dreh: -1 }),
      Array(2).fill({ titel: 'Winddrehung', text: 'Der Wind dreht um 90° recht.', dreh: 2 }),
      Array(2).fill({ titel: 'Winddrehung', text: 'Der Wind dreht um 90° rück.', dreh: -2 }),
      [{ titel: 'Winddrehung', text: 'Der Wind dreht um 180°.', dreh: 4 },
       { titel: 'Sturmwarnung', text: 'Für die Kieler Bucht (südlich Marstal und westlich Fehmarn) ist ein Sturmtief angesagt. Der Wind dreht auf West. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 6, sturm: 'Kieler Bucht' },
       { titel: 'Sturmwarnung', text: 'Für Fehmarnbelt, Kadetrinne und Mecklenburger Bucht (östlich Bagenkop, westlich Klintholm) ist ein Sturmtief angesagt. Der Wind dreht auf Südwest. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 5, sturm: 'Fehmarnbelt' },
       { titel: 'Sturmwarnung', text: 'Für das Kattegat (nördlich von Ballen, ohne den Øresund ab Helsingør) ist ein Sturmtief angesagt. Der Wind dreht auf Ost. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 2, sturm: 'Kattegat' },
       { titel: 'Sturmwarnung', text: 'Für die mittlere Ostsee (Südküste Schweden, östlich Klintholm, mit der Fakse Bugt bis Præstø) ist ein Sturmtief angesagt. Der Wind dreht auf Nordwest. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 7, sturm: 'mittlere Ostsee' },
       { titel: 'Sturmwarnung', text: 'Nordwest-Sturm bis 10 Beaufort. Der Wind dreht auf Nordwest. Alle Mitspieler laufen sofort den nächstgelegenen Hafen an!', setze: 7, sturm: 'alle' },
       // Neue Karte von Dan (2026-12-19), hinten angehängt, damit die bisherigen Karten-ids gleich bleiben
       { titel: 'Sturmwarnung', text: 'Für die Belte und das Smålandsfarvandet (südlich Ballen, nördlich Bagenkop, westlich Vordingborg) ist ein Sturmtief angesagt. Der Wind dreht auf Süd. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 4, sturm: 'Belte' },
       { titel: 'Sturmwarnung', text: 'Für den Øresund (östlich Gilleleje, südlich Mölle, westlich Malmö, nördlich Rødvig) ist ein Sturmtief angesagt. Der Wind dreht auf Nord. Alle Mitspieler in diesem Gebiet laufen sofort den nächstgelegenen Hafen an!', setze: 0, sturm: 'Öresund' },
       // Dan, 2026-12-19: 4 Winddrehungen mehr, damit der Sturmanteil mit 7 Sturmkarten wieder stimmt (22 Karten)
       { titel: 'Winddrehung', text: 'Der Wind dreht um 45° recht.', dreh: 1 },
       { titel: 'Winddrehung', text: 'Der Wind dreht um 45° rück.', dreh: -1 },
       { titel: 'Winddrehung', text: 'Der Wind dreht um 90° recht.', dreh: 2 },
       { titel: 'Winddrehung', text: 'Der Wind dreht um 90° rück.', dreh: -2 }]
    ),

    /* Demo-Partie (?szene=…): Routen, Positionen, letzter Hafen */
    demo: {
      routen: [['Heiligenhafen', 'Burg', 'Bagenkop', 'Rødby', 'Klintholm', 'København', 'Ystad', 'Sassnitz', 'Marstal', 'Svendborg'],
        ['Søby', 'Fåborg', 'Assens', 'Nyborg', 'Korsør', 'Omø', 'Kalundborg', 'Ballen', 'Århus', 'Gedser']],
      pos: [{ r: 33, c: 32 }, { r: 24, c: 30 }],
      letzterHafen: ['Bagenkop', 'Nyborg']
    },

    /* Beim Bereitstellen, bevor der Kern das Raster liest (aus kern/regeln.js, Wortlaut gleich) */
    vorbereiten(B) {
    /* Lage des Rasters auf dem Planbild assets/spielplan.jpg (IMPECCABLE, 2026-12-19): Das Bild
       zeigt nur 2 der 5 Landspalten links (passt auf das 4:3-iPad). Die Spalten 0–2 liegen links
       ausserhalb des Bildes (x0 negativ), die Spaltennummern bleiben gleich. Hier festgehalten,
       damit ein neu erzeugtes data.js die Werte nicht zurücksetzt. Bild und Werte gehören zusammen. */
    Object.assign(B, {
      bild: { w: 7283, h: 5315 },
      cell: { x0: -0.025894137031443085, y0: 0.0333584195672625, w: 0.016686667582040366, h: 0.022784571966133583 },
      kompass: { x: 0.7962353700398187, y: 0.179 },
      original: { x0: 0.0269119868186187, x1: 1.0 }
    });

    /* ---------- Handkorrekturen am erkannten Raster (Raster 60 × 41) ----------
       data.js wird aus dem Planbild erzeugt. Was die Erkennung falsch macht, wird
       hier beim Laden überschrieben, damit es ein neuer Lauf nicht zurückbringt.
       Quelle: SPIELVERSTAENDNIS.md, Offene Fragen (Prüfung 2026-12-19). */
    (function korrigiere() {
      const setze = (r, c, z) => { const row = B.grid[r]; if (row && row[c] !== undefined && row[c] !== z) B.grid[r] = row.slice(0, c) + z + row.slice(c + 1); };
      // Windrose auf Schonen (Zeilen 0–8, Spalten 43–55): gedruckte Rose, kein Wasser
      for (let r = 0; r <= 8; r++) for (let c = 43; c <= 55; c++) setze(r, c, '#');
      // gelbe Buchstaben NW/SW der Windrose
      setze(1, 44, '#'); setze(11, 44, '#');
      // Hafenpunkte auf die gelben Hafenfelder
      const verschiebe = (n, r, c) => { const h = B.harbors.find(x => x.n === n); if (h) { h.r = r; h.c = c; h.sicher = true; setze(r, c, 'H'); } };   // geprüft und korrigiert
      verschiebe('Nyborg', 20, 21);
      verschiebe('Warnemünde', 40, 36);   // Dan, Feldprüfung 2026-12-19: Hafenfeld r40 c36, r39 c36 ist Wasser
      // Korrekturen aus sonderfelder.js (USER-INTERACTION): Windrose Zeilen 9–12, Kiel-Emblem,
      // Hafenfeld København, Sperrzonen-Felder, Durchfahrten. Gelten für jede Partie.
      // Zuerst diese, danach Dans Feldprüfung: Dans Angaben haben Vorrang.
      const SF = window.SONDERFELDER;
      if (SF && SF.korrekturen) SF.korrekturen.forEach(k => { if (k.hafen) verschiebe(k.hafen, k.r, k.c); else setze(k.r, k.c, k.zu); });
      // Küste südlich Maasholm (heute Wartefeld der Schlei; Dan, 2026-12-19): h10 v9 mit dem schmalen dunkelblauen Streifen ist Untiefe
      setze(32, 12, '~');
      // Küste Langeland (Dan, 2026-12-19): h19 v14 und h19 v13 sind befahrbare Teilquadrate, kein Land
      setze(27, 21, '.'); setze(28, 21, '.');
      // Dans Feldprüfung (2026-12-19, pruefung/dan-feldtypen.jsonl): reine Untiefen und Wasser ohne Kommentar,
      // [Zeile, Spalte, Typ]. Spezialfelder mit Kommentar sind hier nicht dabei.
      [[1, 41, '~'], [2, 19, '~'], [4, 35, '~'], [6, 57, '~'], [7, 28, '~'], [7, 29, '~'], [8, 28, '~'], [8, 55, '~'], [9, 27, '~'], [9, 42, '.'], [10, 11, '~'], [11, 25, '~'], [11, 43, '.'], [13, 36, '.'], [13, 37, '~'], [14, 9, '~'], [14, 14, '~'], [14, 15, '~'], [15, 19, '~'], [15, 56, '~'], [16, 11, '~'], [16, 25, '~'], [17, 9, '~'], [17, 25, '~'], [17, 34, '.'], [17, 46, '~'], [17, 53, '~'], [17, 54, '~'], [18, 20, '~'], [19, 25, '~'], [23, 14, '~'], [23, 32, '~'], [23, 35, '~'], [24, 9, '~'], [24, 16, '~'], [24, 22, '~'], [24, 37, '~'], [24, 38, '~'], [25, 19, '~'], [25, 22, '~'], [25, 37, '~'], [26, 12, '~'], [27, 9, '~'], [30, 26, '~'], [31, 48, '~'], [32, 46, '.'], [34, 25, '~'], [35, 13, '~'], [35, 24, '~'], [35, 45, '~'], [38, 49, '~'], [40, 49, '~']].forEach(([r, c, z]) => setze(r, c, z));
      // Starthafen Kiel (Dan, Prüfansicht 2026-12-19 20:24, „Gehört zum Starthafen Kiel“): h12 v4 = r37 c14 ist Hafenfeld.
      // Mit r36 c15, r37 c15 und r38 c15 (schon gelb) bildet es den Hafen Kiel. Das Start/Ziel-Emblem r38 c14 bleibt Land.
      setze(37, 14, 'H');
      // Spezialfeld h47 v10 (Dan): befahrbar, nur nach Osten offen (Richtungen in richtungen.js)
      setze(31, 49, '.');
      // Schlei (Dan, Prüfansicht 2026-12-19 21:23): h9 v10 = r31 c11 ist Wasser; Richtungen in richtungen.js
      setze(31, 11, '.');
      setze(33, 9, '.');   // h7 v8 Wasser (Dan via BUGS-CRs, "Alle drei öffnen")
      // Dans Feldprüfung, dritte Runde (2026-12-19): befahrbare Küstenteilquadrate (Land → Wasser, im Plan bleibt
      // der Druck unverändert) und zwei Untiefen bei Malmö/Dragør.
      [[19, 7, '.'], [27, 24, '.'], [2, 17, '.'], [2, 14, '.'], [4, 13, '.'], [6, 37, '.'], [15, 42, '~'], [14, 42, '~'], [18, 37, '.'], [13, 55, '.'], [24, 39, '.'], [40, 34, '.'], [27, 12, '.']].forEach(([r, c, z]) => setze(r, c, z));   // r27 c12 = h10 v14 (Als)
      // Dans Feldprüfung, zweite Runde (2026-12-19): Häfen, Durchfahrten, Wartefelder, Umfärbungen.
      // Hafenfelder gehören über die Nachbarschaft zu Vejle, Åbenrå, Nykøbing und Heiligenhafen.
      [[1, 15, '~'], [13, 7, 'H'], [16, 6, 'F'], [17, 6, 'F'], [24, 6, 'H'], [24, 7, '.'], [24, 8, '.'], [24, 18, 'F'], [25, 7, '.'], [25, 8, 'R'], [27, 32, 'F'], [29, 9, 'R'], [30, 32, 'F'], [36, 47, 'F'], [37, 24, 'H'], [37, 47, 'F'], [39, 36, '.'], [39, 48, 'F']].forEach(([r, c, z]) => setze(r, c, z));
      // Dans Prüfansicht 23:29–23:37 (Durchfahrten): h30 v12 = r29 c32 ist Land (soll '#'; früher in der zweiten Runde als 'H'). Auf h6 v29 = r12 c8 (Vejle Fjord)
      // und h4 v13 = r28 c6 (Flensburger Förde) hat Dan Richtungen gesetzt; im Plan liegt dort ein Stück Durchfahrt (dunkelblau).
      setze(29, 32, '#'); setze(12, 8, 'F'); setze(28, 6, 'F');
      // CR-10 (Dan, Prüfansicht 00:20–00:25): Maasholm aufgelöst, dafür Kappeln in der Schlei. h8 v8 = r33 c10 ist das
      // Hafenfeld Kappeln, h9 v10 = r31 c11 und h9 v9 = r32 c11 sind die Durchfahrt Schlei, h10 v10 = r31 c12 (früher
      // Maasholm) ist ihr rotes Wartefeld. Durchfahrt und Wartefeld in sonderfelder.js, Richtungen in richtungen.js.
      setze(33, 10, 'H'); setze(31, 11, 'F'); setze(32, 11, 'F'); setze(31, 12, 'R');
      // CR-11 (Dan, Prüfansicht 00:26/00:27, „Neuer Hafen: Damp“): h10 v8 = r33 c12 ist das Hafenfeld von Damp.
      setze(33, 12, 'H');
    })();
    }
  });
})(window.OS = window.OS || {});
