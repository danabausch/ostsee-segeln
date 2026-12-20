/* Ostsee-Segeln · Regeln und Plan (rein, ohne DOM)
   Alles hier hängt nur vom Raster (window.BOARD) und vom übergebenen Zustand ab.
   Läuft auf dem Plan (iPad) und auf den Händen (iPhones). */
(function (OS) {
  'use strict';
  (window.OS_STAND = window.OS_STAND || {})['kern/regeln.js'] = '20261220035036';   // Stand dieser Datei, setzt werkzeuge/version.sh

  const B = window.BOARD;
  const R = B.rows, C = B.cols;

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
  const RICHTUNG = ['Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];
  const KURZ = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1];
  const BEFAHRBAR = new Set(['.', 'H', 'R', 'F', 'T']);
  const HAFEN = B.harbors;

  const feld = (r, c) => (r >= 0 && r < R && c >= 0 && c < C) ? B.grid[r][c] : '#';
  const befahrbar = (r, c) => BEFAHRBAR.has(feld(r, c));
  const hafenNach = name => HAFEN.find(h => h.n === name);

  /* ---------- Hafenfelder (Regelklärung 11) ----------
     Zusammenhängende gelbe Felder (auch über Ecken) bilden einen Hafen, wenn
     genau ein Hafen darin liegt (Kerteminde, Kiel, Warnemünde …). Liegen zwei
     Häfen in einer Gruppe (Røsnæs/Kalundborg, Korsør/Agersø), behält jeder sein
     eigenes Feld; Felder ohne Hafen bleiben dann ohne Zuordnung. */
  const HAFEN_VON_FELD = new Array(R * C).fill(null);   // Index → Hafenname
  const FELDER_VON_HAFEN = {};                          // Hafenname → [Index]
  (function gruppiere() {
    const amFeld = {};
    HAFEN.forEach(h => { amFeld[h.r * C + h.c] = h.n; FELDER_VON_HAFEN[h.n] = [h.r * C + h.c]; });
    const gesehen = new Uint8Array(R * C);
    for (let i = 0; i < R * C; i++) {
      const r0 = (i / C) | 0, c0 = i % C;
      if (gesehen[i] || feld(r0, c0) !== 'H') continue;
      const gruppe = [], stapel = [i]; gesehen[i] = 1;
      while (stapel.length) {
        const j = stapel.pop(), r = (j / C) | 0, c = j % C; gruppe.push(j);
        for (let h = 0; h < 8; h++) {
          const nr = r + DR[h], nc = c + DC[h], k = nr * C + nc;
          if (feld(nr, nc) === 'H' && !gesehen[k]) { gesehen[k] = 1; stapel.push(k); }
        }
      }
      const namen = gruppe.filter(j => amFeld[j]).map(j => amFeld[j]);
      if (namen.length === 1) { gruppe.forEach(j => { HAFEN_VON_FELD[j] = namen[0]; }); FELDER_VON_HAFEN[namen[0]] = gruppe.slice(); }
      else gruppe.forEach(j => { if (amFeld[j]) HAFEN_VON_FELD[j] = amFeld[j]; });
    }
    // Häfen, deren Punkt nicht auf einem H-Feld liegt, behalten wenigstens ihr eigenes Feld
    HAFEN.forEach(h => { const j = h.r * C + h.c; if (!HAFEN_VON_FELD[j]) HAFEN_VON_FELD[j] = h.n; });
  })();
  const hafenAuf = (r, c) => { const n = (r >= 0 && r < R && c >= 0 && c < C) ? HAFEN_VON_FELD[r * C + c] : null; return n ? hafenNach(n) : null; };
  const imHafen = (pos, name) => { const h = hafenAuf(pos.r, pos.c); return !!h && h.n === name; };

  function besetzt(S, r, c, ausser) { return S.skipper.some((sk, i) => i !== ausser && sk.pos.r === r && sk.pos.c === c); }

  /* ---------- Reichweite (Stufe A: ohne Sonderfelder) ----------
     Liefert die Feldindizes (r * cols + c), die mit `punkte` erreichbar sind. */
  /* ---------- Reichweite ----------
     Liefert die Feldindizes (r * cols + c), die mit `punkte` erreichbar sind (Wind, Aufkreuzen,
     Kursänderung 1 Punkt, unter Spi 2 Punkte und nur Wind von hinten).
     Stufe B (opt-in, opt.streng) mit den Daten aus sonderfelder.js (Vorschläge zu den Fragen 17–24):
     - Wartefeld (rot): Wer es erreicht, hält dort. Durchfahrt (blau + Hafen darin) = 1 Feld, nur mit
       einer 1 vom Wartefeld aus (RK 4). Aus der Durchfahrt: Yacht auf ein rotes Feld derselben
       Durchfahrt, von dort normal ziehen.
     - Brücke/Fähre: Kante nur mit ungeradem Wurf (Würfel selbst). Ausnahme: Fährhafen auf der Route.
     - Sperrzone: X-Feld gesperrt, sonst nur in der Achse (N/S bzw. O/W), kein Zugende darin.
     - Verkehrstrennung: Schritte hinein, heraus und darin nur längs (NO/SW) oder quer (NW/SO);
       einmal pro Zug +2 (unter Spi +4), sobald ein Schritt längs im Gebiet liegt; kein Zugende darin.
     opt = { streng, augen, route } */
  /* Abfragen auf sonderfelder.js (Format DEV/USER-INTERACTION), einmal aufgebaut */
  let SFI = null;
  function SF() {
    if (SFI !== null) return SFI || null;
    const D = window.SONDERFELDER;
    if (!D) { SFI = false; return null; }
    const k = (r, c) => r * C + c;
    const kanten = new Map(), zonen = new Map(), vtg = new Map(), rot = new Map(), durch = new Map();
    const paar = (a, b) => { const x = k(a[0], a[1]), y = k(b[0], b[1]); return x < y ? x + '-' + y : y + '-' + x; };
    (D.kanten || []).forEach(e => kanten.set(paar(e.a, e.b), e));
    (D.sperrzonen || []).forEach(z => z.felder.forEach(([r, c]) => zonen.set(k(r, c), {
      zone: z, gesperrt: !!z.gesperrt || z.richtung == null,
      richtungen: z.richtung == null ? [] : (z.beideRichtungen ? [z.richtung, (z.richtung + 4) % 8] : [z.richtung])
    })));
    (D.vtg || []).forEach(v => {
      const laengs = [v.laengs, v.laengs + 4], quer = [(v.laengs + 2) % 8, (v.laengs + 6) % 8];
      v.felder.forEach(([r, c]) => vtg.set(k(r, c), { v, laengs, quer }));
    });
    (D.durchfahrten || []).forEach(d => {
      (d.wartebloecke || (d.wartefelder || []).map(f => [f])).forEach((blk, i) => blk.forEach(([r, c]) => rot.set(k(r, c), { d, block: i })));
      (d.felder || []).forEach(([r, c]) => durch.set(k(r, c), d));
      // Hafenfelder der Durchfahrt gehören dazu (Mehrfeld-Häfen vollständig)
      (d.haefen || []).forEach(n => (FELDER_VON_HAFEN[n] || []).forEach(j => { if (!durch.has(j)) durch.set(j, d); }));
    });
    SFI = {
      D, faehrhaefen: D.faehrhaefen || [],
      kante: (r1, c1, r2, c2) => kanten.get(paar([r1, c1], [r2, c2])) || null,
      zone: (r, c) => zonen.get(k(r, c)) || null,
      vtg: (r, c) => vtg.get(k(r, c)) || null,
      rot: (r, c) => rot.get(k(r, c)) || null,
      durch: (r, c) => durch.get(k(r, c)) || null,
      durchFelder: d => [...durch.entries()].filter(([, x]) => x === d).map(([j]) => j),
      rotFelder: d => [...rot.entries()].filter(([, x]) => x.d === d).map(([j]) => j)
    };
    return SFI;
  }
  function imDurchgang(r, c) { const sf = SF(); return sf ? sf.durch(r, c) : null; }

  /* ---------- Zugrichtungen (Daten: richtungen.js, abgenommen von Dan 2026-12-19) ----------
     Die einzige Quelle für „Darf man von (r,c) in Richtung h ziehen?“: die Zugberechnung (Stufe A und
     ?streng) und die Pfeile der Prüfansicht verwenden beide schrittOffen().
     1. Offen zwischen zwei befahrbaren Feldern, ausser RICHTUNGEN_GESPERRT sperrt (keine weisse Linie,
        auch über Ecken); im Verkehrstrennungsgebiet und direkt daneben gilt die Linienregel nicht.
     2. RICHTUNGEN_DAN geht vor: Angabe bei einem Feld entscheidet allein, bei beiden müssen beide erlauben.
     3. Durchfahrt: F grenzt nur an F, R oder H (ins Dunkelblaue nur über Rot).
     4. Sperrzone: X-Feld zu, sonst nur die Pfeilachse (ein- und ausfahren).
     5. Verkehrstrennung: im Gebiet nur diagonal, gerade Schritte nur über den Rand hinaus.
     6. RICHTUNGEN_SPEZIAL: erlaubte Richtungen der Spezialfelder bei Stralsund.
     Wegabhängig (in der Suche): RICHTUNGEN_KEIN_DURCHQUEREN, siehe durchquertVerboten(). */
  const nahVtg = (r, c) => { const sf = SF(); if (!sf) return false;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (sf.vtg(r + dr, c + dc)) return true; return false; };
  // Darf man das Feld (r,c) in Richtung h verlassen?
  function ausfahrt(r, c, h) {
    if (!nahVtg(r, c) && !nahVtg(r + DR[h], c + DC[h]) && ((window.RICHTUNGEN_GESPERRT || {})[r + ',' + c] || []).includes(h)) return false;
    const sp = (window.RICHTUNGEN_SPEZIAL || {})[r + ',' + c]; if (sp && !sp.includes(h)) return false;
    const sf = SF();
    if (sf) {
      const z = sf.zone(r, c); if (z && (z.gesperrt || !z.richtungen.includes(h))) return false;
      if (sf.vtg(r, c) && h % 2 === 0 && sf.vtg(r + DR[h], c + DC[h])) return false;
    }
    return true;
  }
  const durchfahrtOk = (a, b) => (a === 'F') === (b === 'F') || ['F', 'R', 'H'].includes(a === 'F' ? b : a);
  // Tabelle aller offenen Schritte (Bit h pro Feld), einmal berechnet; neu, falls richtungen.js später geladen wird.
  let OFFEN = null, OFFEN_QUELLE;
  function schrittOffen(r, c, h) {
    if (OFFEN_QUELLE !== window.RICHTUNGEN_GESPERRT || !OFFEN) {
      OFFEN_QUELLE = window.RICHTUNGEN_GESPERRT; OFFEN = new Uint8Array(R * C);
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { let m = 0; for (let k = 0; k < 8; k++) if (schrittOffenRoh(i, j, k)) m |= 1 << k; OFFEN[i * C + j] = m; }
    }
    if (r < 0 || r >= R || c < 0 || c >= C) return false;
    return !!(OFFEN[r * C + c] & (1 << h));
  }
  function schrittOffenRoh(r, c, h) {
    const nr = r + DR[h], nc = c + DC[h], D = window.RICHTUNGEN_DAN || {};
    if (!befahrbar(r, c) || !befahrbar(nr, nc)) return false;
    const da = D[r + ',' + c], db = D[nr + ',' + nc];
    if (da || db) return (!da || da.includes(h)) && (!db || db.includes((h + 4) % 8));   // Dans Angabe geht vor
    return durchfahrtOk(feld(r, c), feld(nr, nc)) && ausfahrt(r, c, h) && ausfahrt(nr, nc, (h + 4) % 8);
  }
  // Kam die Yacht mit Kurs hRein in (r,c), darf sie das Feld nicht mit demselben Kurs in einer gesperrten Achse verlassen.
  function durchquertVerboten(r, c, hRein, hRaus) {
    if (hRein !== hRaus || hRein == null) return false;
    const ax = (window.RICHTUNGEN_KEIN_DURCHQUEREN || {})[r + ',' + c];
    return !!ax && ax.some(a => a.includes(hRaus));
  }
  function wartefeld(r, c) { const sf = SF(), x = sf && sf.rot(r, c); return x ? x.d : null; }

  function reichweite(S, i, punkte, spi, opt) {
    opt = opt || {};
    const streng = !!opt.streng && !!SF();
    const sk = S.skipper[i];
    if (!streng) return suche(S, i, sk.pos, punkte, spi, opt.sperre ? { sperre: opt.sperre } : null);
    const sf = SF();
    // Start in einer Durchfahrt: auf ein rotes Feld derselben Durchfahrt setzen, von dort normal
    const dIn = imDurchgang(sk.pos.r, sk.pos.c);
    if (dIn && sf.rotFelder(dIn).length) {
      const ziele = new Set();
      sf.rotFelder(dIn).forEach(j => {
        const r = (j / C) | 0, c = j % C;
        if (!besetzt(S, r, c, i)) ziele.add(j);
        suche(S, i, { r, c }, punkte, spi, opt).forEach(x => ziele.add(x));
      });
      sf.durchFelder(dIn).forEach(x => ziele.delete(x));
      return [...ziele];
    }
    const ziele = suche(S, i, sk.pos, punkte, spi, opt);
    // Auf dem Wartefeld mit einer 1: genau 1 Feld, auch in die Durchfahrt
    const dWarte = wartefeld(sk.pos.r, sk.pos.c);
    // (nicht auf ein Feld der Durchfahrt, auf dem schon eine Yacht liegt; im Hafen haben mehrere Platz)
    if (dWarte && opt.augen === 1) sf.durchFelder(dWarte).forEach(k => { const r = (k / C) | 0, c = k % C; if (!ziele.includes(k) && (hafenAuf(r, c) || !besetzt(S, r, c, i))) ziele.push(k); });
    return ziele;
  }

  function suche(S, i, start, punkte, spi, opt) {
    return zugModell(S, i, punkte, spi, opt).ziele({ r: start.r, c: start.c, h: null, L: 0, d: 0 });
  }

  /* Das Zugmodell: alle Regeln eines Zuges an einem Ort. Ein Lauf ist { r, c, h, L, d }:
     Feld, letzter Kurs (null = noch keiner, der erste Kurs ist gratis), L = Schritte längs im
     Verkehrstrennungsgebiet (bis bonus gezählt), d = verbrauchte Punkte (Felder + Kursänderungen).
     Die Reichweite (gelbe Punkte) und die Kurslinie (FR-04, Schritt für Schritt, auch über mehrere
     Teilfahrten) verwenden dasselbe Modell und dürfen darum nie voneinander abweichen.
       weiter(lauf, h)  nächster Lauf in Richtung h oder null (Wind, Spi, Zugrichtungen, Sonderfelder, Punkte)
       endeOk(lauf, start)  darf der Zug (oder eine Teilfahrt) hier enden?
       ziele(lauf)      alle erlaubten Endfelder ab diesem Lauf
       weg(lauf, k)     günstigster Weg zum Feld k als Liste von Läufen (oder null) */
  /* BUG-01 (Regelklärung 11): Zusammenhängende Hafenfelder eines Hafens sind 1 Feld. Zwischen ihnen zu ziehen kostet
     nichts, ist kein Kurswechsel und gilt unabhängig vom Wind; Aus- und Einlaufen zählt ab bzw. bis zum ganzen Hafen. */
  const gleicherHafen = (r, c, nr, nc) => { if (r < 0 || r >= R || c < 0 || c >= C || nr < 0 || nr >= R || nc < 0 || nc >= C) return false;
    const a = HAFEN_VON_FELD[r * C + c]; return !!a && a === HAFEN_VON_FELD[nr * C + nc] && (FELDER_VON_HAFEN[a] || []).length > 1; };
  function zugModell(S, i, punkte, spi, opt) {
    const streng = !!opt && !!opt.streng && !!SF(), sf = streng ? SF() : null;
    // Dan: Das Durchquerungsverbot gilt über den Zugwechsel. sperre = { r, c, h }: Startfeld des Zugs und die Richtung,
    // mit der die Yacht hereinkam; von dort (ohne laufenden Kurs) darf sie nicht in derselben Achse weiter.
    const sperre = opt && opt.sperre && opt.sperre.h != null ? opt.sperre : null;
    const wf = S.wind, legal = [];
    for (let h = 0; h < 8; h++) {
      if (h === wf) continue;                                   // nicht gegen den Wind
      if (spi && ![(wf + 4) % 8, (wf + 3) % 8, (wf + 5) % 8].includes(h)) continue;
      legal.push(h);
    }
    const istLegal = new Array(8).fill(false); legal.forEach(h => { istLegal[h] = true; });
    const ungerade = streng && opt.augen % 2 === 1;
    const route = streng ? (opt.route || []) : [];
    const faehre = (r, c) => { const h = hafenAuf(r, c); return !!h && sf.faehrhaefen.includes(h.n) && route.includes(h.n); };
    const bonus = streng ? (spi ? 4 : 2) : 0;
    const vtg = (r, c) => streng ? sf.vtg(r, c) : null;
    const zone = (r, c) => streng ? sf.zone(r, c) : null;
    // Darf der Schritt von (r,c) in Richtung h nach (nr,nc) gemacht werden? Zugrichtungen (schrittOffen) in
    // beiden Stufen; in ?streng dazu Durchfahrt nur mit einer 1 vom Wartefeld und Brücke/Fähre.
    function schritt(r, c, h, nr, nc) {
      if (!schrittOffen(r, c, h)) return false;
      if (!streng) return true;
      if (imDurchgang(nr, nc)) return false;                  // Durchfahrt nur mit einer 1 vom Wartefeld
      if (sf.kante(r, c, nr, nc) && !ungerade && !faehre(r, c) && !faehre(nr, nc)) return false;   // Brücke/Fähre
      return true;
    }
    const laengsIm = (r, c, h, nr, nc) => { if (!streng) return false; const v = vtg(nr, nc) && vtg(r, c); return !!v && v.laengs.includes(h); };
    const haelt = (r, c) => streng && !!wartefeld(r, c);
    // Dans Entscheid 19: Die Zusatzpunkte (+2, unter Spi +4) zahlen nur Schritte längs im Gebiet,
    // und wer sie nutzt, fährt dort mindestens 2 Felder längs. Grenze also punkte + extra(L).
    const LN = bonus + 1, extra = L => (L >= 2 ? Math.min(bonus, L) : 0), maxP = punkte + bonus;
    const wechsel = spi ? 2 : 1;
    function weiter(l, h2) {
      if (sperre && l.h == null && l.r === sperre.r && l.c === sperre.c && durchquertVerboten(l.r, l.c, sperre.h, h2)) return null;
      { const nr = l.r + DR[h2], nc = l.c + DC[h2];   // BUG-01: innerhalb desselben Hafens gratis, Kurs bleibt
        if (gleicherHafen(l.r, l.c, nr, nc) && schrittOffen(l.r, l.c, h2)) return { r: nr, c: nc, h: l.h, L: l.L, d: l.d }; }
      if (!istLegal[h2]) return null;
      if (l.d > 0 && haelt(l.r, l.c)) return null;            // Wartefeld: hier ist Schluss
      if (l.h != null && durchquertVerboten(l.r, l.c, l.h, h2)) return null;
      const nr = l.r + DR[h2], nc = l.c + DC[h2];
      if (!schritt(l.r, l.c, h2, nr, nc)) return null;
      const d = l.d + 1 + (l.h != null && h2 !== l.h ? wechsel : 0); if (d > maxP) return null;
      const L = Math.min(bonus, l.L + (laengsIm(l.r, l.c, h2, nr, nc) ? 1 : 0));
      return { r: nr, c: nc, h: h2, L, d };
    }
    const innerhalb = l => l.d <= punkte + extra(l.L);
    function feldOk(r, c, start) {
      if ((besetzt(S, r, c, i) && !hafenAuf(r, c)) || (r === start.r && c === start.c)) return false;   // im Hafen haben mehrere Platz
      if (gleicherHafen(start.r, start.c, r, c)) return false;   // BUG-01: anderes Feld im Starthafen = nicht gezogen
      if (streng && zone(r, c)) return false;   // keine Zugende in der Sperrzone
      return true;
    }
    // BUG-02 (Dan): Zugende im Verkehrstrennungsgebiet nur, wenn der letzte Schritt längs im Gebiet war
    // (gleiche Prüfung wie die Zusatzpunkte nach Entscheid 19); quer hinein oder quer darin: kein Zugende.
    function endeImVtgOk(l) {
      if (!streng || !(feld(l.r, l.c) === 'T' || vtg(l.r, l.c))) return true;
      if (l.h == null) return false;
      // COORDINATOR (Nachtprüfung): Ein Längsschritt von aussen ins Gebiet zählt fürs Zugende als längs. Es reicht,
      // dass das Endfeld im Gebiet liegt und der letzte Schritt der Achse folgt. Die +2 (Entscheid 19) bleiben bei laengsIm.
      const v = vtg(l.r, l.c);
      return !!v && v.laengs.includes(l.h);
    }
    const endeOk = (l, start) => innerhalb(l) && endeImVtgOk(l) && feldOk(l.r, l.c, start || l);
    // Bucket-Dijkstra über (Feld, Kurs, L); vor merkt den Vorgänger für weg()
    function lauf(l0) {
      const N = R * C * 8 * LN, dist = new Int16Array(N).fill(32000), vor = new Int32Array(N).fill(-1), best = new Int32Array(R * C).fill(-1);
      const eimer = Array.from({ length: maxP + 4 }, () => []);
      const idx = l => ((l.r * C + l.c) * 8 + l.h) * LN + l.L;
      const aus = s => { const L = s % LN, h = ((s / LN) | 0) % 8, cell = (s / (LN * 8)) | 0; return { r: (cell / C) | 0, c: cell % C, h, L, d: dist[s] }; };
      const rein = (l, von) => { const t = idx(l); if (l.d < dist[t]) { dist[t] = l.d; vor[t] = von; eimer[l.d].push(t); } };
      // Start: im Mehrfeld-Hafen von jedem seiner Felder aus (BUG-01)
      const starts = l0.h == null && HAFEN_VON_FELD[l0.r * C + l0.c] && (FELDER_VON_HAFEN[HAFEN_VON_FELD[l0.r * C + l0.c]] || []).length > 1
        ? FELDER_VON_HAFEN[HAFEN_VON_FELD[l0.r * C + l0.c]].map(j => ({ r: (j / C) | 0, c: j % C, h: null, L: l0.L, d: l0.d })) : [l0];
      for (const s0 of starts) for (let h = 0; h < 8; h++) { const n = weiter(s0, h); if (n && n.h != null) rein(n, -2); }
      for (let d = 0; d <= maxP; d++) {
        for (const s of eimer[d]) {
          if (dist[s] !== d) continue;
          const l = aus(s), cell = l.r * C + l.c;
          if (innerhalb(l) && endeImVtgOk(l) && (best[cell] < 0 || d < dist[best[cell]])) best[cell] = s;
          for (let h = 0; h < 8; h++) { const n = weiter(l, h); if (n) rein(n, s); }
        }
      }
      return { best, vor, aus };
    }
    // filter (optional): Prüfung des günstigsten Laufs je Feld, z. B. Strom/Fischerruten
    function ziele(l0, filter) {
      const { best, aus } = lauf(l0), out = [];
      for (let k = 0; k < R * C; k++) if (best[k] >= 0 && feldOk((k / C) | 0, k % C, l0) && (!filter || filter(aus(best[k])))) out.push(k);
      return out;
    }
    function weg(l0, k) {
      const { best, vor, aus } = lauf(l0);
      if (best[k] < 0) return null;
      const w = []; for (let s = best[k]; s >= 0; s = vor[s]) w.unshift(aus(s));
      return mitHafen(l0, w);
    }
    // Dan (CR): Tipp auf einen gelben Punkt = der direkteste erlaubte Kurs dorthin. Unter allen Wegen, die nach den
    // Regeln (Punkte, Wind, Zugrichtungen, Sonderfelder, VTG) dort enden dürfen: zuerst die wenigsten Felder, dann die
    // wenigsten Kurswechsel, dann am nächsten an der Luftlinie (kein Zickzack). Schritte im selben Hafen zählen nicht.
    // Breitensuche nach Feldern; Zustand (Feld, Kurs, VTG-Schritte, Kurswechsel), denn bei gleichen Feldern und
    // Wechseln sind auch die verbrauchten Punkte gleich. filter: wie bei ziele() (Strom, Fischerruten).
    function direkt(l0, k, filter) {
      const tr = (k / C) | 0, tc = k % C, lr = tr - l0.r, lc = tc - l0.c, len = Math.hypot(lr, lc) || 1;
      const ab = (r, c) => Math.abs(lr * (c - l0.c) - lc * (r - l0.r)) / len;   // Abstand zur Luftlinie
      const gesehen = new Map(), stufen = [[]];
      const rein = (l, n, w, a, vor) => {
        const key = ((l.r * C + l.c) * 8 + l.h) * 64 * LN + w * LN + l.L, alt = gesehen.get(key);
        if (alt && (alt.n < n || (alt.n === n && alt.a <= a))) return;
        const e = { l, n, w, a, vor }; gesehen.set(key, e); (stufen[n] = stufen[n] || []).push(e);
      };
      const starts = l0.h == null && HAFEN_VON_FELD[l0.r * C + l0.c] && (FELDER_VON_HAFEN[HAFEN_VON_FELD[l0.r * C + l0.c]] || []).length > 1
        ? FELDER_VON_HAFEN[HAFEN_VON_FELD[l0.r * C + l0.c]].map(j => ({ r: (j / C) | 0, c: j % C, h: null, L: l0.L, d: l0.d })) : [l0];
      for (const s0 of starts) for (let h = 0; h < 8; h++) { const n = weiter(s0, h); if (n && n.h != null) rein(n, n.d === s0.d ? 0 : 1, n.d - s0.d > 1 ? 1 : 0, ab(n.r, n.c), null); }
      let bester = null;
      for (let n = 0; n < stufen.length && !bester; n++) {
        const st = stufen[n] || [];
        for (let q = 0; q < st.length; q++) {   // Hafenschritte (0 Felder) hängen sich an dieselbe Stufe an
          const e = st[q], l = e.l;
          if (gesehen.get(((l.r * C + l.c) * 8 + l.h) * 64 * LN + e.w * LN + l.L) !== e) continue;
          if (l.r === tr && l.c === tc && endeOk(l, l0) && (!filter || filter(l)) && (!bester || e.w < bester.w || (e.w === bester.w && e.a < bester.a))) bester = e;
          for (let h = 0; h < 8; h++) { const m = weiter(l, h); if (!m) continue; const fr = m.d === l.d; rein(m, n + (fr ? 0 : 1), e.w + (m.d - l.d > 1 ? 1 : 0), e.a + (fr ? 0 : ab(m.r, m.c)), e); }
        }
      }
      if (!bester) return null;
      const w = []; for (let e = bester; e; e = e.vor) w.unshift(e.l);
      return mitHafen(l0, w);
    }
    function mitHafen(l0, w) {
      // BUG-01: Beginnt der Weg an einem anderen Feld des Starthafens, die (kostenlosen) Schritte im Hafen voranstellen
      const a = w[0], h0 = DR.findIndex((x, j) => x === a.r - l0.r && DC[j] === a.c - l0.c);
      if (h0 < 0 || !(h0 >= 0 && Math.max(Math.abs(a.r - l0.r), Math.abs(a.c - l0.c)) === 1)) {
        const von = w[0], ziel = { r: von.r - DR[von.h], c: von.c - DC[von.h] };   // das Hafenfeld, von dem der erste Schritt ausgeht
        const vorher = new Map([[l0.r * C + l0.c, null]]), q = [[l0.r, l0.c]];
        while (q.length) { const [r, c] = q.shift(); if (r === ziel.r && c === ziel.c) break;
          for (let h = 0; h < 8; h++) { const nr = r + DR[h], nc = c + DC[h], j = nr * C + nc; if (!vorher.has(j) && gleicherHafen(r, c, nr, nc) && schrittOffen(r, c, h)) { vorher.set(j, r * C + c); q.push([nr, nc]); } } }
        const innen = []; for (let j = ziel.r * C + ziel.c; j != null && j !== l0.r * C + l0.c; j = vorher.get(j)) innen.unshift({ r: (j / C) | 0, c: j % C, h: null, L: l0.L, d: l0.d });
        if (vorher.has(ziel.r * C + ziel.c)) return innen.concat(w);
      }
      return w;
    }
    return { punkte, bonus, wechsel, legal, weiter, endeOk, innerhalb, ziele, weg, direkt, extra };
  }

  /* Dan (CR-09): Kartensprünge und Hafensprünge (Sturm, „zurück in den Hafen“ …) fahren sichtbar ab. Weg von → nach
     nach denselben Schrittregeln wie distanzen() (Zugrichtungen, Durchquerungsverbot, Durchfahrten passierbar, Schritte
     im selben Hafen bzw. in derselben Durchfahrt gratis), ohne Wind und ohne Punkte. Gewählt wird lexikografisch:
     wenigste Felder, dann wenigste Kurswechsel, dann am nächsten an der Luftlinie (wie CR-08).
     Liefert [[r, c], …] ohne Startfeld, bis einschliesslich Zielfeld, oder null, wenn es keinen Weg gibt. */
  function landweg(von, nach) {
    if (von.r === nach.r && von.c === nach.c) return [];
    const lr = nach.r - von.r, lc = nach.c - von.c, len = Math.hypot(lr, lc) || 1;
    const ab = (r, c) => Math.abs(lr * (c - von.c) - lc * (r - von.r)) / len;
    const N = R * C * 9, kosten = new Float64Array(N * 3).fill(Infinity), vor = new Int32Array(N).fill(-1), fertig = new Uint8Array(N);
    const kleiner = (a, b) => a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2] - 1e-9;
    const heap = [];   // [k0, k1, k2, s]
    const hoch = x => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!kleiner(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
    const runter = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < heap.length && kleiner(heap[l], heap[m])) m = l; if (r < heap.length && kleiner(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
    const s0 = (von.r * C + von.c) * 9 + (von.e != null && von.e >= 0 && von.e < 8 ? von.e : 8); kosten[s0 * 3] = 0; kosten[s0 * 3 + 1] = 0; kosten[s0 * 3 + 2] = 0; hoch([0, 0, 0, s0]);
    let ziel = -1;
    while (heap.length) {
      const [k0, k1, k2, s] = runter(); if (fertig[s]) continue; fertig[s] = 1;
      const cell = (s / 9) | 0, hr = s % 9, r = (cell / C) | 0, c = cell % C;
      if (r === nach.r && c === nach.c) { ziel = s; break; }
      for (let h = 0; h < 8; h++) {
        if (hr < 8 && durchquertVerboten(r, c, hr, h)) continue;
        if (!schrittOffen(r, c, h)) continue;
        const nr = r + DR[h], nc = c + DC[h], dIn = imDurchgang(r, c), frei = gleicherHafen(r, c, nr, nc) || (!!dIn && dIn === imDurchgang(nr, nc));
        const t = (nr * C + nc) * 9 + (frei ? hr : h); if (fertig[t]) continue;
        const k = [k0 + (frei ? 0 : 1), k1 + (!frei && hr < 8 && h !== hr ? 1 : 0), k2 + ab(nr, nc)];
        if (kleiner(k, [kosten[t * 3], kosten[t * 3 + 1], kosten[t * 3 + 2]])) { kosten[t * 3] = k[0]; kosten[t * 3 + 1] = k[1]; kosten[t * 3 + 2] = k[2]; vor[t] = s; hoch([k[0], k[1], k[2], t]); }
      }
    }
    if (ziel < 0) return null;
    const w = []; for (let s = ziel; s !== s0 && s >= 0; s = vor[s]) { const cell = (s / 9) | 0; w.unshift([(cell / C) | 0, cell % C]); }
    return w;
  }

  /* Felder bis zu jedem Feld, ohne Wind (Regelklärung 5), nach den Zugrichtungen. -1 = unerreichbar.
     Breitensuche über (Feld, Kurs), wegen RICHTUNGEN_KEIN_DURCHQUEREN. */
  function distanzen(von, streng) {
    // BUG-04 (Regelklärung 5): dieselben Schrittregeln wie beim Ziehen, ohne Wind und ohne Kosten für Kurswechsel:
    // Zugrichtungen (schrittOffen, mit Dans Richtungen, Sperrzonen und VTG) und Durchquerungsverbot.
    // Durchfahrten bleiben passierbar (man wartet dort auf die 1), Brücken und Fähren hängen am Wurf: beide offen,
    // sonst wären Häfen dahinter „unerreichbar“. streng ist darum für die Distanz ohne Wirkung (Parameter bleibt).
    // 0-1-Breitensuche über (Feld, Kurs): Schritte innerhalb desselben Mehrfeld-Hafens kosten 0 (BUG-01)
    const N = R * C * 9, d = new Int16Array(R * C).fill(-1), dz = new Int16Array(N).fill(32000);
    const q = new Int32Array(N * 2 + 4); let kopf = N + 2, ende = N + 2;
    const s0 = (von.r * C + von.c) * 9 + (von.e != null && von.e >= 0 && von.e < 8 ? von.e : 8); dz[s0] = 0; q[ende++] = s0;   // von.e: Eintrittsrichtung (Verbot über den Zugwechsel)
    while (kopf < ende) {
      const s = q[kopf++], cell = (s / 9) | 0, hr = s % 9, r = (cell / C) | 0, c = cell % C;
      if (d[cell] < 0 || dz[s] < d[cell]) d[cell] = dz[s];
      for (let h = 0; h < 8; h++) {
        if (hr < 8 && durchquertVerboten(r, c, hr, h)) continue;
        if (!schrittOffen(r, c, h)) continue;
        // Frage 23: Die ganze Durchfahrt samt ihrem Hafen zählt als 1 Feld (vom Wartefeld hinein kostet 1, darin 0)
        const nr = r + DR[h], nc = c + DC[h], n = nr * C + nc, dIn = imDurchgang(r, c), frei = gleicherHafen(r, c, nr, nc) || (!!dIn && dIn === imDurchgang(nr, nc));
        const t = n * 9 + (frei ? hr : h), w = dz[s] + (frei ? 0 : 1);
        if (w >= dz[t]) continue;
        dz[t] = w;
        if (frei) q[--kopf] = t; else q[ende++] = t;
      }
    }
    return d;
  }
  /* Kürzeste Distanz zu irgendeinem Feld des Hafens. */
  function hafenDistanz(d, name) {
    let best = -1;
    for (const j of FELDER_VON_HAFEN[name] || []) if (d[j] >= 0 && (best < 0 || d[j] < best)) best = d[j];
    return best;
  }
  /* Alle gleich nahen Häfen (Regelklärung 5: bei Gleichstand wählt der Spieler). */
  function naechsteHaefen(pos, streng) {
    const d = distanzen(pos, streng), hier = hafenAuf(pos.r, pos.c); let v = -1, haefen = [];
    for (const h of HAFEN) {
      if (hier && hier.n === h.n) continue;
      const x = hafenDistanz(d, h.n); if (x <= 0) continue;
      if (v < 0 || x < v) { v = x; haefen = [h.n]; } else if (x === v) haefen.push(h.n);
    }
    return v < 0 ? null : { v, haefen };
  }
  function naechsterHafen(pos, streng) {
    const d = distanzen(pos, streng), hier = hafenAuf(pos.r, pos.c); let best = null;
    for (const h of HAFEN) {
      if (hier && hier.n === h.n) continue;
      const v = hafenDistanz(d, h.n); if (v > 0 && (!best || v < best.v)) best = { h, v };
    }
    return best;
  }

  /* ---------- Sturm- und Ortsgebiete (Vorschlag in sturmgebiete.js) ---------- */
  const STURM_VON_KARTE = { 'Kieler Bucht': 'kieler-bucht', Fehmarnbelt: 'fehmarnbelt', Kattegat: 'kattegat', 'mittlere Ostsee': 'mittlere-ostsee', Belte: 'belte', Öresund: 'oeresund', alle: 'alle' };
  const sturmgebiet = (r, c) => (window.sturmgebietVon ? window.sturmgebietVon(r, c) : null);
  const ortsgebiet = (r, c, id) => (window.ortsgebietVon ? window.ortsgebietVon(r, c, id) : null);
  /* Liegt das Feld im Gebiet der Sturmkarte? (sturm = Kartenwert 'Kieler Bucht' … 'alle') */
  function imSturm(sturm, r, c) {
    const id = STURM_VON_KARTE[sturm];
    if (id === 'alle') return true;
    // Gebiete dürfen sich überlappen: Es zählt, ob das Feld zum Gebiet dieser Karte gehört.
    const alle = window.sturmgebieteVon ? window.sturmgebieteVon(r, c) : [sturmgebiet(r, c)].filter(Boolean);
    return alle.some(g => g.id === id);
  }

  OS.regeln = {
    B, R, C, RICHTUNG, KURZ, DR, DC, HAFEN,
    feld, befahrbar, hafenNach, hafenAuf, imHafen, besetzt,
    reichweite, zugModell, distanzen, hafenDistanz, naechsterHafen, naechsteHaefen,
    FELDER_VON_HAFEN, HAFEN_VON_FELD, wartefeld, imDurchgang, SF, schrittOffen, durchquertVerboten, landweg,
    STURM_VON_KARTE, sturmgebiet, ortsgebiet, imSturm
  };
})(window.OS = window.OS || {});
