// Sturmgebiete – von Dan festgelegt am 2026-12-19 (vorher Vorschlag).
// Raster 60 × 41 aus data.js: r = Zeile 0–40 (Nord → Süd), c = Spalte 0–59 (West → Ost).
// Dan nennt Felder in der Prüfansicht h/v: c = h + 2, r = 41 − v.
// Ein Feld gehört zu einem Gebiet, wenn es kein Land (#) ist und die Regel zutrifft.
// Die Gebiete dürfen sich überlappen (Dan): Eine Sturmkarte betrifft immer nur ihr eigenes Gebiet.
// Ohne Regionalsturm (nur der grosse Nordwest-Sturm): Øresund mit Køge Bucht, Klintholm und
// einzelne Randfelder. Abgrenzung im Detail: SPIELVERSTAENDNIS.md, Abschnitt Sturmgebiete.
(function () {
  // Kieler Bucht: südlich Marstal (Zeile 28), westlich Langeland/Bagenkop (Spalte 20);
  // ab Fehmarns Nordspitze (Zeile 34) bis zur Westküste Fehmarns (Spalte 24).
  const kielerBuchtAlt = (r, c) => r >= 29 && (c <= 20 || (r >= 34 && c <= 24));
  // Dan, 2026-12-19 (h/v aus der Prüfansicht, c = h + 2, r = 41 − v):
  // ergänzt h19–h22 / v8–v12 (r29–33, c21–24, überlappt mit dem Fehmarnbelt);
  // ohne h22 v1 (r40 c24) und ohne h4 v12 (r29 c6).
  // Dan, 2026-12-19: ohne die Felder auf der Linie h22 (Spalte 24).
  const kielerBucht = (r, c) => c !== 24 && !(r === 29 && c === 6) &&
    (kielerBuchtAlt(r, c) || (r >= 29 && r <= 33 && c >= 21 && c <= 24));

  window.STURMGEBIETE = [
    {
      id: 'kieler-bucht', name: 'Kieler Bucht', wind: 'W',
      karte: 'Für die Kieler Bucht (südlich Marstal und westlich Fehmarn)',
      drin: kielerBucht,
    },
    {
      id: 'fehmarnbelt', name: 'Fehmarnbelt, Kadetrinne und Mecklenburger Bucht', wind: 'SW',
      karte: 'östlich Bagenkop und westlich Klintholm',
      // östlich Bagenkop (Spalte 21) bis westlich Klintholm (Spalte 38), südlich Lolland/Falster
      // (ab Zeile 29); östlich Falster bis unter Møn schon ab Zeile 25.
      // Dan, 2026-12-19: ergänzt h19–h22 / v4–v7 (r34–37, c21–24, überlappt mit der Kieler Bucht).
      drin: (r, c) => (!kielerBuchtAlt(r, c) && c >= 21 && c <= 38 && (r >= 29 || (c >= 36 && r >= 25))) ||
        (r >= 34 && r <= 37 && c >= 21 && c <= 24),
    },
    {
      id: 'kattegat', name: 'Kattegat', wind: 'O',
      karte: 'nördlich von Ballen, ohne den Øresund ab Helsingør',
      // Dan, 2026-12-19: nördlich von Ballen, ohne die Zeile von Ballen (v31), also bis Zeile 9; der Øresund ab Helsingør
      // (Zeile 5, ab Spalte 36) gehört nicht dazu. Spalte 42 ist die schwedische Küste.
      drin: (r, c) => r <= 9 && c <= 42 && (c < 36 || r <= 4),
    },
    {
      id: 'mittlere-ostsee', name: 'Mittlere Ostsee', wind: 'NW',
      karte: 'Südküste Schweden, östlich Klintholm, mit der Fakse Bugt bis Præstø',
      // östlich Klintholm (ab Spalte 39), südlich der Schonenküste (ab Zeile 17);
      // die Hanöbucht östlich von Schonen (ab Spalte 56) gehört dazu.
      // Dan, 2026-12-19: dazu die ganze Fakse Bugt bis und mit v23 und bis Præstø (r18–23, c34–39, ohne die roten
      // Wartefelder von Bøgestrøm) und h53 v28–v33 (c55, r8–13); ohne h38–h40 v24 (r17, c40–42).
      // Dan, 2026-12-19: ohne Klintholm und die Felder darunter (h37 = Spalte 39 ab Zeile 25).
      drin: (r, c) => !(r === 17 && c >= 40 && c <= 42) && !(c === 39 && r >= 25) && (
        (c >= 39 && (r >= 26 || (c >= 40 && r >= 17) || c >= 56)) ||
        (r >= 18 && r <= 23 && c >= 34 && c <= 39 && window.BOARD.grid[r][c] !== 'R') ||
        (c === 55 && r >= 8 && r <= 13) || (r === 16 && c === 55)),  // Skillinge (Dan)
    },
    {
      id: 'belte', name: 'Belte und Smålandsfarvandet', wind: 'S',
      karte: 'südlich Ballen, nördlich Bagenkop, westlich Vordingborg',
      // Neue Karte von Dan (2026-12-19): südlich Ballen (ab v30), nördlich Bagenkop (bis und mit
      // v11, dort Überlappung mit der Kieler Bucht), westlich Vordingborg (bis und mit h31, Vordingborg gehört dazu).
      // Ohne Køge Bucht und Øresund (nördlich v23 ab h31), ohne Fehmarnbelt, Kattegat, mittlere Ostsee.
      drin: null,
    },
    {
      id: 'oeresund', name: 'Øresund', wind: 'N',
      karte: 'östlich Gilleleje, südlich Mölle, westlich Malmö, nördlich Rødvig',
      // Neue Karte von Dan (2026-12-19), genau nach Kartentext; die Linie des Orts gehört nicht dazu:
      // östlich Gilleleje (Spalte 35) → ab 36, südlich Mölle (Zeile 1) → ab 2,
      // westlich Malmö (Spalte 43) → bis 42, nördlich Rødvig (Zeile 19) → bis 18.
      // Überlappt mit dem Kattegat (nördlich Helsingør) und der mittleren Ostsee (Skanør, Fakse Bugt).
      drin: (r, c) => r >= 2 && r <= 18 && c >= 36 && c <= 42,
    },
  ];
  {
    const andere = window.STURMGEBIETE.filter((g) => g.id !== 'belte' && g.id !== 'kieler-bucht');
    window.STURMGEBIETE.find((g) => g.id === 'belte').drin = (r, c) =>
      // Dan: „westlich/nördlich/südlich von X“ heisst ohne die Linie von X (Ballen Zeile 10,
      // Bagenkop Zeile 30, Vordingborg Spalte 33).
      (r >= 11 && r <= 29 && c <= 32 && !(r <= 17 && c >= 33) && !andere.some((g) => g.drin(r, c))) ||
      (r >= 27 && r <= 29 && c >= 13 && c <= 23);   // Dan: v12–v14 von h11 bis Lolland (h21), auch an der Südspitze Langelands (überlappt mit Kieler Bucht und Fehmarnbelt)
  }

  // Ortsgebiete für Ereigniskarten – VORSCHLAG, von Dan noch nicht bestätigt.
  window.ORTSGEBIETE = [
    {
      id: 'grosser-belt', name: 'Grosser Belt', karte: '035 Grosse Belt-Passage',
      text: 'nördlich Lohals, südlich Samsø',
      // Zeilen 11–22: unterhalb der Südküste von Samsø (Ballen, Zeile 10) bis oberhalb Lohals (Zeile 23).
      // Spalten 19–24: von der Ostküste Fünens (Kerteminde, Spalte 19) bis zur Westküste Seelands.
      // Die Durchfahrt westlich von Agersø und Omø gehört dazu, das Smålandsfarvandet östlich davon nicht.
      drin: (r, c) => r >= 11 && r <= 22 && c >= 19 && c <= 24,
    },
  ];

  // Liefert das Ortsgebiet (mit id) eines Feldes, falls es darin liegt, sonst null.
  window.ortsgebietVon = function (r, c, id) {
    const row = window.BOARD && window.BOARD.grid[r];
    if (!row || row[c] === undefined || row[c] === '#') return null;
    return window.ORTSGEBIETE.find((g) => (!id || g.id === id) && g.drin(r, c)) || null;
  };

  // Liefert alle Sturmgebiete eines Feldes (Liste, evtl. leer). Gebiete dürfen sich überlappen.
  window.sturmgebieteVon = function (r, c) {
    const row = window.BOARD && window.BOARD.grid[r];
    if (!row || row[c] === undefined || row[c] === '#') return [];
    return window.STURMGEBIETE.filter((g) => g.drin(r, c));
  };
  // Liefert das erste Sturmgebiet eines Feldes oder null (nur noch für Anzeigen).
  window.sturmgebietVon = function (r, c) {
    return window.sturmgebieteVon(r, c)[0] || null;
  };
})();
