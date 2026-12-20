/* Ostsee-Segeln · Spielzustand und Aktionen (rein, ohne DOM)

   Der Zustand S ist reines JSON: Er lässt sich speichern, verschicken und
   wiederherstellen. Geändert wird er nur über anwenden(S, aktion), das einen
   neuen Zustand zurückgibt. Zufall kommt aus einem Generator, dessen Stand im
   Zustand liegt; derselbe Zustand und dieselbe Aktion ergeben immer dasselbe.

   Aktionen: { typ, von, ... }  mit von = 'plan' oder Skipper-Index (0, 1 …).
   Der Plan darf alles; ein Skipper nur seine eigenen Sachen und am Zug den Zug.

   Ereigniskarten: Die Wirkung steht pro Kartennummer in WIRKUNG, nach der
   Tabelle in SPIELVERSTAENDNIS.md („Ereigniskarten – Umsetzung in Stufe A“).
   Entscheide, die dort offen sind, sind hier mit „Entscheid DEV“ markiert. */
(function (OS) {
  'use strict';
  (window.OS_STAND = window.OS_STAND || {})['kern/spiel.js'] = '20261220035241';   // Stand dieser Datei, setzt werkzeuge/version.sh

  const G = OS.regeln;
  const { C, RICHTUNG, DR, DC } = G;
  const KARTEN = window.EREIGNISKARTEN;
  // Dan, 2026-12-19 (Frage 9): „nächster Hafen“ heisst bei 003, 005, 036 und 043 der nächste Etappenhafen.
  const ETAPPE_TEXT = {
    '003': 'Beim Auslaufen aus dem nächsten Etappenhafen gewürfelte Augenzahl verdoppeln.',
    '005': 'Setzen und im nächsten Etappenhafen 1 x aussetzen.',
    '036': 'Im nächsten Etappenhafen 1x aussetzen.',
    '043': 'Im nächsten Etappenhafen 2 neue Hafenkarten ziehen und auf Wunsch bis zu zwei Destinationen austauschen.'
  };
  (KARTEN || []).forEach(k => { if (ETAPPE_TEXT[k.nr]) k.anweisung = ETAPPE_TEXT[k.nr]; });
  const VERSION = 2;
  /* Alte Spielstände nachführen (beim Laden). CR-10 (Dan): Maasholm ist aufgelöst, dafür gibt es Kappeln. Im Logbuch,
     im Hafenstapel und im Verlauf wird Maasholm zu Kappeln (ebenso Eckenförde zu Eckernförde); ein erreichter Hafen bleibt erreicht. Eine Yacht auf einem
     Feld, das kein Hafen mehr ist, bleibt ohne Sonderbehandlung dort stehen. */
  const UMBENANNT = { Maasholm: 'Kappeln', Eckenförde: 'Eckernförde' };   // Eckenförde: Schreibweise korrigiert (Dan)
  function aufwerten(S) {
    if (!S) return S;
    if (!S.ansicht) S.ansicht = 'a';   // FR-10: alte Stände zeigen Ansicht A
    // Alte Partien: „schon gewürfelt“ aus Kielwasser, erreichten Etappen, Logbuch (Verlauf) und laufendem Zug ableiten.
    // Ist der Verlauf schon gekürzt (40 Einträge), gilt die Planung vor dem Spiel als vorbei.
    (S.skipper || []).forEach((sk, i) => {
      if (sk.hatGewuerfelt !== undefined) return;
      const imVerlauf = (S.verlauf || []).some(v => v.s === i && /würfelt/.test(v.t)), lang = (S.verlauf || []).length >= 40;
      const jetzt = S.aktiv === i && S.zug && (S.zug.augen > 0 || S.zug.phase !== 'start');
      sk.hatGewuerfelt = !!((sk.spur && sk.spur.length) || sk.route.some(x => x.erreicht) || imVerlauf || lang || jetzt);
    });
    let t = JSON.stringify(S);
    for (const alt in UMBENANNT) if (G.hafenNach(UMBENANNT[alt]) && !G.hafenNach(alt)) t = t.split(alt).join(UMBENANNT[alt]);
    return JSON.parse(t);
  }

  const FARBEN = [
    { farbe: '#0000FE', farbname: 'Blau' }, { farbe: '#DA0B03', farbname: 'Rot' }, { farbe: '#018726', farbname: 'Grün' },
    { farbe: '#E4CD01', farbname: 'Gelb' }, { farbe: '#515151', farbname: 'Grau' }
  ];

  const WINDKARTEN = [].concat(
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
  ).map((k, i) => Object.assign({ id: i }, k));
  const windkarte = id => WINDKARTEN[id];
  const ereigniskarte = nr => KARTEN.find(k => k.nr === nr);

  /* ---------- Ereigniskarten: Wirkung pro Kartennummer ----------
     typ: punkte | aussetzen | spendieren | strom | sprungZiel | sprungLetzter |
          sprungNaechster | ausweichen | streichen | nyhavn | merken
     Grundsatz der Anleitung: Bezieht sich eine Karte auf Felder, zählt die 6
     dazu; sonst verfällt die 6 (merken, streichen, nyhavn, sprung). */
  const WIRKUNG = {};
  const setzeW = (nrn, w) => nrn.forEach(nr => { WIRKUNG[nr] = w; });
  setzeW(['006', '011', '013', '018', '025', '026'], { typ: 'punkte', bonus: 3 });
  setzeW(['015', '024', '034', '041'], { typ: 'punkte', bonus: 2 });
  setzeW(['027', '030', '037'], { typ: 'punkte', nur: 1 });
  setzeW(['001', '004', '007', '012', '019', '028'], { typ: 'aussetzen' });
  setzeW(['002', '010', '021'], { typ: 'punkte', nochmal: true });
  WIRKUNG['033'] = { typ: 'spendieren' };
  WIRKUNG['009'] = { typ: 'strom', h: 4 }; WIRKUNG['014'] = { typ: 'strom', h: 6 };
  WIRKUNG['023'] = { typ: 'strom', h: 0 }; WIRKUNG['032'] = { typ: 'strom', h: 2 };
  setzeW(['008', '031'], { typ: 'sprungZiel' });
  WIRKUNG['016'] = { typ: 'sprungLetzter' };
  WIRKUNG['022'] = { typ: 'sprungNaechster' };
  WIRKUNG['017'] = { typ: 'ausweichen' };
  setzeW(['020', '029'], { typ: 'streichen' });
  WIRKUNG['042'] = { typ: 'merken' };   // Nyhavn: bleibt im Fach, bis der Skipper København aufnimmt (Frage 10)
  WIRKUNG['038'] = { typ: 'punkte', bonus: 2, naechster: 2 };
  WIRKUNG['040'] = { typ: 'punkte', bonus: -1, naechster: -1 };
  WIRKUNG['005'] = { typ: 'merken', setzen: true };   // „Setzen und im nächsten Hafen 1× aussetzen“
  setzeW(['003', '036', '039', '043', '044', '035'], { typ: 'merken' });
  const wirkungVon = nr => Object.assign({ typ: 'punkte', bonus: 0 }, WIRKUNG[nr] || { typ: 'merken' });

  /* ---------- Zufall mit Stand im Zustand (mulberry32) ---------- */
  function zufall(S) {
    let t = (S.rng = (S.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function mischen(S, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = zufall(S) * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- Hilfen auf dem Zustand ---------- */
  const aktiv = S => S.skipper[S.aktiv];
  const offeneRoute = sk => sk.route.filter(x => !x.erreicht);
  const naechstesZiel = sk => offeneRoute(sk)[0] || null;
  const halte = (sk, nr) => { if (!sk.gehalten.includes(nr)) sk.gehalten.push(nr); };
  const lasse = (sk, nr) => { sk.gehalten = sk.gehalten.filter(x => x !== nr); };

  function ziehe(S, stapel, ablage) {
    if (!S[stapel].length) { S[stapel] = mischen(S, S[ablage]); S[ablage] = []; }
    const k = S[stapel].shift(); S[ablage].push(k); return k;
  }
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function log(S, t, wer) { S.verlauf.push({ s: wer == null ? S.aktiv : wer, t }); if (S.verlauf.length > 40) S.verlauf.shift(); }
  function melde(S, t) { S.meldung = { nr: ((S.meldung ? S.meldung.nr : S.rng) + 1) >>> 0, text: t }; }   // Startwert aus dem Zufall: neue Partie ≠ alte Nummer
  function spiVerbrauchen(sk) { if (sk.spiMast) { sk.spiMast = false; const j = sk.spi.indexOf('mast'); if (j >= 0) sk.spi[j] = 'verbraucht'; } }

  /* ---------- Neue Partie ----------
     opt: { skipper: [{name, farbe, farbname}, …], variante: 'normal'|'schnell',
            sitz: 'neben'|'gegen', beginnt: Index, seed, demo } */
  function neuePartie(opt) {
    opt = opt || {};
    const demo = !!opt.demo, schnell = opt.variante === 'schnell';
    const anzahl = schnell ? 8 : 10;
    const S = { version: VERSION, rng: (opt.seed >>> 0) || ((Date.now() ^ (Math.random() * 4294967296)) >>> 0) };
    S.id = S.rng;   // Partie-Kennung: die Oberfläche erkennt daran eine neue Partie
    const deck = mischen(S, G.HAFEN.filter(h => h.n !== 'Kiel').map(h => h.n));
    const leute = (opt.skipper && opt.skipper.length >= 2) ? opt.skipper : [
      { name: 'Dan', farbe: '#0000FE', farbname: 'Blau' }, { name: 'Nicole', farbe: '#DA0B03', farbname: 'Rot' }];
    // Startplätze in Kiel: zuerst r36 c15 und r37 c15 (wie bisher, mit Ausfahrt nach Norden), dann die übrigen Hafenfelder
    const kielAlle = G.FELDER_VON_HAFEN.Kiel || [], kielZuerst = [36 * C + 15, 37 * C + 15].filter(j => kielAlle.includes(j));
    const kielFelder = kielZuerst.concat(kielAlle.filter(j => !kielZuerst.includes(j)));
    const kiel = G.hafenNach('Kiel');
    const kielFeld = i => { const j = kielFelder[i % Math.max(1, kielFelder.length)]; return j != null ? { r: (j / C) | 0, c: j % C } : { r: kiel.r, c: kiel.c }; };
    const demoRouten = [['Heiligenhafen', 'Burg', 'Bagenkop', 'Rødby', 'Klintholm', 'København', 'Ystad', 'Sassnitz', 'Marstal', 'Svendborg'],
      ['Søby', 'Fåborg', 'Assens', 'Nyborg', 'Korsør', 'Omø', 'Kalundborg', 'Ballen', 'Århus', 'Gedser']];
    let rest = deck.slice();
    const skipper = leute.map((p, i) => {
      let route;
      if (demo && i < 2) { route = demoRouten[i]; rest = rest.filter(n => !route.includes(n)); } else { route = rest.slice(0, anzahl); rest = rest.slice(anzahl); }
      return {
        name: p.name, farbe: p.farbe, farbname: p.farbname,
        pos: demo ? [{ r: 33, c: 32 }, { r: 24, c: 30 }][i] : kielFeld(i), kurs: 2,
        route: route.map(n => ({ n, erreicht: false })),
        spi: demo ? (i === 0 ? ['verbraucht', 'sack', 'sack'] : ['sack', 'sack', 'leer']) : schnell ? ['sack', 'sack', 'sack'] : ['sack', 'sack', 'leer'],
        spiMast: false, gehalten: demo && i === 1 ? ['044'] : [], aussetzen: 0,
        letzterHafen: demo ? ['Bagenkop', 'Nyborg'][i] : 'Kiel', besucht: ['Kiel'], spur: [], burg: false, sauna: false,
        bonusNaechster: null, angebot: null, karten: 0, spiGesetzt: 0,
        hatGewuerfelt: false   // Dan: Vor dem Spiel plant jeder seinen Törn, bis er selbst zum ersten Mal würfelt
      };
    });
    Object.assign(S, {
      variante: schnell ? 'schnell' : 'normal', anzahlHaefen: anzahl, streng: !!opt.streng, locker: !opt.streng && !!opt.locker,
      runde: demo ? 6 : 1, aktiv: Math.min(skipper.length - 1, Math.max(0, opt.beginnt | 0)), sitz: opt.sitz === 'gegen' ? 'gegen' : 'neben', zoom: false,
      ansicht: opt.ansicht === 'c' ? 'c' : 'a',   // FR-10: Darstellung A (Kurs halten) oder C (Fernglas), reine Anzeige
      wind: 6, // Wind aus West
      windStapel: mischen(S, WINDKARTEN.map(k => k.id)), windAblage: [],
      karteStapel: mischen(S, KARTEN.map(k => k.nr)), karteAblage: [],
      hafenStapel: rest,
      skipper, zugNr: 0, zug: null, verlauf: [], karteOffen: null, meldung: null, sturm: null
    });
    if (demo) {
      [0, 1, 2].forEach(i => { S.skipper[0].route[i].erreicht = true; });
      [0, 1, 2, 3].forEach(i => { S.skipper[1].route[i].erreicht = true; });
      S.verlauf.push({ s: 1, t: 'Nicole ist in <b>Nyborg</b> ausgelaufen und zieht 4 Felder.' });
    } else {
      log(S, `Neue Partie. ${esc(aktiv(S).name)} beginnt, Wind aus West.`);
    }
    starteZug(S);
    return S;
  }

  function starteZug(S) {
    const sk = aktiv(S);
    // Regelklärung 10: Zu Beginn des eigenen Zuges prüfen, ob noch ein Kurs unter Spi geht
    // (Wind genau oder 45° von hinten, erstes Feld befahrbar). Sonst bergen, das Plättchen verfällt.
    if (sk.spiMast && S.wind != null) {
      const geht = [4, 3, 5].some(o => { const h = (S.wind + o) % 8; return G.schrittOffen(sk.pos.r, sk.pos.c, h); });
      if (!geht) { spiVerbrauchen(sk); log(S, `${esc(sk.name)}: Kein Kurs unter Spi mehr möglich. Der Spi wird geborgen, das Plättchen verfällt.`); melde(S, `${sk.name}: Spi geborgen, kein Kurs mit Wind von hinten.`); }
    }
    S.zugNr = (S.zugNr || 0) + 1;
    S.sturm = null;
    S.zug = { phase: sk.aussetzen > 0 ? 'aussetzen' : 'start', augen: 0, wurfNr: S.zug ? S.zug.wurfNr : 0, bonus: 0, nur: 0, basis: 0, punkte: 0,
      karte: null, wirkung: null, spi: false, nochmal: false, start: { ...sk.pos }, startKurs: sk.kurs, startEintritt: sk.eintritt == null ? null : sk.eintritt, sauna: false, bonusAlt: 0,
      erreichtJetzt: null, gezogen: false, sprung: false, ziele: null, zieleVorher: null, windkarte: null, nachher: null, driftVon: null };
    S.zoom = false;
  }

  /* ---------- Texte zur Ereigniskarte ---------- */
  function punkteText(S, basis) {
    const sk = aktiv(S), f = basis === 6 ? '6' : `6 ${basis > 6 ? '+ ' + (basis - 6) : '− ' + (6 - basis)}`;
    return sk.spiMast ? `(${f}) × 2 = ${basis * 2} Felder unter Spi` : `${f === '6' ? '' : f + ' = '}${basis} Felder`;
  }
  function wirkungText(S, w) {
    const sk = aktiv(S), nr = S.zug && S.zug.karte;
    switch (w.typ) {
      case 'aussetzen': return 'Du setzt diesen Zug aus.';
      case 'spendieren': return 'Runde spendiert: Du ziehst 6 Felder. Sonst setzt du aus.';
      case 'strom': return `Du ziehst ${punkteText(S, 6)}. Danach treibt die Yacht 2 Felder nach ${RICHTUNG[w.h]}. Ziehe so, dass die Versetzung auf Wasser endet.`;
      case 'sprungZiel': { const z = naechstesZiel(sk); return z ? `Die Yacht springt nach ${z.n}. Die Etappe gilt als erreicht.` : 'Kein geplanter Hafen offen.'; }
      case 'sprungNaechster': { const n = G.naechsteHaefen(von(sk), !!S.streng); return !n ? '' : n.haefen.length > 1 ? `Gleich nah (${n.v === 1 ? '1 Feld' : n.v + ' Felder'}): ${n.haefen.join(', ')}. Wähle den Hafen.` : `Nächstgelegener Hafen: ${n.haefen[0]} (${n.v} Felder). Die Yacht springt dorthin.`; }
      case 'sprungLetzter': return `Die Yacht springt zurück nach ${sk.letzterHafen}.`;
      case 'ausweichen': return `Du ziehst ${punkteText(S, 6)}. Danach weichst du 3 Felder um 90° nach Backbord oder Steuerbord aus (ohne Wind). Ziehe so, dass das Ausweichen auf Wasser endet.`;
      case 'streichen': { const z = naechstesZiel(sk); return z ? `${z.n} wird aus der Route gestrichen. Die 6 verfällt.` : 'Keine Etappe offen. Die 6 verfällt.'; }
      case 'merken': {
        const wann = { '003': 'Beim Auslaufen aus dem nächsten Etappenhafen zählt der Wurf doppelt.', '005': 'Im nächsten Etappenhafen setzt du 1× aus.',
          '036': 'Im nächsten Etappenhafen setzt du 1× aus.', '039': 'Sobald du in Burg warst, ziehst du jeden Zug 1 Feld mehr.',
          '043': 'Im nächsten Etappenhafen ziehst du 2 neue Hafenkarten und kannst bis zu 2 Etappen tauschen.',
          '044': 'Beim nächsten Sturm, der dich trifft, musst du nicht in den Hafen.',
          '035': 'Sobald du im Grossen Belt bist, kannst du zu Zugbeginn 3 Felder nach Nord oder Süd vorrücken.',
          '042': sk.route.some(x => x.n === 'København') ? 'København ist schon Etappe: Die Karte verfällt.' : 'Wann du willst, nimmst du København als Etappe auf und streichst dafür einen offenen Hafen.' }[nr] || '';
        if (nr === '042' && sk.route.some(x => x.n === 'København')) return `${wann} Die 6 verfällt.`;
        return `Die Karte kommt in dein Kartenfach. ${wann} ${w.setzen ? `Jetzt ziehst du ${punkteText(S, 6)}.` : 'Die 6 verfällt.'}`.trim();
      }
    }
    if (w.nur) return 'Du ziehst nur 1 Feld.';
    let t = `Du ziehst ${punkteText(S, 6 + (w.bonus || 0))}.`;
    if (w.naechster) t += ` Auch im nächsten Zug ${w.naechster > 0 ? '+' : '−'}${Math.abs(w.naechster)}.`;
    if (w.nochmal) t += ' Danach würfelst du noch einmal.';
    return t;
  }

  /* ---------- Zugablauf ---------- */
  // Wartefeld-Schalter (Dan, 2026-12-19): zurück ins offene Wasser mit der 1: ja; liegen bleiben ohne zu würfeln: nein
  const WARTE = { zurueck: true, liegenOhneWurf: false };
  function rechne(S) {
    const sk = aktiv(S), z = S.zug;
    let basis;
    if (z.nur) basis = z.nur;
    else {
      basis = z.augen * (z.sauna ? 2 : 1) + (z.bonus || 0);
      if (sk.bonusNaechster && sk.bonusNaechster.ab < S.zugNr) { z.bonusAlt = sk.bonusNaechster.wert; basis += z.bonusAlt; }
      if (sk.gehalten.includes('039') && sk.burg) basis += 1;   // Shelter
    }
    basis = Math.max(0, basis);
    z.punkte = (z.spi && !z.nur) ? basis * 2 : basis;
    z.basis = basis;
    z.ziele = G.reichweite(S, S.aktiv, z.punkte, z.spi, modellOpt(S));
    // FR-04: Kurslinie in Teilfahrten. Der Lauf trägt Feld, letzten Kurs, VTG-Schritte und verbrauchte Punkte
    // über die Teilfahrten. Sonderstart (in einer Durchfahrt, Wartefeld mit der 1) bleibt bei den gelben Punkten.
    z.lauf = { r: sk.pos.r, c: sk.pos.c, h: null, L: 0, d: 0 }; z.fahrten = []; z.spurBasis = (sk.spur || []).length;
    const dIn = S.streng && G.imDurchgang(sk.pos.r, sk.pos.c), dW = S.streng && G.wartefeld(sk.pos.r, sk.pos.c);
    z.linie = !(dIn && G.SF().rotFelder(dIn).length) && !(dW && (z.augen === 1 || z.warten) && !z.nur);
    // Wartefeld nach „Nochmal würfeln“: die 1 führt nur in die Durchfahrt, kein Wegsegeln mehr (Frage 25)
    if (z.warten && S.streng && !WARTE.zurueck) { const d = G.wartefeld(z.start.r, z.start.c); if (d) { const f = new Set(G.SF().durchFelder(d)); z.ziele = z.ziele.filter(k => f.has(k)); } }
    // Strom und Fischerruten (Dans Entscheide 5, 6, 16): nur Ziele, nach denen die Versetzung bzw. das Ausweichen auf Wasser endet
    if (z.nachher) z.ziele = z.ziele.filter(k => nachherSeiten(S, (k / C) | 0, k % C).length > 0);
  }

  // Durchquerungsverbot über den Zugwechsel (Dan): Startfeld und Eintrittsrichtung des Zugs
  const sperreVon = S => { const z = S.zug; return z && z.start && z.startEintritt != null ? { r: z.start.r, c: z.start.c, h: z.startEintritt } : null; };
  const modellOpt = S => { const sk = aktiv(S), z = S.zug; return { streng: !!S.streng, augen: z.nur ? 0 : z.augen, route: sk.route.map(x => x.n), sperre: sperreVon(S) }; };
  function modell(S) { const z = S.zug; return G.zugModell(S, S.aktiv, z.punkte, z.spi, S.streng ? modellOpt(S) : { sperre: sperreVon(S) }); }
  // Position mit Eintrittsrichtung für distanzen/naechsteHaefen/landweg (alte Spielstände: ohne)
  const von = sk => ({ r: sk.pos.r, c: sk.pos.c, e: sk.eintritt == null ? null : sk.eintritt });
  // Darf eine Teilfahrt (oder der Zug) auf dem Lauf l enden? Zugmodell, dazu Strom/Fischerruten (Versetzung auf Wasser).
  function fahrtEndeOk(S, M, l) {
    const z = S.zug;
    if (!M.endeOk(l, z.start)) return false;
    if (z.nachher && !nachherSeiten(S, l.r, l.c, z.nachher.typ === 'strom' ? null : l.h).length) return false;
    return true;
  }
  // Restliche erreichbare Felder ab dem aktuellen Lauf (nach einer Teilfahrt)
  function restZiele(S) {
    const z = S.zug, M = modell(S);
    z.ziele = M.ziele(z.lauf, l => fahrtEndeOk(S, M, l));
  }
  /* FR-04: Teilfahrt entlang einer Kurslinie. weg = Felder [[r,c], …] ab der aktuellen Position, je ein Schritt.
     Jeder Schritt läuft durch das Zugmodell (dieselben Regeln wie die gelben Punkte), das Ende muss ein
     erlaubtes Zugende sein. Der erste Kurs ist gratis; weiter im selben Kurs kostet nichts extra. */
  function fahren(S, weg) {
    const sk = aktiv(S), z = S.zug;
    if ((z.phase !== 'ziehen' && z.phase !== 'gesetzt') || !z.linie || !z.lauf || !z.ziele || !Array.isArray(weg) || !weg.length) return false;
    const M = modell(S);
    let l = z.lauf;
    for (const f of weg) {
      if (!Array.isArray(f)) return false;
      const dr = f[0] - l.r, dc = f[1] - l.c, h = DR.findIndex((x, k) => x === dr && DC[k] === dc);
      const n = h >= 0 ? M.weiter(l, h) : null;
      if (!n) { melde(S, 'Dieser Kurs ist nach den Regeln nicht möglich.'); return false; }
      l = n;
    }
    if (!fahrtEndeOk(S, M, l)) { melde(S, 'Dort kann die Fahrt nicht enden.'); return false; }
    z.fahrten.push({ pos: { ...sk.pos }, kurs: sk.kurs, eintritt: sk.eintritt, lauf: z.lauf, ziele: z.ziele, erreichtJetzt: z.erreichtJetzt, spiGeborgen: !!z.spiGeborgen, phase: z.phase, spurN: (sk.spur || []).length });
    spurDazu(sk, 'fahrt', [[sk.pos.r, sk.pos.c]].concat(weg));
    sk.pos = { r: l.r, c: l.c }; if (l.h != null) { sk.kurs = l.h; sk.eintritt = l.h; } z.lauf = l; z.gezogen = true; z.phase = 'gesetzt';   // Bug zeigt in die letzte Fahrtrichtung
    // Nächste Etappe: hier endet die Fahrt, die restlichen Punkte verfallen (Entscheid 5). Eine Etappe ausser der Reihe zählt erst,
    // wenn der Zug dort endet (Dan: „wenn der Zug endet“), siehe ankunft()
    const hf = G.hafenAuf(l.r, l.c), nz = naechstesZiel(sk), j = hf && nz && nz.n === hf.n ? sk.route.indexOf(nz) : -1;
    if (j >= 0) {
      sk.route[j].erreicht = true; z.erreichtJetzt = j;
      if (sk.spiMast) { spiVerbrauchen(sk); z.spiGeborgen = true; }
      melde(S, `Etappenhafen ${hf.n} erreicht. Restliche Punkte verfallen.`);
      S.zoom = false; z.zieleVorher = z.ziele; z.ziele = null;
    } else restZiele(S);
    return true;
  }
  // Punkte, die übrig sind: nach dem geplanten Kurs (FR-04, Dan) bzw. nach Teilfahrten (für Linie, HUD und iPhone)
  function restPunkte(S) { const z = S.zug; if (!z.lauf || !z.ziele) return 0; return Math.max(0, z.punkte - (z.plan ? z.plan.d : z.lauf.d)); }
  /* FR-04, Dan: „Fahren = Zug beenden“. Der gezeichnete Kurs liegt als Plan im Spielstand (Aktion kurs), damit iPhone
     und Neuladen ihn kennen. segeln fährt den Plan bis zum letzten Feld, an dem die Fahrt enden darf, und beendet
     den Zug. Ohne Plan bleibt die Yacht liegen (gar nicht ziehen ist ein gültiger Zug). */
  function kursPlanen(S, weg, wp) {
    const z = S.zug;
    if ((z.phase !== 'ziehen' && z.phase !== 'gesetzt') || !z.linie || !z.lauf || !z.ziele) return;
    if (!Array.isArray(weg) || !weg.length) { z.plan = null; return; }
    const M = modell(S); let l = z.lauf; const gut = [];
    for (const f of weg) {
      if (!Array.isArray(f)) break;
      const h = DR.findIndex((x, k) => x === f[0] - l.r && DC[k] === f[1] - l.c), n = h >= 0 ? M.weiter(l, h) : null;
      if (!n) break;
      l = n; gut.push([n.r, n.c]);
      const hf = G.hafenAuf(n.r, n.c), nz = naechstesZiel(aktiv(S)); if (hf && nz && nz.n === hf.n) break;   // nächste Etappe: hier endet die Linie
    }
    z.plan = gut.length ? { weg: gut, wp: (Array.isArray(wp) ? wp : []).filter(k => Number.isInteger(k) && k >= 0 && k < gut.length), d: l.d } : null;
  }
  function segeln(S) {
    const z = S.zug;
    if (z.phase !== 'ziehen' && z.phase !== 'gesetzt') return;
    if (z.plan && z.plan.weg.length && z.linie) {
      const M = modell(S); let l = z.lauf, bis = -1; const laeufe = [];
      for (const f of z.plan.weg) { const h = DR.findIndex((x, k) => x === f[0] - l.r && DC[k] === f[1] - l.c); l = h >= 0 ? M.weiter(l, h) : null; if (!l) break; laeufe.push(l); if (fahrtEndeOk(S, M, l)) bis = laeufe.length - 1; }
      if (bis >= 0) fahren(S, z.plan.weg.slice(0, bis + 1));
      else melde(S, 'Dort kann die Fahrt nicht enden. Die Yacht bleibt liegen.');
    }
    z.plan = null;
    zugFertig(S);
  }

  function wuerfeln(S, vorgabe) {
    const sk = aktiv(S), z = S.zug;
    if (z.phase !== 'start') return;
    z.gewuerfelt = true; sk.hatGewuerfelt = true;   // Dan: Törnplanung nur vor dem ersten Wurf des eigenen Zuges
    z.augen = vorgabe >= 1 && vorgabe <= 6 ? vorgabe : 1 + (zufall(S) * 6 | 0);
    z.wurfNr++;
    z.spi = sk.spiMast;
    // Fass-Sauna: Auslaufen aus dem Hafen nach der Karte zählt doppelt
    if (sk.sauna && G.hafenAuf(sk.pos.r, sk.pos.c)) { z.sauna = true; sk.sauna = false; lasse(sk, '003'); }
    log(S, `${esc(sk.name)} würfelt eine <b>${z.augen}</b>${z.spi ? ' unter Spi' : ''}${z.sauna ? ' (Fass-Sauna: doppelt)' : ''}.`);
    // Stufe B, Wartefeld vor einer Durchfahrt (Dan, neue Regel 2026-12-19, ersetzt Frage 25):
    // Vom Wartefeld kommt man nur mit einer 1 weg, bis zu 3 Würfe pro Zug. 5 und 6 zählen nicht (keine Karte).
    // Mit der 1 genau 1 Feld: in die Durchfahrt oder (WARTE.zurueck) zurück ins offene Wasser.
    // Ohne 1 nach dem 3. Wurf bleibt die Yacht stehen; der Zug ist zu Ende.
    const dWarte = S.streng && G.wartefeld(z.start.r, z.start.c);
    if (dWarte && G.SF().durchFelder(dWarte).length) {
      z.warten = (z.warten || 0) + 1;
      if (z.augen === 1) { log(S, `${esc(sk.name)} würfelt die 1 und darf vom Wartefeld ${esc(dWarte.name)} weg.`); rechne(S); z.phase = 'ziehen'; S.zoom = true; return; }
      if (z.warten >= 3) {
        log(S, `${esc(sk.name)} bleibt auf dem Wartefeld ${esc(dWarte.name)} (keine 1 in 3 Würfen).`);
        z.phase = 'nichts'; z.notiz = 'Keine 1 in 3 Würfen: Die Yacht bleibt auf dem Wartefeld.'; S.zoom = false; return;
      }
      log(S, `${esc(sk.name)} wartet auf dem Wartefeld ${esc(dWarte.name)} (Wurf ${z.warten} von 3, keine 1).`);
      z.phase = 'warten'; S.zoom = false; return;
    }
    nachDemWurf(S);
  }
  /* Wurf normal auswerten: 6 → Ereigniskarte, sonst ziehen. */
  function nachDemWurf(S) {
    const z = S.zug;
    // FR-05: Bei einer 6 ist eine Ereigniskarte fällig. Gezogen wird sie erst, wenn der Skipper sie auf dem iPad
    // vom Stapel nimmt (Aktion karte_ziehen). Bis dahin bleiben Stapel und Zufall unberührt.
    if (z.augen === 6) { z.phase = 'kartenstapel'; S.zoom = false; return; }
    rechne(S); z.phase = 'ziehen'; S.zoom = true;
  }
  function ereigniskarteZiehen(S) {
    const sk = aktiv(S), z = S.zug;
    {
      z.karte = ziehe(S, 'karteStapel', 'karteAblage');
      sk.karten++;
      const k = ereigniskarte(z.karte);
      z.wirkung = wirkungVon(z.karte);
      z.phase = 'karte';
      S.karteOffen = { art: 'ereignis', nr: z.karte };
      log(S, `Ereigniskarte <b>${esc(k.titel)}</b>: ${esc(k.anweisung)}`);
    }
  }
  // FR-05: Windkarte vom Stapel (fällig nach „Zug beenden“ mit einer 5)
  function windkarteZiehen(S) {
    const z = S.zug;
    const k = windkarte(ziehe(S, 'windStapel', 'windAblage'));
    z.windkarte = k.id; z.phase = 'windkarte'; S.zoom = false;
    if (k.dreh) S.wind = (S.wind + k.dreh + 8) % 8; else S.wind = k.setze;
    S.karteOffen = { art: 'wind', id: k.id };
    log(S, `Windkarte: <b>${k.titel}</b>. Wind jetzt aus ${RICHTUNG[S.wind]}.`);
    if (k.sturm) stuerme(S, k);
  }
  function karteVomStapel(S) {
    const z = S.zug;
    if (z.phase === 'kartenstapel') ereigniskarteZiehen(S);
    else if (z.phase === 'windstapel') windkarteZiehen(S);
  }

  function besetztFuerYacht(S, r, c) {
    if (G.hafenAuf(r, c)) return false;   // im Hafen haben mehrere Yachten Platz
    return G.besetzt(S, r, c, S.aktiv);
  }

  /* Sonderstart (Dan: „den direktesten Kurs fahren“): Weg [[r, c], …] ohne Startfeld, oder null.
     Wartefeld mit der 1: genau 1 Feld. In einer Durchfahrt: durch die Durchfahrt (gratis) auf ein rotes Feld,
     von dort der direkteste Kurs nach dem Zugmodell; gewählt wird das rote Feld mit dem kürzesten Weg. */
  function sonderWeg(S, r, c) {
    const sk = aktiv(S), z = S.zug, p = z.start || sk.pos;
    if (Math.max(Math.abs(r - p.r), Math.abs(c - p.c)) === 1 && G.wartefeld(p.r, p.c)) return [[r, c]];
    const dIn = S.streng && G.imDurchgang(p.r, p.c); if (!dIn) return null;
    const rot = G.SF().rotFelder(dIn), innen = new Set(G.SF().durchFelder(dIn)), M = modell(S);
    // Breitensuche in der Durchfahrt bis zu den roten Feldern
    const vor = new Map([[p.r * C + p.c, -1]]), q = [p.r * C + p.c];
    while (q.length) { const j = q.shift(); if (!innen.has(j) && j !== p.r * C + p.c) continue;
      for (let h = 0; h < 8; h++) { const nr = ((j / C) | 0) + DR[h], nc = (j % C) + DC[h], n = nr * C + nc;
        if (!vor.has(n) && (innen.has(n) || rot.includes(n)) && G.schrittOffen((j / C) | 0, j % C, h)) { vor.set(n, j); q.push(n); } } }   // Dans Richtungen auch in der Durchfahrt
    const pfad = j => { const w = []; for (let x = j; x !== p.r * C + p.c && x >= 0; x = vor.get(x)) w.unshift([(x / C) | 0, x % C]); return w; };
    let bester = null;
    for (const j of rot) {
      if (!vor.has(j)) continue;
      const rein = pfad(j), rr = (j / C) | 0, rc = j % C;
      const raus = j === r * C + c ? [] : M.direkt({ r: rr, c: rc, h: null, L: 0, d: 0 }, r * C + c, l => fahrtEndeOk(S, M, l));
      if (!raus) continue;
      const w = rein.concat(raus.map(l => [l.r, l.c]));
      if (!bester || raus.length < bester.n || (raus.length === bester.n && w.length < bester.w.length)) bester = { n: raus.length, w };
    }
    return bester ? bester.w : null;
  }
  function setze(S, r, c, sprung) {
    const sk = aktiv(S), z = S.zug;
    if (!G.befahrbar(r, c)) { melde(S, 'Dort ist Land oder eine Untiefe.'); return false; }
    if (besetztFuerYacht(S, r, c)) { melde(S, 'Auf diesem Feld liegt schon eine Yacht.'); return false; }
    if (!sprung && z.nachher && z.ziele && !z.ziele.includes(r * C + c)) { melde(S, 'Dort endet die Versetzung nicht auf Wasser. Wähle einen gelben Punkt.'); return false; }
    if (!sprung && z.ziele && !z.ziele.includes(r * C + c)) melde(S, 'Ausserhalb der berechneten Reichweite gesetzt.');
    const sw = !sprung && !z.linie && z.ziele && z.ziele.includes(r * C + c) ? sonderWeg(S, r, c) : null;   // Dan: auch beim Sonderstart den Weg fahren
    const vorletzt = sw && sw.length > 1 ? sw[sw.length - 2] : [sk.pos.r, sk.pos.c];
    const dr = Math.sign(r - vorletzt[0]), dc = Math.sign(c - vorletzt[1]);
    if (!sprung) for (let h = 0; h < 8; h++) if (DR[h] === dr && DC[h] === dc) sk.kurs = h;   // Sprung (Karte): Ausrichtung bleibt
    if (!sprung) sk.eintritt = sw ? sk.kurs : null;   // gerade gesetzt (ohne Weg): keine Eintrittsrichtung
    if (z.erreichtJetzt != null) { sk.route[z.erreichtJetzt].erreicht = false; z.erreichtJetzt = null; }
    if (sprung) sprungSpur(sk, 'sprung', r, c);   // CR-09: auf dem kürzesten erlaubten Weg
    else if (sw) { spurKuerzen(sk, z.spurBasis); spurDazu(sk, 'fahrt', [[z.start.r, z.start.c]].concat(sw)); }
    else { spurKuerzen(sk, z.spurBasis); spurDazu(sk, 'gesetzt', [[z.start.r, z.start.c], [r, c]]); }   // ohne erlaubten Weg: gerade (gestrichelt)
    sk.pos = { r, c }; z.gezogen = true;
    const h = G.hafenAuf(r, c), nz = naechstesZiel(sk);
    if (h && nz && nz.n === h.n) {   // nur die nächste Etappe sofort; ausser der Reihe zählt beim Zugende (ankunft)
      const j = sk.route.indexOf(nz);
      if (j >= 0) {
        sk.route[j].erreicht = true; z.erreichtJetzt = j;
        if (sk.spiMast) { spiVerbrauchen(sk); z.spiGeborgen = true; }
        melde(S, `Etappenhafen ${h.n} erreicht. Restliche Punkte verfallen.`);
        S.zoom = false; z.zieleVorher = z.ziele; z.ziele = null;
      }
    }
    return true;
  }

  /* Yacht schrittweise versetzen (Strom, Ausweichen, Grosser Belt). Liefert die Zahl der Schritte. */
  /* FR-04 (Dan): Kielwasser. Jede Bewegung einer Yacht bleibt als Abschnitt in sk.spur liegen, für die ganze Partie:
     { a: Art (fahrt|gesetzt|sprung|versetzt|sturm), p: [[r, c], …] vom Start- bis zum Zielfeld }. „Zurück“ kürzt sie wieder. */
  /* CR-09 (Dan): Sprung/Sturm fahren sichtbar ab, auf dem kürzesten erlaubten Weg (G.landweg). Spur bleibt gestrichelt
     (Art sprung/sturm), folgt aber Feld für Feld dem Weg; ohne Weg die Gerade. Der Bug zeigt danach in die letzte Richtung. */
  function sprungSpur(sk, art, r, c) {
    const w = G.landweg(von(sk), { r, c });
    if (w && w.length) {
      spurDazu(sk, art, [[sk.pos.r, sk.pos.c]].concat(w));
      const v = w.length > 1 ? w[w.length - 2] : [sk.pos.r, sk.pos.c], dr = Math.sign(r - v[0]), dc = Math.sign(c - v[1]);
      for (let h = 0; h < 8; h++) if (DR[h] === dr && DC[h] === dc) { sk.kurs = h; sk.eintritt = h; }
    } else { spurDazu(sk, art, [[sk.pos.r, sk.pos.c], [r, c]]); sk.eintritt = null; }   // gerader Sprung: keine Sperre
  }
  /* Versetzung (Strom, Ausweichen): fester Weg in Kartenrichtung, Feld für Feld (für das Abdriften), ohne Kurs. */
  function driftSpur(sk, h, r, c) {
    const p = [[sk.pos.r, sk.pos.c]]; let { r: x, c: y } = sk.pos;
    for (let k = 0; k < 60 && (x !== r || y !== c); k++) { x += DR[h]; y += DC[h]; p.push([x, y]); }
    spurDazu(sk, 'versetzt', x === r && y === c ? p : [[sk.pos.r, sk.pos.c], [r, c]]);
    sk.eintritt = x === r && y === c && p.length > 1 ? h : null;
  }
  function spurDazu(sk, art, felder) {
    if (!sk.spur) sk.spur = [];
    const p = felder.filter((f, k) => k === 0 || f[0] !== felder[k - 1][0] || f[1] !== felder[k - 1][1]);
    if (p.length > 1) sk.spur.push({ a: art, p });
  }
  const spurKuerzen = (sk, n) => { if (sk.spur && n != null && sk.spur.length > n) sk.spur.length = n; };
  function treibe(S, sk, h, schritte) {
    let { r, c } = sk.pos, n = 0;
    const weg = [[r, c]];
    for (let i = 0; i < schritte; i++) {
      const nr = r + DR[h], nc = c + DC[h];
      if (!G.befahrbar(nr, nc)) break;
      r = nr; c = nc; n++; weg.push([r, c]);
    }
    sk.pos = { r, c }; spurDazu(sk, 'versetzt', weg); if (n) sk.eintritt = h;
    return n;
  }

  /* Versetzen ohne Wind und ohne Kursänderung: zählt nur das Zielfeld. */
  function versetze(S, i, h, n) {
    const sk = S.skipper[i], r = sk.pos.r + DR[h] * n, c = sk.pos.c + DC[h] * n;
    if (!G.befahrbar(r, c) || (!G.hafenAuf(r, c) && G.besetzt(S, r, c, i))) return false;
    driftSpur(sk, h, r, c);
    sk.pos = { r, c }; return true;
  }
  /* Kurs nach einem Zug vom Zugstart nach (r, c), wie setze() ihn bestimmt. */
  function kursNach(S, r, c) {
    const z = S.zug, dr = Math.sign(r - z.start.r), dc = Math.sign(c - z.start.c);
    for (let h = 0; h < 8; h++) if (DR[h] === dr && DC[h] === dc) return h;
    return aktiv(S).kurs;
  }
  /* Versetzung nach dem Ziehen auf (r, c): Liste der möglichen Varianten, deren Zielfeld befahrbar ist.
     Strom: ['strom'] oder []; Ausweichen: 'backbord' und/oder 'steuerbord'. Sprünge, keine Richtungspfeile. */
  function nachherSeiten(S, r, c, kurs) {
    const n = S.zug.nachher;
    if (!n) return [];
    if (n.typ === 'strom') return G.befahrbar(r + DR[n.h] * 2, c + DC[n.h] * 2) ? ['strom'] : [];
    const k = kurs != null ? kurs : kursNach(S, r, c);
    return [['backbord', -2], ['steuerbord', 2]].filter(([, d]) => { const h = (k + d + 8) % 8; return G.befahrbar(r + DR[h] * 3, c + DC[h] * 3); }).map(x => x[0]);
  }
  /* Nach dem Ziehen: Stromversetzung oder Ausweichen (Karten 009/014/023/032 und 017). */
  /* Strom/Fischerruten, wenn der Skipper nicht zieht (Dan, 2026-12-19: Nicht-Ziehen ist immer ein korrekter Zug):
     Strom versetzt vom Liegeplatz aus, ausser die Yacht liegt in einem Hafen oder die Versetzung endet auf Land
     oder Untiefe: dann bleibt sie liegen (ohne Aussetzen). Fischerruten (017) ohne Ziehen: kein Ausweichen. */
  const ohneZiehenBleibt = (S, n, pos) => n.typ !== 'strom' || !!G.hafenAuf(pos.r, pos.c) || nachherSeiten(S, pos.r, pos.c).length === 0;
  /* Nachtprüfung (COORDINATOR, Lesart von Frage 5): Unter Strom ist auch Liegenbleiben nur erlaubt, wenn die Versetzung
     vom Liegeplatz auf Wasser endet (oder die Yacht im Hafen liegt). Sonst muss gezogen werden; ohne gültiges Ziel setzt man aus. */
  const liegenVerboten = S => { const z = S.zug, sk = S.skipper[S.aktiv];
    return !!(z && sk && (z.phase === 'ziehen' || z.phase === 'gesetzt') && z.nachher && z.nachher.typ === 'strom' && !z.gezogen && !z.sprung
      && !G.hafenAuf(sk.pos.r, sk.pos.c) && nachherSeiten(S, sk.pos.r, sk.pos.c).length === 0); };
  function nachDemZiehen(S, seite) {
    const sk = aktiv(S), z = S.zug, n = z.nachher;
    if (!n) return true;
    let h, weit, was;
    const ohneZiehen = !z.gezogen && !z.sprung;
    if (ohneZiehen && ohneZiehenBleibt(S, n, sk.pos)) {
      z.nachher = null;
      log(S, `${esc(sk.name)} bleibt liegen${n.typ !== 'strom' ? ' (kein Ausweichen ohne Ziehen)' : G.hafenAuf(sk.pos.r, sk.pos.c) ? ' im Hafen' : ', die Versetzung endete auf Land oder Untiefe'}.`);
      return true;
    }
    if (!z.driftVon) z.driftVon = { ...sk.pos };
    if (n.typ === 'strom') { h = n.h; weit = 2; was = `Der Strom versetzt ${esc(sk.name)} 2 Felder nach ${RICHTUNG[h]}`; }
    else {
      const moeglich = nachherSeiten(S, sk.pos.r, sk.pos.c, sk.kurs);
      if (moeglich.length === 1) seite = moeglich[0];   // nur eine Seite frei: kein Entscheid nötig
      else if (moeglich.length === 2 && seite !== 'backbord' && seite !== 'steuerbord') { z.phase = 'ausweichen'; S.zoom = true; return false; }
      h = (sk.kurs + (seite === 'backbord' ? -2 : 2) + 8) % 8; weit = 3; was = `${esc(sk.name)} weicht 3 Felder nach ${seite === 'backbord' ? 'Backbord' : 'Steuerbord'} aus (${RICHTUNG[h]})`;
    }
    z.nachher = null;
    if (versetze(S, S.aktiv, h, weit)) { log(S, was + '.'); melde(S, was.replace(/<[^>]+>/g, '') + '.'); }
    else if (ohneZiehen) log(S, `${was}: Das Feld ist nicht frei. ${esc(sk.name)} bleibt liegen.`);
    else { sk.aussetzen++; log(S, `${was}: Das Ziel ist Land oder Untiefe. ${esc(sk.name)} setzt im nächsten Zug aus.`); melde(S, `Versetzung endet auf Land oder Untiefe: ${sk.name} setzt im nächsten Zug aus.`); }
    return true;
  }

  function karteAusfuehren(S, wahl) {
    const sk = aktiv(S), z = S.zug, w = z.wirkung, nr = z.karte;
    if (z.phase !== 'karte') return;
    let gleich = null;
    if (w.typ === 'sprungNaechster') { gleich = G.naechsteHaefen(von(sk), !!S.streng); if (gleich && gleich.haefen.length > 1 && !gleich.haefen.includes(wahl)) return; }
    S.karteOffen = null;
    const nichts = text => { z.phase = 'nichts'; z.notiz = text; S.zoom = false; };
    const ziehen = () => { rechne(S); z.phase = 'ziehen'; S.zoom = true; };

    if (w.typ === 'aussetzen' || (w.typ === 'spendieren' && wahl === 'aussetzen')) {
      log(S, `${esc(sk.name)} setzt aus.`); z.phase = 'nichts'; return zugFertig(S);
    }
    if (w.typ === 'spendieren') { log(S, `${esc(sk.name)} spendiert eine Runde.`); return ziehen(); }
    if (w.typ === 'merken') {
      if (nr === '042' && sk.route.some(x => x.n === 'København')) return nichts('København ist schon Etappe. Die Karte verfällt, die 6 auch.');
      halte(sk, nr);
      return w.setzen ? ziehen() : nichts('Karte im Kartenfach. Die 6 verfällt.');
    }
    if (w.typ === 'streichen') {
      const n = naechstesZiel(sk);
      if (n) { n.erreicht = true; n.gestrichen = true; log(S, `${esc(sk.name)} streicht <b>${esc(n.n)}</b>.`); }
      return nichts(n ? `${n.n} ist gestrichen. Die 6 verfällt.` : 'Die 6 verfällt.');
    }
    if (w.typ === 'strom' || w.typ === 'ausweichen') {   // Fragen 5 und 6: erst 6 Felder ziehen, dann versetzen bzw. ausweichen
      z.nachher = w.typ === 'strom' ? { typ: 'strom', h: w.h } : { typ: 'ausweichen' };
      rechne(S);
      if (!z.ziele.length && w.typ === 'strom' && (G.hafenAuf(sk.pos.r, sk.pos.c) || nachherSeiten(S, sk.pos.r, sk.pos.c).length)) {
        // COORDINATOR (F5, „Nicht ziehen ist immer korrekt“): kein Fahrziel, aber Liegenbleiben ist gültig. Die Yacht bleibt
        // liegen (im Hafen ohne, auf dem Wasser mit Versetzung); kein Aussetzen. Der Skipper bestätigt mit „Liegen bleiben“.
        log(S, `${esc(sk.name)} findet kein Fahrziel, nach dem die Versetzung auf Wasser endet, und bleibt liegen.`);
        return ziehen();
      }
      if (!z.ziele.length) {   // weder Fahrziel noch Liegenbleiben gültig: aussetzen
        z.nachher = null; log(S, `${esc(sk.name)} findet kein Ziel, nach dem ${w.typ === 'strom' ? 'die Versetzung' : 'das Ausweichen'} auf Wasser endet, und setzt aus.`);
        return nichts(`Kein Ziel, nach dem ${w.typ === 'strom' ? 'die Versetzung' : 'das Ausweichen'} auf Wasser endet. Du setzt aus.`);
      }
      return ziehen();
    }
    if (w.typ.startsWith('sprung')) {
      let ziel;
      if (w.typ === 'sprungZiel') { const n = naechstesZiel(sk); ziel = n && G.hafenNach(n.n); }
      if (w.typ === 'sprungNaechster' && gleich) ziel = G.hafenNach(gleich.haefen.length > 1 ? wahl : gleich.haefen[0]);
      if (w.typ === 'sprungLetzter') ziel = G.hafenNach(sk.letzterHafen);
      if (ziel) setze(S, ziel.r, ziel.c, true);
      z.phase = 'gesetzt'; z.gezogen = true; z.sprung = true; S.zoom = false; z.ziele = null;
      return;
    }
    // punkte
    z.bonus = w.bonus || 0; z.nur = w.nur || 0; z.nochmal = !!w.nochmal;
    if (w.naechster) { sk.bonusNaechster = { wert: w.naechster, nr, ab: S.zugNr }; halte(sk, nr); }
    ziehen();
  }

  function zugZurueck(S) {
    const sk = aktiv(S), z = S.zug;
    if (z.phase !== 'ziehen' && z.phase !== 'gesetzt') return;
    if (z.sprung) return;
    if (z.fahrten && z.fahrten.length) {   // FR-04: genau eine Teilfahrt zurück
      if (z.erreichtJetzt != null) sk.route[z.erreichtJetzt].erreicht = false;
      if (z.spiGeborgen) { const j = sk.spi.lastIndexOf('verbraucht'); if (j >= 0) { sk.spi[j] = 'mast'; sk.spiMast = true; } }
      const f = z.fahrten.pop();
      spurKuerzen(sk, f.spurN);
      sk.pos = f.pos; sk.kurs = f.kurs; sk.eintritt = f.eintritt; z.lauf = f.lauf; z.ziele = f.ziele; z.erreichtJetzt = f.erreichtJetzt; z.spiGeborgen = f.spiGeborgen;
      z.gezogen = z.fahrten.length > 0; z.phase = z.fahrten.length ? 'gesetzt' : 'ziehen'; S.zoom = true;
      return;
    }
    if (z.erreichtJetzt != null) { sk.route[z.erreichtJetzt].erreicht = false; z.erreichtJetzt = null; }
    if (z.spiGeborgen) { const j = sk.spi.lastIndexOf('verbraucht'); if (j >= 0) { sk.spi[j] = 'mast'; sk.spiMast = true; } z.spiGeborgen = false; }
    spurKuerzen(sk, z.spurBasis);
    sk.pos = { ...z.start }; sk.kurs = z.startKurs; sk.eintritt = z.startEintritt; z.gezogen = false;
    if (!z.ziele && z.zieleVorher) z.ziele = z.zieleVorher;
    if (z.phase === 'gesetzt') z.phase = 'ziehen';
    S.zoom = true;
  }

  /* Die Yacht ist in einem Hafen angekommen (Zugende, Sturm). Gemerkte Karten greifen. */
  function ankunft(S, i, name) {
    const sk = S.skipper[i];
    sk.letzterHafen = name;
    if (!sk.besucht.includes(name)) sk.besucht.push(name);
    if (name === 'Burg') sk.burg = true;
    // Etappe in diesem Zug schon beim Hineinfahren abgehakt (nächste Etappe, z.erreichtJetzt) oder jetzt beim Zugende
    const z = S.zug, jetzt = i === S.aktiv && z && z.erreichtJetzt != null ? sk.route[z.erreichtJetzt] : null;
    const offen = sk.route.find(x => x.n === name && !x.erreicht), naechste = naechstesZiel(sk);
    const et = offen || (jetzt && jetzt.n === name ? jetzt : null);
    if (offen) {
      offen.erreicht = true; spiVerbrauchen(sk);
      // Dan: Etappenhafen ausser der Reihe = 2× aussetzen (gilt als erreicht). 008/031 führen zum nächsten, also nie hier.
      if (naechste && offen !== naechste) {
        sk.aussetzen += 2;
        log(S, `${esc(sk.name)} läuft <b>${esc(name)}</b> ausser der Reihe an: 2× aussetzen.`, i);
        melde(S, `Etappe ausser der Reihe – 2× aussetzen (${sk.name}, ${name}).`);
      }
    }
    if (!et) return;   // 003, 005, 036, 043 wirken nur im nächsten Etappenhafen (Dan, Frage 9)
    ['005', '036'].forEach(nr => {
      if (sk.gehalten.includes(nr)) { sk.aussetzen++; lasse(sk, nr); log(S, `${esc(sk.name)} setzt in ${esc(name)} 1× aus (${esc(ereigniskarte(nr).titel)}).`, i); }
    });
    if (sk.gehalten.includes('003') && !sk.sauna) { sk.sauna = true; log(S, `${esc(sk.name)}: Fass-Sauna in ${esc(name)}. Beim Auslaufen zählt der Wurf doppelt.`, i); }
    if (sk.gehalten.includes('043')) {
      lasse(sk, '043');
      const neu = [];
      for (let k = 0; k < 2; k++) { if (!S.hafenStapel.length) break; const j = zufall(S) * S.hafenStapel.length | 0; neu.push(S.hafenStapel.splice(j, 1)[0]); }
      if (neu.length) { sk.angebot = neu; log(S, `${esc(sk.name)}: Hilfe unter Seglern in ${esc(name)}. Neue Hafenkarten: <b>${neu.map(esc).join(', ')}</b>.`, i); }
    }
  }

  function istSieg(sk) { return sk.route.every(x => x.erreicht) && G.imHafen(sk.pos, 'Kiel'); }

  /* Sturmkarte: alle Yachten im Gebiet laufen den nächstgelegenen Hafen an.
     Gleich nahe Häfen und Kutterstag (044) brauchen einen Entscheid des Skippers (S.sturm.wahl). */
  function insHafen(S, i, name, felder) {
    const sk = S.skipper[i], h = G.hafenNach(name);
    sprungSpur(sk, 'sturm', h.r, h.c);
    sk.pos = { r: h.r, c: h.c };
    spiVerbrauchen(sk);
    ankunft(S, i, name);
    S.sturm.folgen.push({ i, hafen: name, felder, text: `${sk.name} läuft ${name} an (${felder === 1 ? '1 Feld' : felder + ' Felder'}).` });
    log(S, `${esc(sk.name)} läuft wegen Sturm <b>${esc(name)}</b> an.`, i);
  }
  function stuerme(S, k) {
    S.sturm = { karte: k.sturm, folgen: [], wahl: [] };
    S.skipper.forEach((sk, i) => {
      if (!G.imSturm(k.sturm, sk.pos.r, sk.pos.c)) return;
      const hier = G.hafenAuf(sk.pos.r, sk.pos.c);
      if (hier) { S.sturm.folgen.push({ i, text: `${sk.name} liegt in ${hier.n} und bleibt dort.` }); return; }
      const n = G.naechsteHaefen(von(sk), !!S.streng);
      if (!n) return;
      if (sk.gehalten.includes('044')) {
        S.sturm.wahl.push({ i, art: 'kutterstag', haefen: n.haefen, felder: n.v, ziele: G.reichweite(S, i, 3, false, { sperre: sk.eintritt == null ? null : { r: sk.pos.r, c: sk.pos.c, h: sk.eintritt } }) });
        return;
      }
      if (n.haefen.length > 1) { S.sturm.wahl.push({ i, art: 'hafen', haefen: n.haefen, felder: n.v }); return; }
      insHafen(S, i, n.haefen[0], n.v);
    });
    if (!S.sturm.folgen.length && !S.sturm.wahl.length) S.sturm.folgen.push({ i: -1, text: 'Keine Yacht im Sturmgebiet.' });
  }
  function sturmWahl(S, i) { return S.sturm && S.sturm.wahl ? S.sturm.wahl.find(w => w.i === i) : null; }
  function sturmHafen(S, i, name) {
    const w = sturmWahl(S, i); if (!w || !w.haefen.includes(name)) return;
    S.sturm.wahl = S.sturm.wahl.filter(x => x !== w);
    if (w.art === 'kutterstag') lasse(S.skipper[i], '044');
    insHafen(S, i, name, w.felder);
  }
  function sturmSetzen(S, i, r, c) {
    const w = sturmWahl(S, i); if (!w || w.art !== 'kutterstag' || !w.ziele.includes(r * C + c)) return;
    const sk = S.skipper[i];
    S.sturm.wahl = S.sturm.wahl.filter(x => x !== w);
    lasse(sk, '044');
    const dr = Math.sign(r - sk.pos.r), dc = Math.sign(c - sk.pos.c);
    for (let h = 0; h < 8; h++) if (DR[h] === dr && DC[h] === dc) sk.kurs = h;
    sprungSpur(sk, 'sturm', r, c);
    sk.pos = { r, c };
    const h = G.hafenAuf(r, c); if (h) ankunft(S, i, h.n);
    S.sturm.folgen.push({ i, text: `${sk.name}: Kutterstag, 3 Felder statt Hafen.` });
    log(S, `${esc(sk.name)} nutzt das <b>Kutterstag</b> und rückt 3 Felder vor.`, i);
  }

  /* Nyhavn (042): København statt einer offenen Etappe aufnehmen. */
  function nyhavn(S, i, zeile) {
    const sk = S.skipper[i];
    if (!sk.gehalten.includes('042') || sk.route.some(x => x.n === 'København') || !sk.route[zeile] || sk.route[zeile].erreicht) return;
    const alt = sk.route[zeile].n;
    sk.route[zeile] = { n: 'København', erreicht: false };
    S.hafenStapel = S.hafenStapel.filter(x => x !== 'København').concat([alt]);
    lasse(sk, '042');
    log(S, `${esc(sk.name)} nimmt <b>København</b> auf und streicht ${esc(alt)}.`, i);
  }

  /* Werkbank (Abnahme): eine bestimmte Karte oben auf den Stapel legen. */
  function stapelOben(S, art, id) {
    const [st, ab] = art === 'wind' ? ['windStapel', 'windAblage'] : ['karteStapel', 'karteAblage'];
    const wert = art === 'wind' ? +id : String(id);
    S[st] = S[st].filter(x => x !== wert); S[ab] = S[ab].filter(x => x !== wert);
    if (art === 'wind' ? !WINDKARTEN[wert] : !ereigniskarte(wert)) return;
    S[st].unshift(wert);
  }

  function zugFertig(S) {
    const sk = aktiv(S), z = S.zug;
    if (['start', 'karte', 'sieg', 'ausweichen', 'wartewahl', 'warten', 'kartenstapel', 'windstapel'].includes(z.phase)) return;
    if (z.phase === 'windkarte' && S.sturm && S.sturm.wahl && S.sturm.wahl.length) return;   // erst alle Sturm-Entscheide
    // Dan: „Ich kann mich auch entscheiden, gar nicht zu ziehen. Das ist immer ein korrekter Spielzug.“
    // Eine 5 dreht trotzdem den Wind, eine Ereigniskarte gilt wie gezogen.
    if (liegenVerboten(S)) { melde(S, 'Liegen bleiben geht nicht: Der Strom würde die Yacht auf Land versetzen. Zieh so, dass die Versetzung auf Wasser endet.'); return; }
    if ((z.phase === 'ziehen' || z.phase === 'gesetzt') && !z.gezogen && !z.sprung && !z.nichtGezogen) { z.nichtGezogen = true; log(S, `${esc(sk.name)} zieht nicht.`); }
    if (z.phase !== 'windkarte') {
      // Dans Entscheid 16: Die Versetzung folgt auch, wenn der Zug einen Etappenhafen erreicht hat (die Etappe bleibt erreicht).
      if (z.nachher && !nachDemZiehen(S)) return;
      const bewegt = z.sprung || sk.pos.r !== z.start.r || sk.pos.c !== z.start.c;
      const h = G.hafenAuf(sk.pos.r, sk.pos.c) || (z.driftVon ? G.hafenAuf(z.driftVon.r, z.driftVon.c) : null);
      if (z.gezogen) log(S, `${esc(sk.name)} ${h ? 'läuft <b>' + esc(h.n) + '</b> an' : 'segelt weiter'}.`);
      if (h && bewegt) ankunft(S, S.aktiv, h.n);
      if (z.bonusAlt && (z.phase === 'ziehen' || z.phase === 'gesetzt')) { if (sk.bonusNaechster) lasse(sk, sk.bonusNaechster.nr); sk.bonusNaechster = null; }
      if (z.phase === 'aussetzen' && sk.aussetzen > 0) sk.aussetzen--;
      if (istSieg(sk)) { z.phase = 'sieg'; S.karteOffen = null; S.zoom = false; log(S, `<b>${esc(sk.name)} ist zurück in Kiel und gewinnt!</b>`); return; }
      if (z.augen === 5 && !z.warten && (z.phase === 'ziehen' || z.phase === 'gesetzt')) {
        // FR-05: Der Zug ist fest; der Windstapel erscheint, gezogen wird mit karte_ziehen
        z.phase = 'windstapel'; S.zoom = false; S.karteOffen = null;
        return;
      }
    }
    S.karteOffen = null;
    if (z.nochmal && z.phase !== 'windkarte') {
      Object.assign(z, { nochmal: false, phase: 'start', augen: 0, bonus: 0, nur: 0, karte: null, wirkung: null, gezogen: false, sprung: false, sauna: false, bonusAlt: 0,
        start: { ...sk.pos }, startKurs: sk.kurs, startEintritt: sk.eintritt == null ? null : sk.eintritt, erreichtJetzt: null, ziele: null, zieleVorher: null, windkarte: null, notiz: null, nachher: null, driftVon: null });
      log(S, `${esc(sk.name)} würfelt noch einmal.`);
      return;
    }
    S.aktiv = (S.aktiv + 1) % S.skipper.length;
    if (S.aktiv === 0) S.runde++;
    starteZug(S);
  }

  function spiSetzen(S, i) {
    const sk = S.skipper[i];
    if (i !== S.aktiv || S.zug.phase !== 'start') return;
    const j = sk.spi.indexOf('sack'); if (j < 0 || sk.spiMast) return;
    sk.spi[j] = 'mast'; sk.spiMast = true; sk.spiGesetzt++;
    log(S, `${esc(sk.name)} setzt den <b>Spinnaker</b>.`);
  }
  function spiBergen(S, i) {
    const sk = S.skipper[i]; if (!sk.spiMast) return;
    spiVerbrauchen(sk);
    log(S, `${esc(sk.name)} birgt den Spi. Das Plättchen verfällt.`);
    if (S.zug.phase === 'ziehen' && i === S.aktiv) { S.zug.spi = false; rechne(S); }
  }

  /* Grosser-Belt-Passage (035): zu Zugbeginn im Grossen Belt 3 Felder nach Nord oder Süd. */
  function kannBelt(S) { const sk = aktiv(S); return S.zug.phase === 'start' && sk.gehalten.includes('035') && !!G.ortsgebiet(sk.pos.r, sk.pos.c, 'grosser-belt'); }
  function belt(S, richtung) {
    if (!kannBelt(S)) return;
    const sk = aktiv(S), h = richtung === 'sued' ? 4 : 0;
    const n = treibe(S, sk, h, 3);
    lasse(sk, '035'); S.zug.start = { ...sk.pos }; sk.kurs = h; S.zug.startEintritt = sk.eintritt == null ? null : sk.eintritt;
    log(S, `${esc(sk.name)} nutzt die <b>Grosse Belt-Passage</b>: ${n} Felder nach ${RICHTUNG[h]}.`);
  }

  /* Offenen Hafen in der Route verschieben (nur zwischen offenen Zeilen). */
  // Dan: Die Törnplanung darf man nur vor dem ersten Wurf des eigenen Zuges ändern
  // … und vor dem Spiel: Wer in dieser Partie noch nie gewürfelt hat, darf jederzeit umordnen (auch im Zug des anderen)
  const darfOrdnen = (S, i) => !!S.zug && !!S.skipper[i] && ((S.aktiv === i && S.zug.phase === 'start' && !S.zug.gewuerfelt) || S.skipper[i].hatGewuerfelt === false);
  function routeOrdnen(S, i, von, nach) {
    if (!darfOrdnen(S, i)) return;
    const r = S.skipper[i].route;
    if (!(von >= 0 && von < r.length && nach >= 0 && nach < r.length) || r[von].erreicht || r[nach].erreicht) return;
    const [x] = r.splice(von, 1); r.splice(nach, 0, x);
  }
  /* FR-11 „Route neu planen“: die ganze Reihenfolge auf einmal (Namen). Gleiche Häfen, erreichte bleiben an ihrem Platz,
     nur wenn Umplanen erlaubt ist (darfOrdnen). */
  function routeSetzen(S, i, reihe) {
    if (!darfOrdnen(S, i) || !Array.isArray(reihe)) return;
    const r = S.skipper[i].route;
    if (reihe.length !== r.length || [...reihe].sort().join('|') !== r.map(x => x.n).sort().join('|')) return;
    if (r.some((x, j) => x.erreicht && reihe[j] !== x.n)) return;
    const nach = reihe.map(n => r.find(x => x.n === n));
    S.skipper[i].route = nach;
  }
  /* Hilfe unter Seglern (043): angebotenen Hafen gegen eine offene Etappe tauschen. */
  function tausche(S, i, neu, zeile) {
    const sk = S.skipper[i];
    if (!sk.angebot || !sk.angebot.includes(neu) || !sk.route[zeile] || sk.route[zeile].erreicht) return;
    const alt = sk.route[zeile].n;
    sk.route[zeile] = { n: neu, erreicht: false };
    sk.angebot = sk.angebot.filter(x => x !== neu);
    S.hafenStapel.push(alt);
    if (!sk.angebot.length) sk.angebot = null;
    log(S, `${esc(sk.name)} tauscht ${esc(alt)} gegen <b>${esc(neu)}</b>.`, i);
  }

  /* ---------- Rechte ---------- */
  const ZUG = new Set(['los', 'wuerfeln', 'karte', 'karte_ziehen', 'setzen', 'fahren', 'kurs', 'segeln', 'zurueck', 'fertig', 'belt', 'ausweichen', 'warten', 'wegsegeln']);
  const EIGEN = new Set(['spi_setzen', 'spi_bergen', 'route', 'route_setzen', 'ablegen', 'tausch', 'angebot_ende', 'sturm_hafen', 'sturm_setzen', 'nyhavn']);
  function erlaubt(S, a) {
    if (a.von === 'plan') return true;
    if (ZUG.has(a.typ)) return a.von === S.aktiv;
    if (EIGEN.has(a.typ)) return a.von === a.skipper;
    return a.typ === 'sitz' || a.typ === 'zoom' || a.typ === 'ansicht';   // Darstellung: darf jedes Gerät
  }

  /* ---------- Einstieg: Aktion anwenden ---------- */
  function anwenden(alt, a) {
    if (a.typ === 'neu') return a.von === 'plan' ? neuePartie(a.optionen || { demo: a.demo, seed: a.seed }) : alt;
    if (!alt || !erlaubt(alt, a)) return alt;
    const S = JSON.parse(JSON.stringify(alt));
    // Der Zug beginnt mit „Los“ oder mit der ersten Aktion des Skippers am Zug, egal von welchem Gerät:
    // Dann verschwindet das Wechselschild, und eine liegende Karte aus dem vorigen Zug wird weggeräumt.
    const beginnt = a.typ === 'los' || ZUG.has(a.typ) || ((a.typ === 'spi_setzen' || a.typ === 'spi_bergen') && a.skipper === S.aktiv);
    if (beginnt && S.zug && !S.zug.los) { S.zug.los = true; if (S.karteOffen && S.zug.phase !== 'karte') S.karteOffen = null; }
    switch (a.typ) {
      case 'los': break;
      case 'wuerfeln': wuerfeln(S, a.vorgabe); break;
      case 'karte': karteAusfuehren(S, a.wahl); break;
      case 'karte_ziehen': karteVomStapel(S); break;
      case 'setzen':
        if (S.zug.phase === 'ziehen' || S.zug.phase === 'gesetzt') {
          // Gelber Punkt (Checkbox an): auf dem günstigsten Weg dorthin fahren, sonst wie früher direkt setzen
          const z = S.zug, M = modell(S), w = z.linie && z.lauf && z.ziele && z.ziele.includes(a.r * C + a.c) ? M.direkt(z.lauf, a.r * C + a.c, l => fahrtEndeOk(S, M, l)) : null;   // Dan: direktester Kurs
          if (w && fahren(S, w.map(l => [l.r, l.c]))) break;
          if (z.fahrten && z.fahrten.length) { melde(S, 'Dorthin geht es von hier nicht mehr.'); break; }
          if (setze(S, a.r, a.c)) S.zug.phase = 'gesetzt';
        }
        break;
      case 'fahren': fahren(S, a.weg); break;
      case 'kurs': kursPlanen(S, a.weg, a.wp); break;
      case 'segeln': segeln(S); break;
      case 'zurueck': zugZurueck(S); break;
      case 'fertig': zugFertig(S); break;
      case 'belt': belt(S, a.richtung); break;
      case 'warten': case 'wegsegeln':   // Wartefeld: nochmal würfeln (alte Spielstände in „wartewahl“: der Wurf zählt als 1 von 3)
        if (S.zug.phase === 'wartewahl') Object.assign(S.zug, { warten: 1, phase: 'start', augen: 0, ziele: null });
        else if (S.zug.phase === 'warten' && S.zug.warten < 3 && (a.nach == null || a.nach === S.zug.warten)) Object.assign(S.zug, { phase: 'start', augen: 0, ziele: null });   // nach: Wurfnummer, die das Gerät gesehen hat (iPad und iPhone tippen gleichzeitig → nur ein Wurf)
        break;
      case 'ausweichen': if (S.zug.phase === 'ausweichen' && nachDemZiehen(S, a.seite)) { S.zug.phase = 'gesetzt'; zugFertig(S); } break;
      case 'sturm_hafen': sturmHafen(S, a.skipper, a.hafen); break;
      case 'sturm_setzen': sturmSetzen(S, a.skipper, a.r, a.c); break;
      case 'nyhavn': nyhavn(S, a.skipper, a.zeile); break;
      case 'stapel': if (a.von === 'plan') stapelOben(S, a.art, a.id); break;
      case 'spi_setzen': spiSetzen(S, a.skipper); break;
      case 'spi_bergen': spiBergen(S, a.skipper); break;
      case 'route': routeOrdnen(S, a.skipper, a.von_zeile, a.nach_zeile); break;
      case 'route_setzen': routeSetzen(S, a.skipper, a.reihe); break;
      case 'tausch': tausche(S, a.skipper, a.neu, a.zeile); break;
      case 'angebot_ende': S.skipper[a.skipper].angebot = null; break;
      case 'ablegen': lasse(S.skipper[a.skipper], a.nr); break;
      case 'sitz': S.sitz = S.sitz === 'neben' ? 'gegen' : 'neben'; break;
      case 'zoom': S.zoom = !S.zoom; break;
      case 'ansicht': S.ansicht = a.wert === 'c' ? 'c' : 'a'; break;   // FR-10: Regeln, Phase und Plan bleiben unberührt
      case 'karte_schliessen': if (S.karteOffen && S.zug.phase !== 'karte') S.karteOffen = null; break;
      default: return alt;
    }
    return S;
  }

  OS.spiel = {
    restPunkte, fahrtModell: modell, fahrtEndeOk,
    VERSION, FARBEN, WINDKARTEN, KARTEN, WIRKUNG, windkarte, ereigniskarte, wirkungVon, aufwerten,
    neuePartie, anwenden, erlaubt, kannBelt, istSieg, sturmWahl,
    aktiv, offeneRoute, naechstesZiel, wirkungText, darfOrdnen, liegenVerboten
  };
})(window.OS = window.OS || {});
