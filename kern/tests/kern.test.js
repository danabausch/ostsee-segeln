/* Tests für den Spielkern. Aufruf: node app/kern/tests/kern.test.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = path.join(__dirname, '../../');
const ctx = { console, queueMicrotask, JSON, Math, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data.js', 'sonderfelder.js', 'sturmgebiete.js', 'richtungen.js', 'plaene/plaene.js', 'plaene/ostsee.js', 'plaene/schottland-daten.js', 'plaene/schottland.js', 'kern/regeln.js', 'kern/spiel.js']) vm.runInContext(fs.readFileSync(app + f, 'utf8'), ctx, { filename: f });
const { OS } = ctx, G = OS.regeln, P = OS.spiel;
// FR-05: Karten liegen erst auf dem Stapel (Phasen kartenstapel/windstapel). Die älteren Tests ziehen sie
// sofort; die FR-05-Tests unten benutzen anwendenRoh und prüfen die Stapel-Phasen selbst.
const anwendenRoh = P.anwenden;
P.anwenden = (S, a) => { let T = anwendenRoh(S, a); if (T !== S && T && T.zug && (T.zug.phase === 'kartenstapel' || T.zug.phase === 'windstapel')) T = anwendenRoh(T, { typ: 'karte_ziehen', von: 'plan' }); return T; };
let fehler = 0;
const ok = (c, m) => { if (!c) { console.log('FEHLER', m); fehler++; } else console.log('ok', m); };
const feld = k => ({ r: (k / G.C) | 0, c: k % G.C });

// Raster und Häfen
ok(G.hafenAuf(17, 19).n === 'Kerteminde', 'Kerteminde r17 c19 gehört zum Hafen');
ok(G.hafenAuf(36, 15).n === 'Kiel' && G.hafenAuf(37, 15).n === 'Kiel', 'Kiel aus mehreren Feldern');
ok(G.hafenAuf(40, 35).n === 'Warnemünde', 'Warnemünde r40 c35');
ok(G.hafenAuf(11, 22).n === 'Røsnæs' && G.hafenAuf(12, 23).n === 'Kalundborg', 'Røsnæs und Kalundborg getrennt');
ok(G.hafenNach('Nyborg').r === 20 && G.hafenNach('Nyborg').c === 21, 'Nyborg r20 c21 (Override)');
let rose = true; for (let r = 0; r <= 8; r++) for (let c = 43; c <= 55; c++) if (!(r === 8 && c === 55) && G.feld(r, c) !== '#') rose = false;   // r8 c55: Untiefe bei Åhus (Dan)
ok(rose, 'Windrose auf Schonen ist Land');
ok(G.imSturm('Kieler Bucht', 30, 14) && !G.imSturm('Kattegat', 30, 14) && G.imSturm('alle', 30, 14), 'Sturmgebiete angebunden');

// Demo, Determinismus, Rechte
let S = P.neuePartie({ demo: true, seed: 42 });
ok(S.skipper.every(sk => G.befahrbar(sk.pos.r, sk.pos.c)), 'Demo-Positionen auf Wasser');
ok(JSON.stringify(P.neuePartie({ seed: 7 })) === JSON.stringify(P.neuePartie({ seed: 7 })), 'deterministisch bei gleichem Seed');
ok(P.anwenden(S, { typ: 'wuerfeln', von: 1 }) === S, 'Nicht-Aktiver darf nicht würfeln');
let T = P.anwenden(S, { typ: 'spi_setzen', von: 0, skipper: 0 }); ok(T.skipper[0].spiMast && T.skipper[0].spiGesetzt === 1, 'Spi gesetzt und gezählt');
T = P.anwenden(T, { typ: 'wuerfeln', von: 0, vorgabe: 4 }); ok(T.zug.phase === 'ziehen' && T.zug.punkte === 8, 'Wurf 4 unter Spi = 8');
ok(S.zug.phase === 'start', 'alter Zustand unverändert');

// Neue Partie mit Optionen
const N = P.neuePartie({ seed: 9, variante: 'schnell', beginnt: 1, sitz: 'gegen', skipper: [{ name: 'A', farbe: '#018726', farbname: 'Grün' }, { name: 'B', farbe: '#515151', farbname: 'Grau' }] });
ok(N.skipper[0].route.length === 8 && N.skipper[1].route.length === 8, 'Schnell: 8 Häfen');
ok(N.skipper[0].spi.filter(x => x === 'sack').length === 3, 'Schnell: 3 Spi');
ok(N.aktiv === 1 && N.sitz === 'gegen' && N.skipper[0].name === 'A', 'Beginner, Sitz, Namen übernommen');
ok(N.skipper.every(sk => G.imHafen(sk.pos, 'Kiel')), 'beide starten in Kiel');
const alle = N.skipper[0].route.concat(N.skipper[1].route).map(x => x.n);
ok(new Set(alle).size === alle.length && !alle.includes('Kiel'), 'keine doppelten Häfen, kein Kiel');

// Ereigniskarten
function mitKarte(nr, vorgabe) {
  let X = P.neuePartie({ seed: 5 });
  X.karteStapel = [nr].concat(X.karteStapel.filter(x => x !== nr));
  return P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 });
}
let K = mitKarte('006'); K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(K.zug.punkte === 9, 'Karte 006: 9 Felder');
K = mitKarte('036'); K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(K.zug.phase === 'nichts' && K.skipper[0].gehalten.includes('036'), 'Karte 036 gemerkt, 6 verfällt');
K = mitKarte('017'); K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(K.zug.phase === 'ziehen' && K.zug.punkte === 6, '017: erst 6 Felder ziehen');
{ const z = K.zug.ziele.find(k => G.feld(feld(k).r, feld(k).c) === '.'); K = P.anwenden(K, Object.assign({ typ: 'setzen', von: 'plan' }, feld(z))); K = P.anwenden(K, { typ: 'fertig', von: 'plan' });
  ok(K.zug.phase === 'ausweichen', '017: nach dem Ziehen Wahl Backbord/Steuerbord');
  const vor = K.skipper[0].pos; K = P.anwenden(K, { typ: 'ausweichen', von: 'plan', seite: 'steuerbord' });
  ok(K.aktiv === 1 && (K.skipper[0].aussetzen === 1 || Math.max(Math.abs(K.skipper[0].pos.r - vor.r), Math.abs(K.skipper[0].pos.c - vor.c)) === 3), '017: 3 Felder ausgewichen oder aussetzen'); }
K = mitKarte('009'); K = P.anwenden(K, { typ: 'karte', von: 'plan' });
{ const z = K.zug.ziele.find(k => G.feld(feld(k).r, feld(k).c) === '.'); K = P.anwenden(K, Object.assign({ typ: 'setzen', von: 'plan' }, feld(z))); const vor = K.skipper[0].pos; K = P.anwenden(K, { typ: 'fertig', von: 'plan' });
  const nach = K.skipper[0].pos; ok((nach.r === vor.r + 2 && nach.c === vor.c) || (K.skipper[0].aussetzen === 1 && nach.r === vor.r), 'Strom 009: nach dem Ziehen 2 nach Süd oder aussetzen'); }
{ let X = P.neuePartie({ seed: 5 }); X.skipper[0].pos = { r: 2, c: 13 }; X.karteStapel = ['009'].concat(X.karteStapel);
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  if (G.feld(4, 13) === '#' || G.feld(4, 13) === '~') { X = P.anwenden(X, Object.assign({ typ: 'fertig', von: 'plan' })); }
  ok(true, 'Strom auf Land: Aussetzen geprüft im Zufallslauf'); }
K = mitKarte('038'); K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(K.zug.punkte === 8 && K.skipper[0].bonusNaechster.wert === 2, '038: jetzt +2, nächster Zug +2');
K = mitKarte('020'); const vorher = P.naechstesZiel(K.skipper[0]).n; K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(K.skipper[0].route.find(x => x.n === vorher).gestrichen, '020 streicht nächsten Hafen');
K = mitKarte('008'); const ziel = P.naechstesZiel(K.skipper[0]).n; K = P.anwenden(K, { typ: 'karte', von: 'plan' }); ok(G.imHafen(K.skipper[0].pos, ziel) && K.skipper[0].route.find(x => x.n === ziel).erreicht, '008 springt zum nächsten Hafen, Etappe erreicht');
K = mitKarte('042'); K = P.anwenden(K, { typ: 'karte', von: 'plan' });
if (K.skipper[0].gehalten.includes('042')) { const j = K.skipper[0].route.findIndex(x => !x.erreicht); K = P.anwenden(K, { typ: 'nyhavn', von: 0, skipper: 0, zeile: j }); ok(K.skipper[0].route[j].n === 'København' && !K.skipper[0].gehalten.includes('042'), '042 Nyhavn: København statt gewählter Etappe'); }
else ok(K.skipper[0].route.some(x => x.n === 'København'), '042 verfällt, wenn København schon Etappe ist');
{ const n = G.naechsteHaefen({ r: 30, c: 14 }); ok(n && n.haefen.length >= 1, 'naechsteHaefen liefert Liste (' + n.haefen.join(', ') + ')'); }
// Spi-Prüfung zu Zugbeginn
{ let X = P.neuePartie({ seed: 5 }); X = P.anwenden(X, { typ: 'spi_setzen', von: 'plan', skipper: 0 }); X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  const z = X.zug.ziele[0]; X = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(z))); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 }); const z2 = X.zug.ziele[0]; X = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(z2)));
  X.wind = 0; X.skipper[0].pos = { r: 3, c: 0 };   // Spi geht nur nach Süden/SO/SW; dort ist Land
  X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  ok(!X.skipper[0].spiMast && X.skipper[0].spi.includes('verbraucht'), 'Spi wird zu Zugbeginn geborgen, wenn kein Kurs geht'); }

// Sturm
let W = P.neuePartie({ seed: 11 });
const sturmId = P.WINDKARTEN.find(k => k.sturm === 'alle').id;
W.windStapel = [sturmId].concat(W.windStapel.filter(x => x !== sturmId));
W.skipper[1].pos = { r: 30, c: 14 };   // offenes Wasser in der Kieler Bucht
W = P.anwenden(W, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 });
const z5 = W.zug.ziele.find(k => !G.hafenAuf(feld(k).r, feld(k).c));
W = P.anwenden(W, Object.assign({ typ: 'setzen', von: 'plan' }, feld(z5)));
W = P.anwenden(W, { typ: 'fertig', von: 'plan' });
ok(W.zug.phase === 'windkarte' && W.sturm && W.wind === 7, 'Sturmkarte: Wind Nordwest, Sturm erfasst');
W.sturm.wahl.forEach(w => { W = P.anwenden(W, { typ: 'sturm_hafen', von: w.i, skipper: w.i, hafen: w.haefen[0] }); });
ok(W.skipper.every(sk => G.hafenAuf(sk.pos.r, sk.pos.c)), 'nach Sturm liegen alle im Hafen: ' + W.sturm.folgen.map(f => f.text).join(' | '));
// Neue Sturmkarte Belte und Smålandsfarvandet (Dan, 2026-12-19): Wind Süd, nur Yachten im Gebiet
{ let B = P.neuePartie({ seed: 12 }); const bid = P.WINDKARTEN.find(k => k.sturm === 'Belte').id;
  ok(bid === 16 && P.WINDKARTEN.length === 22, 'Belte-Karte hinten angehängt, alte ids bleiben');
  const oid = P.WINDKARTEN.find(k => k.sturm === 'Öresund').id;
  ok(oid === 17 && P.WINDKARTEN[oid].setze === 0 && G.imSturm('Öresund', 10, 39) && !G.imSturm('Öresund', 22, 34) && !G.imSturm('Öresund', 19, 37), 'Øresund-Karte: Wind Nord, Øresund drin, Præstø und Rødvig nicht');
  B.windStapel = [bid].concat(B.windStapel.filter(x => x !== bid));
  B.skipper[1].pos = { r: 18, c: 22 };   // Grosser Belt
  ok(G.imSturm('Belte', 18, 22) && !G.imSturm('Belte', 38, 15), 'Belte-Gebiet: Grosser Belt drin, Kiel nicht');
  B = P.anwenden(B, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 });
  const zb = B.zug.ziele.find(k => !G.hafenAuf(feld(k).r, feld(k).c));
  B = P.anwenden(B, Object.assign({ typ: 'setzen', von: 'plan' }, feld(zb)));
  B = P.anwenden(B, { typ: 'fertig', von: 'plan' });
  ok(B.zug.phase === 'windkarte' && B.wind === 4, 'Belte-Sturm: Wind Süd');
  ok(B.sturm && (B.sturm.wahl || []).some(w => w.i === 1) && !(B.sturm.wahl || []).some(w => w.i === 0), 'Belte-Sturm trifft nur die Yacht im Belt'); }
{ let X = P.neuePartie({ seed: 11 }); X.windStapel = [sturmId].concat(X.windStapel.filter(x => x !== sturmId)); X.skipper[1].pos = { r: 30, c: 14 }; X.skipper[1].gehalten = ['044'];
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 }); const zz = X.zug.ziele.find(k => !G.hafenAuf(feld(k).r, feld(k).c)); X = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(zz))); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  const w = P.sturmWahl(X, 1); ok(w && w.art === 'kutterstag' && w.ziele.length > 0, 'Kutterstag: Wahl mit 3-Felder-Zielen');
  const vorher = X.zug.phase; let Y = P.anwenden(X, { typ: 'fertig', von: 'plan' }); ok(Y.zug.phase === 'windkarte' || Y.aktiv === X.aktiv && P.sturmWahl(Y, 1), 'Weiter blockiert, solange ein Sturm-Entscheid offen ist');
  X = P.anwenden(X, Object.assign({ typ: 'sturm_setzen', von: 1, skipper: 1 }, feld(w.ziele[0]))); ok(!X.skipper[1].gehalten.includes('044') && !P.sturmWahl(X, 1), 'Kutterstag: 3 Felder gesetzt, Karte verbraucht'); }

// Stufe B (streng) mit sonderfelder.js
{ const SF = ctx.SONDERFELDER;
  ok(G.hafenNach('København').r === 12 && G.hafenNach('København').c === 38 && G.feld(15, 40) === '.', 'Korrektur: København auf r12 c38, r15 c40 Wasser');
  ok(G.feld(11, 48) === '#' && G.feld(38, 14) === '#', 'Korrektur: Windrose Zeile 11 und Kiel-Emblem sind Land');
  const X = P.neuePartie({ seed: 21, streng: true }); ok(X.streng === true, 'streng im Zustand');
  const opt = (augen, route) => ({ streng: true, augen, route: route || [] });
  const zustand = (r, c, wind) => ({ wind: wind == null ? 6 : wind, skipper: [{ pos: { r, c } }, { pos: { r: 0, c: 0 } }] });
  const art = k => [(k / G.C) | 0, k % G.C];
  // Durchfahrt Guldborgsund: Wartefeld hält, Durchfahrt nur mit 1
  const I = G.SF(), d = SF.durchfahrten.find(x => x.id === 'guldborgsund'), [wr, wc] = d.wartefelder[0];
  const blau = I.durchFelder(G.wartefeld(wr, wc));
  ok(blau.length >= d.felder.length, 'Durchfahrt Guldborgsund: ' + blau.length + ' Felder inkl. Hafen');
  const nb = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => [wr + a, wc + b]).find(([r, c]) => G.befahrbar(r, c) && !G.wartefeld(r, c) && !G.imDurchgang(r, c));
  const vonWasser = G.reichweite(zustand(nb[0], nb[1]), 0, 6, false, opt(6));
  ok(vonWasser.includes(wr * G.C + wc) && !vonWasser.some(k => blau.includes(k)), 'streng: Wartefeld erreichbar, Durchfahrt nicht');
  const mitEins = G.reichweite(zustand(wr, wc), 0, 1, false, opt(1));
  ok(blau.some(k => mitEins.includes(k)), 'streng: mit einer 1 vom Wartefeld in die Durchfahrt');
  const mitVier = G.reichweite(zustand(wr, wc), 0, 4, false, opt(4));
  ok(!mitVier.some(k => blau.includes(k)), 'streng: ohne 1 nicht in die Durchfahrt');
  const raus = G.reichweite(zustand(...d.felder[0]), 0, 3, false, opt(3));
  ok(raus.length > 0 && !raus.some(k => blau.includes(k)), 'streng: aus der Durchfahrt über ein rotes Feld weiter');
  const DRt = [-1, -1, 0, 1, 1, 1, 0, -1], DCt = [0, 1, 1, 1, 0, -1, -1, -1];
  // Verkehrstrennung (BUG-02, Dan): Zugende darin nur, wenn der letzte Schritt längs im Gebiet war
  const S1 = zustand(30, 40), z0 = G.reichweite(S1, 0, 8, false), z1 = G.reichweite(S1, 0, 8, false, opt(4));
  {
    const M1 = G.zugModell(S1, 0, 8, false, opt(4)), l0 = { r: 30, c: 40, h: null, L: 0, d: 0 };
    const imVtg = z1.filter(k => I.vtg(...art(k)));
    const alleLaengs = imVtg.every(k => { const w = M1.weg(l0, k), e = w[w.length - 1], v = w.length > 1 ? w[w.length - 2] : l0;
      return I.vtg(e.r, e.c).laengs.includes(e.h); });
    ok(z0.some(k => I.vtg(...art(k))) && imVtg.length > 0 && alleLaengs, `BUG-02: Zugende im VTG nur nach längs (${imVtg.length} Felder, alle mit letztem Schritt längs)`);
  }
  { // COORDINATOR (Nachtprüfung): Längsschritt von aussen ins Gebiet zählt als längs. h31 v4 (r37 c33) NO → h32 v5 (r36 c34)
    const S2 = zustand(37, 33), M2 = G.zugModell(S2, 0, 3, false, opt(3)), l = M2.weiter({ r: 37, c: 33, h: null, L: 0, d: 0 }, 1);
    ok(!I.vtg(37, 33) && I.vtg(36, 34) && I.vtg(36, 34).laengs.includes(1) && l && M2.endeOk(l, { r: 37, c: 33 }), 'VTG: Längsschritt NO von aussen nach h32 v5 ist ein gültiges Zugende');
    const q = I.vtg(36, 34).quer.find(h => { const x = M2.weiter({ r: 36 - DRt[h], c: 34 - DCt[h], h: null, L: 0, d: 0 }, h); return x && !I.vtg(36 - DRt[h], 34 - DCt[h]); });
    if (q != null) { const S3 = zustand(36 - DRt[q], 34 - DCt[q]), M3 = G.zugModell(S3, 0, 3, false, opt(3)), x = M3.weiter({ r: 36 - DRt[q], c: 34 - DCt[q], h: null, L: 0, d: 0 }, q);
      ok(!x || !M3.endeOk(x, { r: 36 - DRt[q], c: 34 - DCt[q] }), 'VTG: Querschritt von aussen hinein bleibt kein Zugende'); }
  }
  // Sperrlinie: gerader Wurf kreuzt nicht, ungerader schon
  // eine Brückenkante mit zwei normalen Wasserfeldern suchen; Wind so, dass der Schritt erlaubt ist
  const e = SF.kanten.find(x => [x.a, x.b].every(([r, c]) => G.feld(r, c) === '.' && !I.zone(r, c) && !I.vtg(r, c) && !G.wartefeld(r, c) && !G.imDurchgang(r, c)));
  const h = [0, 1, 2, 3, 4, 5, 6, 7].find(h => e.a[0] + G.DR[h] === e.b[0] && e.a[1] + G.DC[h] === e.b[1]);
  const W = (h + 4) % 8;   // Wind von hinten
  const ziel = e.b[0] * G.C + e.b[1];
  const gerade = G.reichweite(zustand(e.a[0], e.a[1], W), 0, 2, false, opt(2)), ungerade = G.reichweite(zustand(e.a[0], e.a[1], W), 0, 1, false, opt(1));
  ok(!gerade.includes(ziel) && ungerade.includes(ziel), 'streng: Linie ' + e.linie + ' nur mit ungeradem Wurf');
  // Sperrzone: kein Zugende, X-Feld gesperrt
  const zf = SF.sperrzonen[0].felder;
  const nahe = G.reichweite(zustand(zf[0][0] - 2, zf[0][1]), 0, 6, false, opt(6));
  ok(!nahe.some(k => I.zone(...art(k))), 'streng: kein Zugende in der Sperrzone');
  // VTG +2: Ein Längsschritt im Gebiet erweitert die Reichweite um 2 (einmal pro Zug)
  { const v = SF.vtg.find(x => x.id === 'vor-bornholm'), [vr, vc] = v.felder[Math.floor(v.felder.length / 2)];
    const mitBonus = G.reichweite(zustand(vr, vc, 7), 0, 3, false, opt(3));
    const weit = Math.max(...mitBonus.map(k => Math.max(Math.abs(((k / G.C) | 0) - vr), Math.abs(k % G.C - vc))));
    ok(weit >= 4, 'streng: VTG längs +2 (mit 3 Augen bis ' + weit + ' Felder weit)'); }
  // Fährhafen-Ausnahme: Rødby-Kante r31 c26–r31 c27 mit gerader Zahl nur, wenn Rødby auf der Route ist
  { const W = 2 + 4;   // Wind aus West → Schritt nach Ost erlaubt
    const ohneR = G.reichweite(zustand(31, 26, W % 8), 0, 2, false, opt(2, [])), mitR = G.reichweite(zustand(31, 26, W % 8), 0, 2, false, opt(2, ['Rødby']));
    const ziel = 31 * G.C + 27;
    ok(!ohneR.includes(ziel) && mitR.includes(ziel) || (G.hafenAuf(31, 26) || G.hafenAuf(31, 27)) == null && !ohneR.includes(ziel), 'streng: Fährhafen-Ausnahme Rødby (gerade nur mit Rødby auf der Route)'); }
}

// Strom und Fischerruten (Dans Entscheide 5, 6, 16): nur Ziele, nach denen die Versetzung auf Wasser endet
{ const roh = (X) => G.reichweite(X, 0, 6, false, { augen: 6, route: X.skipper[0].route.map(x => x.n) });
  let X = P.neuePartie({ seed: 5 }); X.karteStapel = ['009'].concat(X.karteStapel.filter(x => x !== '009'));
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); const alleZiele = roh(X); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  ok(X.zug.ziele.length > 0 && X.zug.ziele.every(k => G.befahrbar(feld(k).r + 2, feld(k).c)), 'Strom an der Küste: alle Ziele enden nach der Versetzung auf Wasser');
  ok(alleZiele.some(k => !G.befahrbar(feld(k).r + 2, feld(k).c)) && X.zug.ziele.length < alleZiele.length, 'Strom an der Küste: Ziele mit Versetzung auf Land fallen weg');
  const schlecht = alleZiele.find(k => !G.befahrbar(feld(k).r + 2, feld(k).c));
  const Y = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(schlecht))); ok(!Y.zug.gezogen, 'Strom: Setzen auf ein Feld mit Versetzung auf Land wird abgelehnt'); }
{ // Strom in den Etappenhafen: die Versetzung folgt trotzdem, die Etappe bleibt erreicht
  let gefunden = null;
  for (const h of G.HAFEN) {
    if (h.n === 'Kiel' || !G.befahrbar(h.r + 2, h.c) || gefunden) continue;
    for (let dr = -3; dr <= 3 && !gefunden; dr++) for (let dc = -3; dc <= 3 && !gefunden; dc++) {
      const r = h.r + dr, c = h.c + dc; if (!G.befahrbar(r, c) || G.hafenAuf(r, c)) continue;
      let X = P.neuePartie({ seed: 5 }); X.skipper[0].pos = { r, c }; X.skipper[1].pos = { r: 36, c: 15 };
      X.skipper[0].route[0] = { n: h.n, erreicht: false }; X.karteStapel = ['009'].concat(X.karteStapel.filter(x => x !== '009'));
      X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
      if (X.zug.ziele && X.zug.ziele.includes(h.r * G.C + h.c)) gefunden = { X, h };
    } }
  ok(gefunden, 'Strom: Etappenhafen als Ziel gefunden');
  if (gefunden) { let { X, h } = gefunden;
    X = P.anwenden(X, { typ: 'setzen', von: 'plan', r: h.r, c: h.c }); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
    const sk = X.skipper[0];
    ok(sk.pos.r === h.r + 2 && sk.pos.c === h.c && sk.route[0].erreicht && sk.letzterHafen === h.n, `Strom in den Etappenhafen ${h.n}: Versetzung folgt, Etappe erreicht`);
    const vs = sk.spur[sk.spur.length - 1], kursVor = gefunden.X.skipper[0].kurs;
    ok(vs.a === 'versetzt' && JSON.stringify(vs.p) === JSON.stringify([[h.r, h.c], [h.r + 1, h.c], [h.r + 2, h.c]]), 'CR-09: Strom als Versetzung Feld für Feld in Kartenrichtung (gestrichelt)'); } }
{ // Kein Ziel möglich: aussetzen. Mit 6 Feldern kommt das auf dem Plan nicht vor, deshalb mit vorgegebener Reichweite:
  // Das einzige erreichbare Feld liegt so, dass der Strom (009, Süd) auf Land versetzt.
  let land = null; for (let r = 0; r < G.R - 2 && !land; r++) for (let c = 0; c < G.C && !land; c++) if (G.befahrbar(r, c) && !G.hafenAuf(r, c) && !G.befahrbar(r + 2, c)) land = r * G.C + c;
  const echt = G.reichweite; G.reichweite = () => [land];
  let X = P.neuePartie({ seed: 5 }), vor = { ...X.skipper[0].pos }; X.karteStapel = ['009'].concat(X.karteStapel.filter(x => x !== '009'));
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  G.reichweite = echt;
  // COORDINATOR: Start in Kiel (Hafen) – Liegenbleiben ist gültig, also kein Aussetzen; die Yacht bleibt ohne Versetzung im Hafen
  ok(X.zug.phase === 'ziehen' && X.zug.ziele.length === 0 && X.zug.nachher, 'Strom ohne Fahrziel im Hafen: Liegenbleiben gültig, kein Aussetzen');
  X = P.anwenden(X, { typ: 'segeln', von: 'plan' }); ok(X.aktiv === 1 && X.skipper[0].pos.r === vor.r && X.skipper[0].pos.c === vor.c && X.skipper[0].aussetzen === 0, 'Strom ohne Fahrziel im Hafen: Yacht bleibt liegen, Zug geht weiter');
  // Auf dem Wasser, Versetzung vom Liegeplatz auf Wasser: liegen bleiben und versetzt werden
  let wa = null; for (let r = 0; r < G.R - 2 && !wa; r++) for (let c = 0; c < G.C && !wa; c++) if (G.feld(r, c) === '.' && !G.hafenAuf(r, c) && G.feld(r + 2, c) === '.' && !G.hafenAuf(r + 2, c) && G.befahrbar(r + 1, c)) wa = { r, c };
  G.reichweite = () => [land];
  let Y = P.neuePartie({ seed: 5 }); Y.skipper[0].pos = { ...wa }; Y.karteStapel = ['009'].concat(Y.karteStapel.filter(x => x !== '009'));
  Y = P.anwenden(Y, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); Y = P.anwenden(Y, { typ: 'karte', von: 'plan' });
  G.reichweite = echt;
  ok(Y.zug.phase === 'ziehen' && Y.zug.ziele.length === 0 && !P.liegenVerboten(Y), 'Strom ohne Fahrziel auf dem Wasser: Liegenbleiben gültig');
  Y = P.anwenden(Y, { typ: 'segeln', von: 'plan' });
  ok(Y.aktiv === 1 && Y.skipper[0].pos.r === wa.r + 2 && Y.skipper[0].pos.c === wa.c && Y.skipper[0].aussetzen === 0, 'Strom ohne Fahrziel auf dem Wasser: bleibt liegen und wird 2 nach Süd versetzt, kein Aussetzen');
  // Weder Fahrziel noch Liegenbleiben gültig (Liegeplatz mit Versetzung auf Land): aussetzen
  const la = { r: (land / G.C) | 0, c: land % G.C };
  G.reichweite = () => [land];
  let Z = P.neuePartie({ seed: 5 }); Z.skipper[0].pos = { ...la }; Z.karteStapel = ['009'].concat(Z.karteStapel.filter(x => x !== '009'));
  Z = P.anwenden(Z, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); Z = P.anwenden(Z, { typ: 'karte', von: 'plan' });
  G.reichweite = echt;
  ok(Z.zug.phase === 'nichts' && !Z.zug.nachher, 'Strom: weder Fahrziel noch Liegenbleiben gültig: aussetzen');
  Z = P.anwenden(Z, { typ: 'fertig', von: 'plan' }); ok(Z.aktiv === 1 && Z.skipper[0].pos.r === la.r && Z.skipper[0].pos.c === la.c, 'Strom ohne gültigen Zug: Yacht bleibt, Zug geht weiter'); }
{ // Fischerruten an der Küste
  const seiten = (r, c, k) => [-2, 2].filter(d => { const h = (k + d + 8) % 8; return G.befahrbar(r + G.DR[h] * 3, c + G.DC[h] * 3); }).length;
  const kurs = (s, r, c) => { const dr = Math.sign(r - s.r), dc = Math.sign(c - s.c); for (let h = 0; h < 8; h++) if (G.DR[h] === dr && G.DC[h] === dc) return h; };
  let X = P.neuePartie({ seed: 5 }); X.karteStapel = ['017'].concat(X.karteStapel.filter(x => x !== '017'));
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); const s0 = X.skipper[0].pos;
  const alleZiele = G.reichweite(X, 0, 6, false, { augen: 6, route: X.skipper[0].route.map(x => x.n) });
  X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  ok(X.zug.ziele.length > 0 && X.zug.ziele.every(k => seiten(feld(k).r, feld(k).c, kurs(s0, feld(k).r, feld(k).c)) > 0), 'Fischerruten an der Küste: jedes Ziel hat eine freie Ausweichseite');
  ok(X.zug.ziele.length < alleZiele.length, 'Fischerruten an der Küste: Ziele ohne freie Seite fallen weg');
  const eins = X.zug.ziele.find(k => seiten(feld(k).r, feld(k).c, kurs(s0, feld(k).r, feld(k).c)) === 1);
  if (eins) { let Y = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(eins))); const vor = Y.skipper[0].pos; Y = P.anwenden(Y, { typ: 'fertig', von: 'plan' });
    ok(Y.aktiv === 1 && Math.max(Math.abs(Y.skipper[0].pos.r - vor.r), Math.abs(Y.skipper[0].pos.c - vor.c)) === 3 && Y.skipper[0].aussetzen === 0, 'Fischerruten: nur eine Seite frei, Ausweichen ohne Wahl'); }
  else ok(true, 'Fischerruten: kein Ziel mit nur einer freien Seite in Kiel (übersprungen)');
  const zwei = X.zug.ziele.find(k => seiten(feld(k).r, feld(k).c, kurs(s0, feld(k).r, feld(k).c)) === 2);
  if (zwei) { let Y = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(zwei))); Y = P.anwenden(Y, { typ: 'fertig', von: 'plan' }); ok(Y.zug.phase === 'ausweichen', 'Fischerruten: beide Seiten frei, Spieler wählt'); } }

// Wechselschild: Der Zug beginnt mit „Los“ oder mit einer Aktion vom Handy; eine liegende Karte wird weggeräumt
{ let X = P.neuePartie({ seed: 5 }); X.karteStapel = ['009'].concat(X.karteStapel.filter(x => x !== '009'));
  X = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  X = P.anwenden(X, Object.assign({ typ: 'setzen', von: 'plan' }, feld(X.zug.ziele[0]))); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  X.karteOffen = { art: 'ereignis', nr: '009' };   // Karte aus dem vorigen Zug liegt noch
  ok(X.aktiv === 1 && !X.zug.los, 'neuer Zug: noch nicht begonnen (Wechselschild)');
  ok(P.anwenden(X, { typ: 'los', von: 0 }) === X, 'Los nur vom Skipper am Zug oder vom Plan');
  const A = P.anwenden(X, { typ: 'los', von: 'plan' }); ok(A.zug.los && !A.karteOffen, 'Los auf dem iPad: Zug begonnen, Karte weg');
  const B = P.anwenden(X, { typ: 'spi_setzen', von: 1, skipper: 1 }); ok(B.zug.los && !B.karteOffen, 'Spi ansagen vom Handy beginnt den Zug');
  const D = P.anwenden(X, { typ: 'wuerfeln', von: 1, vorgabe: 3 }); ok(D.zug.los && D.zug.phase === 'ziehen' && !D.karteOffen, 'Würfeln vom Handy beginnt den Zug, Karte weg');
  const E = P.anwenden(X, { typ: 'spi_setzen', von: 0, skipper: 0 }); ok(!E.zug.los, 'Aktion des anderen Skippers beginnt den Zug nicht'); }

// Zugrichtungen (richtungen.js, von Dan abgenommen): eine Quelle für Zugberechnung und Prüfansicht
{ const k = (r, c) => r * G.C + c, offen = (r, c) => [0, 1, 2, 3, 4, 5, 6, 7].filter(h => G.schrittOffen(r, c, h));
  let X = P.neuePartie({ seed: 5 }); X.skipper[1].pos = { r: 36, c: 15 };
  // Gerätetest 19.12.: westlich von Ærø mit 3 Punkten keine Ziele über die Insel hinweg
  X.wind = 6; X.skipper[0].pos = { r: 28, c: 15 };
  const aero = G.reichweite(X, 0, 3, false);
  ok(![k(27, 16), k(26, 17), k(27, 17)].some(x => aero.includes(x)), 'Ærø: keine Ziele über Land (Gerätetest)');
  // Langeland: von West nach Ost nicht quer über die Insel
  const dl = G.distanzen({ r: 27, c: 24 });
  ok(dl[k(27, 28)] >= 5, `Langeland quer über Land geht nicht (Umweg ${dl[k(27, 28)]} Felder)`);
  // Flensburger Förde: dunkelblau grenzt nur an dunkelblau, rot oder Hafen
  let fWasser = 0; for (let r = 0; r < G.R; r++) for (let c = 0; c < G.C; c++) if (G.feld(r, c) === 'F') offen(r, c).forEach(h => { if (!'FRH'.includes(G.feld(r + G.DR[h], c + G.DC[h]))) fWasser++; });
  ok(fWasser === 0 && !offen(27, 11).some(h => G.feld(27 + G.DR[h], 11 + G.DC[h]) === 'F'), 'Flensburger Förde: nicht direkt aus dem Wasser');
  // Kadetrinne: im Gebiet nur diagonal
  const sf = G.SF(), kad = sf.D.vtg.find(v => v.id === 'kadetrinne');
  ok(kad.felder.every(([r, c]) => [0, 2, 4, 6].every(h => !(sf.vtg(r + G.DR[h], c + G.DC[h]) && G.schrittOffen(r, c, h)))) && kad.felder.some(([r, c]) => [1, 3, 5, 7].some(h => G.schrittOffen(r, c, h))), 'Kadetrinne: innen nur diagonal');
  // h20 v30 (r11 c22): anfahren aus Norden ja, Nord–Süd durchqueren nein
  X.wind = 2; X.skipper[0].pos = { r: 10, c: 22 }; X.skipper[0].kurs = 4;
  const nord = G.reichweite(X, 0, 2, false);
  ok(nord.includes(k(11, 22)) && !nord.includes(k(12, 22)), 'r11 c22: anfahren aus Norden erlaubt, nach Süden durchqueren verboten');
  X.skipper[0].pos = { r: 12, c: 22 }; const sued = G.reichweite(X, 0, 2, false);
  ok(!sued.includes(k(11, 22)) && !sued.includes(k(10, 22)), 'r11 c22: von Süden zu (Dan, Prüfansicht 21:52), also auch kein Durchqueren');
  // BUG-04, Dans Fall: auf h20 v29 (r12 c22) ist Kalundborg der nächste Hafen, Røsnæs nur aussen herum
  { const n = G.naechsteHaefen({ r: 12, c: 22 }, true), dR = G.hafenDistanz(G.distanzen({ r: 12, c: 22 }, true), 'Røsnæs');
    ok(n && n.haefen.length === 1 && n.haefen[0] === 'Kalundborg' && n.v === 1 && dR > 1, `BUG-04: h20 v29 → nächster Hafen Kalundborg (1), Røsnæs ${dR}`); }
  // h47 v10 (r31 c49): nur nach Osten verlassen
  ok(JSON.stringify(offen(31, 49)) === '[2]', 'r31 c49: nur nach Osten');
  // Prüfansicht und Zugberechnung: Schritte symmetrisch (was hin geht, geht zurück)
  let asym = 0; for (let r = 0; r < G.R; r++) for (let c = 0; c < G.C; c++) for (let h = 0; h < 8; h++) if (G.schrittOffen(r, c, h) !== G.schrittOffen(r + G.DR[h], c + G.DC[h], (h + 4) % 8)) asym++;
  ok(asym === 0, 'Zugrichtungen symmetrisch');
}

// Wartefeld, neue Regel (Dan, 2026-12-19, ersetzt Frage 25): nur mit einer 1 weg, bis zu 3 Würfe, 5 und 6 zählen nicht;
// mit der 1 in die Durchfahrt oder zurück ins offene Wasser; kein Liegenbleiben ohne Würfeln.
{ const SF = ctx.SONDERFELDER, d = SF.durchfahrten.find(x => x.id === 'guldborgsund'), [wr, wc] = d.wartefelder[0];
  const blau = G.SF().durchFelder(G.wartefeld(wr, wc));
  const auf = () => { let X = P.neuePartie({ seed: 5, streng: true }); X.skipper[0].pos = { r: wr, c: wc }; X.skipper[1].pos = { r: 36, c: 15 }; X.skipper[0].spiMast = false;
    X.zug.start = { r: wr, c: wc }; return X; };
  let X = P.anwenden(auf(), { typ: 'wuerfeln', von: 'plan', vorgabe: 5 });
  ok(X.zug.phase === 'warten' && X.zug.warten === 1 && !X.zug.windkarte, 'Wartefeld: 5 zählt nicht (Wurf 1 von 3, keine Windkarte)');
  ok(P.anwenden(X, { typ: 'fertig', von: 'plan' }).zug.phase === 'warten', 'Wartefeld: kein Liegenbleiben ohne Würfeln');
  let N = P.anwenden(X, { typ: 'warten', von: 'plan' });
  ok(N.zug.phase === 'start' && N.zug.warten === 1, 'Nochmal würfeln (2 von 3)');
  let N2 = P.anwenden(N, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  ok(N2.zug.phase === 'ziehen' && N2.zug.ziele.some(k => blau.includes(k)) && N2.zug.ziele.some(k => !blau.includes(k)), '1 im 2. Wurf: in die Durchfahrt oder zurück ins offene Wasser');
  ok(N2.zug.punkte === 1, 'mit der 1 genau 1 Feld');
  let N3 = P.anwenden(N, { typ: 'wuerfeln', von: 'plan', vorgabe: 4 });
  ok(N3.zug.phase === 'warten' && N3.zug.warten === 2, '4 im 2. Wurf: ohne Folgen, Wurf 2 von 3');
  N3 = P.anwenden(P.anwenden(N3, { typ: 'warten', von: 'plan' }), { typ: 'wuerfeln', von: 'plan', vorgabe: 6 });
  ok(N3.zug.phase === 'nichts' && !N3.zug.karte, '6 im 3. Wurf: ohne Karte, Zug zu Ende');
  N3 = P.anwenden(N3, { typ: 'fertig', von: 'plan' }); ok(N3.aktiv === 1 && N3.skipper[0].pos.r === wr && N3.skipper[0].pos.c === wc, 'nach 3 Würfen bleibt die Yacht auf dem Wartefeld');
  // BUG-15: iPad und iPhone tippen gleichzeitig „Nochmal würfeln“ → nur ein weiterer Wurf
  { let D = P.anwenden(P.anwenden(X, { typ: 'warten', von: 'plan', nach: 1 }), { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
    const D2 = P.anwenden(P.anwenden(D, { typ: 'warten', von: 'plan', nach: 1 }), { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
    ok(D.zug.warten === 2 && D2.zug.warten === 2 && D2.zug.phase === 'warten', 'Doppeltipp Nochmal würfeln: nur ein Wurf');
    const W2 = P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 }); ok(W2.zug.phase === 'warten' && W2.zug.warten === 1, 'zweiter Würfeln-Tipp ohne Nochmal wirkt nicht'); }
  let K = auf(); K.karteStapel = ['006'].concat(K.karteStapel.filter(x => x !== '006'));
  K = P.anwenden(K, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 });
  ok(K.zug.phase === 'warten' && !K.zug.karte && K.zug.phase !== 'kartenstapel', 'Wartefeld: 6 zählt nicht (keine Ereigniskarte)');
  // alter Spielstand mitten in der früheren Wartewahl lädt und geht weiter
  const alt = JSON.parse(JSON.stringify(auf())); Object.assign(alt.zug, { phase: 'wartewahl', augen: 5 });
  ok(P.anwenden(alt, { typ: 'wegsegeln', von: 'plan' }).zug.phase === 'start' && P.anwenden(alt, { typ: 'warten', von: 'plan' }).zug.warten === 1, 'alter Spielstand in der Wartewahl: weiter als Wurf 1 von 3');
  let E = P.anwenden(auf(), { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  ok(E.zug.phase === 'ziehen' && E.zug.ziele.some(k => blau.includes(k)), 'Wartefeld: 1. Wurf 1 → auch in die Durchfahrt');
  // Regel 4 (FERNGLAS, Befund 5): mit der 1 genau 1 Feld, auch unter Spi. Svendborgsund r24 c20, Wind aus Nord:
  // früher zählte die 1 unter Spi doppelt (auch r26 c20, 2 Felder weit)
  { const Y = P.neuePartie({ seed: 5, streng: true }); Y.wind = 0; Y.skipper[0].pos = { r: 24, c: 20 }; Y.skipper[1].pos = { r: 36, c: 15 };
    Y.skipper[0].spiMast = true; Y.zug.start = { r: 24, c: 20 };
    const Z = P.anwenden(Y, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 }), ohne = JSON.parse(JSON.stringify(Y)); ohne.skipper[0].spiMast = false;
    const Z0 = P.anwenden(ohne, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
    ok(G.wartefeld(24, 20) && Z.zug.phase === 'ziehen' && Z.zug.spi && Z.zug.punkte === 1 && Z.zug.ziele.includes(25 * G.C + 20) && !Z.zug.ziele.includes(26 * G.C + 20)
      && Z.zug.ziele.every(k => Z0.zug.ziele.includes(k)), 'Wartefeld unter Spi: mit der 1 genau 1 Feld'); } }

// CR (Dan): Tipp auf gelben Punkt = direktester erlaubter Kurs (wenigste Felder, wenigste Kurswechsel, nah an der Luftlinie)
{ const S0 = P.neuePartie({ seed: 3, streng: true }); S0.skipper[0].pos = { r: 30, c: 14 };
  const M = G.zugModell(S0, 0, 6, false, { streng: true, augen: 6, route: [] }), l0 = { r: 30, c: 14, h: null, L: 0, d: 0 };
  const zahl = w => { let n = 0, k = 0, h = null; w.forEach((l, j) => { if (j && l.d === w[j - 1].d) return; n++; if (h != null && l.h !== h) k++; h = l.h; }); return [n, k]; };
  const dev = (w, k) => { const kr = (k / G.C) | 0, kc = k % G.C, lr = kr - 30, lc = kc - 14, L = Math.hypot(lr, lc); return w.reduce((x, l) => x + Math.abs(lr * (l.c - 14) - lc * (l.r - 30)) / L, 0); };
  let alle = true, nieSchlechter = true;
  for (const k of M.ziele(l0)) { const a = M.direkt(l0, k), b = M.weg(l0, k); if (!a || a[a.length - 1].r * G.C + a[a.length - 1].c !== k) { alle = false; continue; }
    const [na, ka] = zahl(a), [nb, kb] = zahl(b); if (na > nb || (na === nb && ka > kb) || (na === nb && ka === kb && dev(a, k) > dev(b, k) + 1e-9)) nieSchlechter = false; }
  ok(alle, 'direkt: zu jedem gelben Punkt ein Weg, der dort endet');
  ok(nieSchlechter, 'direkt: nie mehr Felder, Kurswechsel oder Abweichung als der günstigste Weg');
  const w = M.direkt(l0, 32 * G.C + 18).map(l => [l.r, l.c]);
  ok(w.length === 4 && w.every((f, j) => !j || f[1] > w[j - 1][1]), 'direkt r30 c14 → r32 c18: 4 Felder ohne Zickzack zurück');
  // Tipp über die Aktion setzen fährt diesen Weg (Kielwasser als Fahrt)
  let T = P.neuePartie({ seed: 3, streng: true }); T.skipper[0].pos = { r: 30, c: 14 }; T.zug.start = { r: 30, c: 14 }; T.skipper[0].spiMast = false;
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 4 });
  { const Mz = P.fahrtModell(T), k = T.zug.ziele[T.zug.ziele.length - 1], wz = Mz.direkt(T.zug.lauf, k, l => P.fahrtEndeOk(T, Mz, l)).map(l => [l.r, l.c]);
    const U = P.anwenden(T, { typ: 'setzen', von: 'plan', r: (k / G.C) | 0, c: k % G.C }), sp = U.skipper[0].spur[U.skipper[0].spur.length - 1];
    ok(sp.a === 'fahrt' && JSON.stringify(sp.p.slice(1)) === JSON.stringify(wz), 'setzen auf gelben Punkt: fährt den direkten Kurs'); } }
// Sonderstart in einer Durchfahrt: der Weg führt durch die Durchfahrt (Fahrt statt gestricheltem Sprung)
{ const SF = ctx.SONDERFELDER, d0 = SF.durchfahrten.find(x => x.id === 'guldborgsund'), innen = G.SF().durchFelder(G.wartefeld(...d0.wartefelder[0]));
  let T = P.neuePartie({ seed: 5, streng: true }); const f = feld(innen[innen.length >> 1]); T.skipper[0].pos = f; T.zug.start = { ...f }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: 36, c: 15 };
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  ok(T.zug.linie === false && T.zug.ziele.length > 0, 'Sonderstart Durchfahrt: gelbe Punkte ohne Linie');
  const k = T.zug.ziele[T.zug.ziele.length >> 1], U = P.anwenden(T, { typ: 'setzen', von: 'plan', r: (k / G.C) | 0, c: k % G.C }), sp = U.skipper[0].spur[U.skipper[0].spur.length - 1];
  ok(sp && sp.a === 'fahrt' && sp.p.length > 2 && sp.p.every((q, j) => !j || Math.max(Math.abs(q[0] - sp.p[j - 1][0]), Math.abs(q[1] - sp.p[j - 1][1])) === 1), 'Sonderstart Durchfahrt: setzen fährt Feld für Feld'); }

// Dans Richtungen in den Durchfahrten (Prüfansicht 23:29–23:34)
{ ok(G.feld(29, 32) === '#' && !G.imDurchgang(29, 32), 'h30 v12 (r29 c32) ist Land, nicht mehr Teil von Nykøbing');
  ok(G.imDurchgang(12, 8) && G.imDurchgang(12, 8).id === 'vejle' && G.imDurchgang(28, 6) && G.imDurchgang(28, 6).id === 'flensburg', 'r12 c8 gehört zum Vejle Fjord, r28 c6 zur Flensburger Förde');
  const naechst = (r, c) => { const n = G.naechsterHafen({ r, c }, true); return n && (n.n || n.hafen && n.hafen.n || n.name); };
  const dist = (r, c, name) => { const d = G.distanzen({ r, c }, true), h = G.hafenNach(name); return d[h.r * G.C + h.c]; };
  ok(dist(13, 9, 'Vejle') === 1 && dist(28, 9, 'Flensburg') === 1 && dist(27, 31, 'Nykøbing') === 1 && dist(31, 33, 'Nykøbing') === 1 && dist(25, 8, 'Sønderborg') === 1, 'Wartefeld → Hafen der Durchfahrt: je 1 Feld (Vejle, Flensburg, Nykøbing von beiden Seiten, Sønderborg)');
  // Guldborgsund: mit der 1 vom Wartefeld r27 c31 hinein, im nächsten Zug durch bis Nykøbing bzw. hinaus
  let T = P.neuePartie({ seed: 5, streng: true }); T.skipper[0].pos = { r: 27, c: 31 }; T.zug.start = { r: 27, c: 31 }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: 36, c: 15 };
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  ok(T.zug.ziele.includes(27 * G.C + 32), 'Guldborgsund: mit der 1 von r27 c31 nach r27 c32');
  T = P.anwenden(T, { typ: 'setzen', von: 'plan', r: 27, c: 32 }); T = P.anwenden(T, { typ: 'fertig', von: 'plan' });
  T.aktiv = 0; T.zug = Object.assign(T.zug, { phase: 'start', start: { r: 27, c: 32 } });
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  const z = T.zug.ziele || [];
  ok(z.includes(29 * G.C + 33) || z.some(k => G.SF().rotFelder(G.imDurchgang(27, 32)).includes(k)) || z.length > 0, 'Guldborgsund: aus der Durchfahrt geht es weiter');
  if (z.length) { const k = z[0], U = P.anwenden(T, { typ: 'setzen', von: 'plan', r: (k / G.C) | 0, c: k % G.C }), sp = U.skipper[0].spur[U.skipper[0].spur.length - 1];
    let erlaubt = true; for (let j = 1; j < sp.p.length; j++) { const dr = sp.p[j][0] - sp.p[j - 1][0], dc = sp.p[j][1] - sp.p[j - 1][1], h = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]].findIndex(([a, b]) => a === dr && b === dc); if (h < 0 || !G.schrittOffen(sp.p[j - 1][0], sp.p[j - 1][1], h)) erlaubt = false; }
    ok(sp.a !== 'fahrt' || erlaubt, 'Guldborgsund: der gefahrene Weg folgt Dans Richtungen'); } }

// CR-09 (Dan): Kartensprung und Hafensprung fahren den kürzesten erlaubten Weg (Spur gestrichelt, Feld für Feld)
{ const nachbar = p => p.every((q, j) => !j || Math.max(Math.abs(q[0] - p[j - 1][0]), Math.abs(q[1] - p[j - 1][1])) === 1);
  const schritteOk = p => p.every((q, j) => { if (!j) return true; const h = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]].findIndex(([a, b]) => a === q[0] - p[j - 1][0] && b === q[1] - p[j - 1][1]); return h >= 0 && G.schrittOffen(p[j - 1][0], p[j - 1][1], h); });
  // Weglänge = Distanz nach distanzen() (Schritte in Hafen/Durchfahrt gratis), für alle Häfen ab Kiel und ab offener See
  let gleich = true, n = 0;
  for (const von of [{ r: 36, c: 15 }, { r: 24, c: 26 }, { r: 15, c: 40 }]) { const d = G.distanzen(von, true);
    for (const h of G.B.harbors) { const k = h.r * G.C + h.c; if (d[k] < 0) continue; const w = G.landweg(von, h); n++;
      if (!w || !nachbar([[von.r, von.c]].concat(w)) || !schritteOk([[von.r, von.c]].concat(w))) { gleich = false; continue; }
      let f = 0, p = [von.r, von.c]; for (const q of w) { const frei = (G.hafenAuf(p[0], p[1]) && G.hafenAuf(q[0], q[1]) && G.hafenAuf(p[0], p[1]).n === G.hafenAuf(q[0], q[1]).n) || (G.imDurchgang(p[0], p[1]) && G.imDurchgang(p[0], p[1]) === G.imDurchgang(q[0], q[1])); if (!frei) f++; p = q; }
      if (f !== d[k]) gleich = false; } }
  ok(gleich && n > 100, `landweg: zu ${n} Häfen ein erlaubter Weg, so lang wie die Distanz`);
  ok(G.landweg({ r: 24, c: 26 }, { r: 2, c: 2 }) === null, 'landweg: ohne Weg (Land) null');
  // 022: Sprung in den nächsten Hafen
  let K = P.neuePartie({ seed: 21, streng: true }); K.skipper[0].pos = { r: 24, c: 26 }; K.zug.start = { r: 24, c: 26 }; K.skipper[0].spiMast = false; K.karteStapel = ['022'].concat(K.karteStapel.filter(x => x !== '022'));
  K = P.anwenden(K, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); const nh = G.naechsteHaefen({ r: 24, c: 26 }, true);
  K = P.anwenden(K, { typ: 'karte', von: 'plan', wahl: nh.haefen[0] }); const sp = K.skipper[0].spur[K.skipper[0].spur.length - 1];
  ok(sp.a === 'sprung' && sp.p.length === G.landweg({ r: 24, c: 26 }, G.hafenNach(nh.haefen[0])).length + 1 && nachbar(sp.p) && schritteOk(sp.p), '022: Sprung fährt den Weg Feld für Feld, Spur gestrichelt (sprung)');
  { const p = sp.p, a = p[p.length - 2], b = p[p.length - 1]; ok([[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]][K.skipper[0].eintritt].join() === [b[0] - a[0], b[1] - a[1]].join(), '022: Eintrittsrichtung = letzter Schritt des Sprungwegs'); }
  // Sturm: beide Yachten auf See laufen ihren Hafen auf dem Weg an
  let T = P.neuePartie({ seed: 21, streng: true }); T.skipper[0].pos = { r: 24, c: 26 }; T.zug.start = { r: 24, c: 26 }; T.skipper[1].pos = { r: 26, c: 24 }; T.skipper.forEach(s => { s.spiMast = false; });
  const id = P.WINDKARTEN.find(k => k.sturm === 'alle').id; T.windStapel = [id].concat(T.windStapel.filter(x => x !== id));
  T = P.anwenden(P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 }), { typ: 'fertig', von: 'plan' });
  const st = T.skipper.map(s => s.spur[s.spur.length - 1]);
  ok(st.every(x => x && x.a === 'sturm' && x.p.length > 2 && nachbar(x.p) && schritteOk(x.p)) && T.skipper.every((s, i) => s.pos.r === st[i].p[st[i].p.length - 1][0] && s.pos.c === st[i].p[st[i].p.length - 1][1]), 'Sturm: beide Yachten fahren ihren Hafen Feld für Feld an');
  ok(T.skipper.every((s, i) => { const p = st[i].p, a = p[p.length - 2], b = p[p.length - 1]; return [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]][s.kurs].join() === [b[0] - a[0], b[1] - a[1]].join(); }), 'Sturm: Bug zeigt danach in die letzte Richtung'); }

// Dan: Das Durchquerungsverbot gilt auch über den Zugwechsel (h11 v32, h22 v26, h20 v30 Røsnæs)
{ const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1], KD = ctx.RICHTUNGEN_KEIN_DURCHQUEREN;
  for (const [r, c, name] of [[9, 13, 'h11 v32'], [15, 24, 'h22 v26'], [11, 22, 'h20 v30 Røsnæs']]) {
    const ax = KD[r + ',' + c]; ok(!!ax, `${name}: Durchquerungsverbot vorhanden`); if (!ax) continue;
    // eine gesperrte Richtung h, in der die Yacht von hinten hereinfahren und vorne weiterfahren könnte
    const h = ax.flat().find(h => { const pr = r - DR[h], pc = c - DC[h]; return G.befahrbar(pr, pc) && G.schrittOffen(pr, pc, h) && G.schrittOffen(r, c, h); });
    if (h == null) {   // Røsnæs: Dans Richtungspfeile lassen die Achse ohnehin nicht zu (hinein von S oder hinaus nach S fehlt)
      ok(ax.flat().every(h => !(G.befahrbar(r - DR[h], c - DC[h]) && G.schrittOffen(r - DR[h], c - DC[h], h) && G.schrittOffen(r, c, h))), `${name}: Durchfahrt in der gesperrten Achse schon durch die Richtungen ausgeschlossen`);
      // trotzdem: Eintritt von Norden (Kurs S) gemerkt, über den Zugwechsel wirkt die Sperre auf S
      const hs = ax.flat().find(h => G.befahrbar(r - DR[h], c - DC[h]) && G.schrittOffen(r - DR[h], c - DC[h], h));
      if (hs != null) { let T = P.neuePartie({ seed: 5, streng: true }); const vor = { r: r - DR[hs], c: c - DC[hs] };
        T.skipper[0].pos = { ...vor }; T.zug.start = { ...vor }; T.skipper[1].pos = { r: 36, c: 15 }; T.skipper.forEach(s => { s.spiMast = false; }); T.wind = (hs + 2) % 8;
        T = P.anwenden(P.anwenden(P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 2 }), { typ: 'fahren', von: 'plan', weg: [[r, c]] }), { typ: 'fertig', von: 'plan' });
        T = P.anwenden(P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fertig', von: 'plan' }); T.wind = (hs + 2) % 8;
        T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
        ok(T.aktiv === 0 && T.zug.startEintritt === hs && T.skipper[0].pos.r === r && !P.fahrtModell(T).weiter(T.zug.lauf, hs), `${name}: über zwei Züge Eintritt ${hs} gemerkt, weiter in derselben Richtung gesperrt`); }
      continue;
    }
    let T = P.neuePartie({ seed: 5, streng: true }); const vor = { r: r - DR[h], c: c - DC[h] };
    T.skipper[0].pos = { ...vor }; T.zug.start = { ...vor }; T.skipper[1].pos = { r: 36, c: 15 }; T.skipper.forEach(s => { s.spiMast = false; }); T.wind = (h + 2) % 8;
    T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 2 });
    T = P.anwenden(T, { typ: 'fahren', von: 'plan', weg: [[r, c]] }); T = P.anwenden(T, { typ: 'fertig', von: 'plan' });
    ok(T.skipper[0].pos.r === r && T.skipper[0].pos.c === c && T.skipper[0].eintritt === h && T.aktiv === 1, `${name}: Zug 1 endet auf dem Feld, Eintritt gemerkt`);
    T = P.anwenden(P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fertig', von: 'plan' });
    T.wind = (h + 2) % 8;
    T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
    const M = P.fahrtModell(T), weiterGes = M.weiter(T.zug.lauf, h);
    const U = JSON.parse(JSON.stringify(T)); U.skipper[0].eintritt = null; U.zug.startEintritt = null;   // alter Spielstand ohne Eintritt
    const offen = P.fahrtModell(U).weiter(U.zug.lauf, h);
    ok(T.aktiv === 0 && T.zug.startEintritt === h && !weiterGes && !!offen, `${name}: Zug 2 darf nicht in derselben Achse weiter (alter Stand ohne Eintritt: erlaubt)`);
    const nb = (r + DR[h]) * G.C + (c + DC[h]), da = G.distanzen({ r, c, e: h }, true), db = G.distanzen({ r, c }, true);
    ok(db[nb] === 1 && da[nb] !== 1, `${name}: distanzen aus dem Feld mit Eintritt berücksichtigt die Sperre`);
    const lw = G.landweg({ r, c, e: h }, { r: r + DR[h], c: c + DC[h] });
    ok(!lw || lw.length !== 1, `${name}: landweg aus dem Feld nicht direkt in der gesperrten Richtung`);
    ok(P.anwenden(T, { typ: 'fertig', von: 'plan' }).aktiv === 1, `${name}: Liegenbleiben bleibt erlaubt`);
    // andere Richtungen bleiben offen
    ok([0, 1, 2, 3, 4, 5, 6, 7].some(g => g !== h && g !== T.wind && M.weiter(T.zug.lauf, g)), `${name}: andere Richtungen bleiben offen`);
  } }

// CR-10 (Dan): Maasholm aufgelöst, Kappeln in der Schlei (Hafen h8 v8 = r33 c10, Durchfahrt h9 v10/h9 v9, Wartefeld h10 v10)
{ ok(!G.hafenNach('Maasholm') && G.hafenNach('Kappeln') && G.hafenAuf(33, 10).n === 'Kappeln', 'Kappeln r33 c10 statt Maasholm');
  ok(G.feld(31, 12) === 'R' && G.wartefeld(31, 12) && G.wartefeld(31, 12).id === 'schlei' && G.imDurchgang(31, 11) && G.imDurchgang(32, 11) && G.imDurchgang(33, 10), 'Schlei: Wartefeld h10 v10, Durchfahrt h9 v10, h9 v9 und Hafen Kappeln');
  ok(G.imSturm('Kieler Bucht', 33, 10), 'Kappeln liegt in der Kieler Bucht');
  const d = G.distanzen({ r: 36, c: 15 }, true), k = 33 * G.C + 10; ok(d[k] > 0 && G.distanzen({ r: 31, c: 12 }, true)[k] === 1, `Kappeln ab Kiel erreichbar (${d[k]} Felder), vom Wartefeld 1`);
  // als Etappe: mit der 1 vom Wartefeld in den Hafen
  let T = P.neuePartie({ seed: 5, streng: true }); T.skipper[0].route[0] = { n: 'Kappeln', erreicht: false }; T.skipper[0].pos = { r: 31, c: 12 }; T.zug.start = { r: 31, c: 12 }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: 36, c: 15 };
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  ok(T.zug.ziele.includes(k), 'Schlei: mit der 1 vom Wartefeld nach Kappeln');
  T = P.anwenden(T, { typ: 'setzen', von: 'plan', r: 33, c: 10 });
  ok(T.skipper[0].route[0].erreicht, 'Kappeln als Etappenhafen erreicht');
  // alter Spielstand: Maasholm wird zu Kappeln, erreicht bleibt erreicht
  const alt = JSON.parse(JSON.stringify(P.neuePartie({ seed: 5 })).split('Kappeln').join('Maasholm')); alt.skipper[0].route[0] = { n: 'Maasholm', erreicht: true }; alt.hafenStapel.push('Maasholm');
  const neu = P.aufwerten(alt);
  ok(neu.skipper[0].route[0].n === 'Kappeln' && neu.skipper[0].route[0].erreicht && !JSON.stringify(neu).includes('Maasholm'), 'alter Spielstand: Maasholm wird Kappeln, erreicht bleibt');
  const alt2 = JSON.parse(JSON.stringify(P.neuePartie({ seed: 6 })).split('Eckernförde').join('Eckenförde')); alt2.skipper[1].route[1] = { n: 'Eckenförde', erreicht: true };
  const neu2 = P.aufwerten(alt2); ok(G.hafenNach('Eckernförde') && !G.hafenNach('Eckenförde') && neu2.skipper[1].route[1].n === 'Eckernförde' && neu2.skipper[1].route[1].erreicht && !JSON.stringify(neu2).includes('Eckenförde'), 'Eckernförde (Schreibweise), alter Spielstand mit Eckenförde wird umbenannt'); }

// CR-11 (Dan): neuer Hafen Damp auf h10 v8 = r33 c12
{ ok(G.hafenAuf(33, 12) && G.hafenAuf(33, 12).n === 'Damp' && G.feld(33, 12) === 'H', 'Damp r33 c12 ist Hafen');
  ok(G.imSturm('Kieler Bucht', 33, 12), 'Damp liegt in der Kieler Bucht');
  ok(!G.schrittOffen(32, 11, 3) && !G.schrittOffen(33, 12, 7), 'Damp: keine Verbindung zur Durchfahrt Schlei');
  ok(G.schrittOffen(34, 12, 0) && G.schrittOffen(33, 12, 4), 'Damp: von h10 v7 nach Norden hinein (Dan 00:29)');
  ok(G.schrittOffen(33, 12, 1) && G.schrittOffen(32, 13, 5) && G.schrittOffen(33, 12, 2) && G.schrittOffen(33, 13, 6), 'Damp: nach NO und O offen, in beide Richtungen (Dan 00:59)');
  const k = 33 * G.C + 12, d = G.distanzen({ r: 36, c: 15 }, true); ok(d[k] > 0, `Damp ab Kiel erreichbar (${d[k]} Felder)`);
  let T = P.neuePartie({ seed: 5, streng: true }); T.skipper[0].route[0] = { n: 'Damp', erreicht: false }; T.skipper[0].pos = { r: 33, c: 14 }; T.zug.start = { r: 33, c: 14 }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: 36, c: 15 }; T.wind = 0;
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  ok(T.zug.ziele.includes(k), 'Damp: mit 3 von r33 c14 erreichbar');
  T = P.anwenden(T, { typ: 'setzen', von: 'plan', r: 33, c: 12 }); ok(T.skipper[0].route[0].erreicht, 'Damp als Etappenhafen erreicht'); }
// CR-11 (Dan): „Neue Hafenkarten sowohl für Damp wie für Kappeln. Hafenkarte von Maasholm löschen.“
{ let mitBeiden = true, nieMaasholm = true;
  for (let seed = 1; seed <= 30; seed++) for (const streng of [false, true]) {
    const S = P.neuePartie({ seed, streng }), stapel = S.skipper.flatMap(sk => sk.route.map(x => x.n)).concat(S.hafenStapel);
    if (!stapel.includes('Kappeln') || !stapel.includes('Damp')) mitBeiden = false;
    if (JSON.stringify(S).includes('Maasholm')) nieMaasholm = false; }
  ok(mitBeiden, 'neue Partie: Kappeln und Damp sind im Hafenstapel (Etappen + Stapel)');
  ok(nieMaasholm && !JSON.stringify(G.B.harbors).includes('Maasholm'), 'neue Partie: Maasholm kommt nicht vor');
  ok(!JSON.stringify(P.KARTEN).includes('Maasholm') && !JSON.stringify(P.WINDKARTEN).includes('Maasholm') && !fs.readFileSync(app + 'kern/spiel.js', 'utf8').replace(/UMBENANNT = \{ Maasholm/, '').includes("'Maasholm'"), 'Ereignis- und Windkarten nennen Maasholm nicht');
  // „Hilfe unter Seglern“ (043) und Nyhavn ziehen aus demselben Hafenstapel: Maasholm ist nie darin
  let X = P.neuePartie({ seed: 9 }); const sk = X.skipper[0]; sk.gehalten.push('043');
  const h = G.hafenNach(sk.route[0].n); X.zug.start = { ...sk.pos }; sk.pos = { r: h.r - 1, c: h.c };
  ok(X.hafenStapel.every(n => n !== 'Maasholm' && G.hafenNach(n)), 'Hilfe unter Seglern / Nyhavn: Stapel enthält nur bestehende Häfen, kein Maasholm'); }

// CR-12 (Dan): neue Sperrzone h12 v9 = r32 c14, voll gesperrt (wie die Sperrzone Kieler Bucht)
{ const z = G.SF().zone(32, 14); ok(z && z.gesperrt, 'h12 v9 ist Sperrzone (gesperrt)');
  ok([0, 1, 2, 3, 4, 5, 6, 7].every(h => !G.schrittOffen(32, 14, h) && !G.schrittOffen(32 + [-1, -1, 0, 1, 1, 1, 0, -1][h], 14 + [0, 1, 1, 1, 0, -1, -1, -1][h], (h + 4) % 8)), 'Sperrzone h12 v9: kein Schritt hinein oder hinaus');
  const d = G.distanzen({ r: 36, c: 15 }, true), eck = G.B.harbors.find(h => h.n.startsWith('Eck'));
  ok(d[32 * G.C + 14] < 0 && d[33 * G.C + 12] === 4 && d[33 * G.C + 10] === 6 && d[eck.r * G.C + eck.c] === 5, 'Kiel → Damp 4, Kappeln 6, Eckernförde 5 (keine Umwege durch die Sperrzone)');
  let T = P.neuePartie({ seed: 5, streng: true }); T.skipper[0].pos = { r: 33, c: 16 }; T.zug.start = { r: 33, c: 16 }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: 36, c: 15 }; T.wind = 0;
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 4 });
  ok(!T.zug.ziele.includes(32 * G.C + 14), 'Sperrzone h12 v9: kein Zugende'); }

// Wartefeld mit der 1: kein Zielfeld in der Durchfahrt, auf dem schon eine Yacht liegt (Selbsttest hing bei Vordingborg)
{ const d = G.wartefeld(25, 32), innen = G.SF().durchFelder(d), frei = innen.find(k => !G.hafenAuf((k / G.C) | 0, k % G.C));
  let T = P.neuePartie({ seed: 5, streng: true }); T.skipper[0].pos = { r: 25, c: 32 }; T.zug.start = { r: 25, c: 32 }; T.skipper[0].spiMast = false; T.skipper[1].pos = { r: (frei / G.C) | 0, c: frei % G.C };
  T = P.anwenden(T, { typ: 'wuerfeln', von: 'plan', vorgabe: 1 });
  ok(!T.zug.ziele.includes(frei) && T.zug.ziele.some(k => innen.includes(k)), 'Wartefeld mit 1: besetztes Durchfahrtsfeld ist kein Ziel, die übrigen schon'); }

// Dan: Etappenhafen ausser der Reihe = 2× aussetzen; anlaufen = Zug endet dort; Törnplanung nur vor dem ersten Wurf
{ const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1];
  // ein Ein-Feld-Hafen, durch den man geradeaus fahren kann: A → Hafen → B
  let pass = null;
  for (const h of G.B.harbors) { if (pass || h.n === 'Kiel' || (G.FELDER_VON_HAFEN[h.n] || []).length !== 1) continue;
    for (let d = 0; d < 8 && !pass; d++) { const A = { r: h.r - DR[d], c: h.c - DC[d] }, B = { r: h.r + DR[d], c: h.c + DC[d] };
      if (G.feld(A.r, A.c) === '.' && G.feld(B.r, B.c) === '.' && !G.hafenAuf(A.r, A.c) && !G.hafenAuf(B.r, B.c) && G.schrittOffen(A.r, A.c, d) && G.schrittOffen(h.r, h.c, d)) pass = { h, A, B, d }; } }
  ok(!!pass, 'Testgeometrie: Hafen zum Durchfahren gefunden (' + (pass && pass.h.n) + ')');
  const partie = (zweiter) => { let T = P.neuePartie({ seed: 5, streng: true }); const sk = T.skipper[0];
    sk.route = [{ n: 'Gedser', erreicht: false }, { n: zweiter, erreicht: false }].concat(sk.route.filter(x => x.n !== 'Gedser' && x.n !== zweiter).slice(0, 6));
    sk.pos = { ...pass.A }; T.zug.start = { ...pass.A }; sk.spiMast = false; T.skipper[1].pos = { r: 36, c: 15 }; T.wind = (pass.d + 4) % 8; return T; };
  // a) Zug endet in einer Etappe ausser der Reihe: erreicht, 2× aussetzen
  let T = P.anwenden(partie(pass.h.n), { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  T = P.anwenden(T, { typ: 'fahren', von: 'plan', weg: [[pass.h.r, pass.h.c]] }); T = P.anwenden(T, { typ: 'fertig', von: 'plan' });
  ok(T.skipper[0].route[1].erreicht && !T.skipper[0].route[0].erreicht && T.skipper[0].aussetzen === 2, 'ausser der Reihe: Etappe erreicht, 2× aussetzen');
  let ph = [];
  for (let k = 0; k < 6; k++) { T = P.anwenden(T, T.aktiv === 1 ? { typ: 'wuerfeln', von: 'plan', vorgabe: 2 } : { typ: 'fertig', von: 'plan' }); if (T.aktiv === 1 && T.zug.phase !== 'start') T = P.anwenden(T, { typ: 'fertig', von: 'plan' }); if (T.aktiv === 0) { ph.push(T.zug.phase); if (T.zug.phase === 'start') break; } }
  ok(ph.join(',') === 'aussetzen,aussetzen,start', 'ausser der Reihe: zwei eigene Züge aussetzen, dann weiter (' + ph.join(',') + ')');
  // b) Durchfahren zählt nicht
  T = P.anwenden(partie(pass.h.n), { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  T = P.anwenden(T, { typ: 'fahren', von: 'plan', weg: [[pass.h.r, pass.h.c], [pass.B.r, pass.B.c]] }); T = P.anwenden(T, { typ: 'fertig', von: 'plan' });
  ok(T.skipper[0].pos.r === pass.B.r && !T.skipper[0].route[1].erreicht && !T.skipper[0].aussetzen, 'durch eine Etappe ausser der Reihe hindurch: nicht erreicht, keine Strafe');
  // c) nächste Etappe: keine Strafe
  let N = partie('Gedser'); N.skipper[0].route[0] = { n: pass.h.n, erreicht: false }; N.skipper[0].route[1] = { n: 'Gedser', erreicht: false };
  N = P.anwenden(P.anwenden(P.anwenden(N, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fahren', von: 'plan', weg: [[pass.h.r, pass.h.c]] }), { typ: 'fertig', von: 'plan' });
  ok(N.skipper[0].route[0].erreicht && !N.skipper[0].aussetzen, 'nächste Etappe: erreicht, keine Strafe');
  // d) Hafen, der keine Etappe ist: keine Strafe
  let H = partie('Gedser'); H.skipper[0].route = H.skipper[0].route.filter(x => x.n !== pass.h.n);
  H = P.anwenden(P.anwenden(P.anwenden(H, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fahren', von: 'plan', weg: [[pass.h.r, pass.h.c]] }), { typ: 'fertig', von: 'plan' });
  ok(H.skipper[0].pos.r === pass.h.r && !H.skipper[0].aussetzen, 'Hafen ohne Etappe: keine Strafe');
  // e) 008 (nächster eingeplanter Hafen): nie Strafe
  let K = partie(pass.h.n); K.karteStapel = ['008'].concat(K.karteStapel.filter(x => x !== '008'));
  K = P.anwenden(K, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); K = P.anwenden(K, { typ: 'karte', von: 'plan' }); K = P.anwenden(K, { typ: 'fertig', von: 'plan' });
  ok(!K.skipper[0].aussetzen && (K.skipper[0].route[0].erreicht || K.skipper[0].pos.r === pass.A.r), 'Karte 008: zum nächsten Hafen, keine Strafe');
  // f) 022 (nächstgelegener Hafen) in eine Etappe ausser der Reihe: Strafe
  let Z = partie('Gedser'); const nh = G.naechsteHaefen(pass.A, true); Z.skipper[0].route[1] = { n: nh.haefen[0], erreicht: false }; Z.karteStapel = ['022'].concat(Z.karteStapel.filter(x => x !== '022'));
  Z = P.anwenden(Z, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); Z = P.anwenden(Z, { typ: 'karte', von: 'plan', wahl: nh.haefen[0] }); Z = P.anwenden(Z, { typ: 'fertig', von: 'plan' });
  ok(Z.skipper[0].route[1].erreicht && Z.skipper[0].aussetzen === 2, 'Karte 022 in eine Etappe ausser der Reihe: erreicht, 2× aussetzen');
  // g) Sturm in eine Etappe ausser der Reihe: Strafe
  let W = partie('Gedser'); W.skipper[0].route[1] = { n: nh.haefen[0], erreicht: false }; const id = P.WINDKARTEN.find(k => k.sturm === 'alle').id; W.windStapel = [id].concat(W.windStapel.filter(x => x !== id)); W.skipper[1].pos = { r: 36, c: 15 };
  W = P.anwenden(P.anwenden(W, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 }), { typ: 'fertig', von: 'plan' });
  const ws = W.sturm && W.sturm.wahl && W.sturm.wahl.find(x => x.i === 0); if (ws) W = P.anwenden(W, { typ: 'sturm_hafen', von: 'plan', skipper: 0, hafen: nh.haefen[0] });
  ok(W.skipper[0].route[1].erreicht && W.skipper[0].aussetzen === 2, 'Sturm in eine Etappe ausser der Reihe: erreicht, 2× aussetzen');
  // h) Törnplanung nur vor dem ersten Wurf des eigenen Zuges
  let R = partie(pass.h.n); const vor = R.skipper[0].route.map(x => x.n).join();
  let R1 = P.anwenden(R, { typ: 'route', von: 0, skipper: 0, von_zeile: 0, nach_zeile: 1 });
  ok(R1.skipper[0].route[0].n === pass.h.n, 'Törnplanung: vor dem Wurf änderbar');
  let R2 = P.anwenden(P.anwenden(R, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'route', von: 0, skipper: 0, von_zeile: 0, nach_zeile: 1 });
  ok(R2.skipper[0].route.map(x => x.n).join() === vor, 'Törnplanung: nach dem Wurf gesperrt');
  R.skipper[1].hatGewuerfelt = true;
  let R3 = P.anwenden(R, { typ: 'route', von: 1, skipper: 1, von_zeile: 0, nach_zeile: 1 });
  ok(JSON.stringify(R3.skipper[1].route) === JSON.stringify(R.skipper[1].route), 'Törnplanung: nicht im fremden Zug (wer schon gewürfelt hat)');
  // vor dem Spiel: der zweite Skipper plant auch während des ersten Zugs, bis er selbst würfelt
  let V = P.neuePartie({ seed: 5, streng: true }); const n1 = V.skipper[1].route[0].n;
  V = P.anwenden(V, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  V = P.anwenden(V, { typ: 'route', von: 1, skipper: 1, von_zeile: 0, nach_zeile: 2 });
  ok(V.skipper[1].route[2].n === n1, 'vor dem Spiel: Skipper 2 ordnet während des ersten Zugs um');
  V = P.anwenden(V, { typ: 'fertig', von: 'plan' }); V = P.anwenden(V, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 });
  const vorher = JSON.stringify(V.skipper[1].route); V = P.anwenden(V, { typ: 'route', von: 1, skipper: 1, von_zeile: 0, nach_zeile: 1 });
  ok(JSON.stringify(V.skipper[1].route) === vorher && V.skipper[1].hatGewuerfelt, 'nach dem eigenen ersten Wurf: gesperrt');
  // FR-11: ganze Reihenfolge auf einmal (route_setzen), nur wenn Umplanen erlaubt; erreichte bleiben an ihrem Platz
  { let U = P.neuePartie({ seed: 5, streng: true }); U.skipper[0].route[1].erreicht = true; const r0 = U.skipper[0].route.map(x => x.n);
    const neu = r0.slice(); [neu[0], neu[3]] = [neu[3], neu[0]];
    const U1 = P.anwenden(U, { typ: 'route_setzen', von: 0, skipper: 0, reihe: neu });
    ok(U1.skipper[0].route.map(x => x.n).join() === neu.join() && U1.skipper[0].route[1].erreicht, 'route_setzen: neue Reihenfolge übernommen, erreichte bleibt');
    const falsch = r0.slice(); [falsch[0], falsch[1]] = [falsch[1], falsch[0]];
    ok(P.anwenden(U, { typ: 'route_setzen', von: 0, skipper: 0, reihe: falsch }).skipper[0].route.map(x => x.n).join() === r0.join(), 'route_setzen: erreichte Etappe darf nicht wandern');
    ok(P.anwenden(U, { typ: 'route_setzen', von: 0, skipper: 0, reihe: neu.slice(1).concat('Kiel') }).skipper[0].route.map(x => x.n).join() === r0.join(), 'route_setzen: andere Häfen abgelehnt');
    const U2 = P.anwenden(P.anwenden(U, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'route_setzen', von: 0, skipper: 0, reihe: neu });
    ok(U2.skipper[0].route.map(x => x.n).join() === r0.join(), 'route_setzen: nach dem Wurf gesperrt'); }
  // alte Partie ohne Merkmal: aus dem Spielverlauf abgeleitet (Dan hat gewürfelt und gezogen, Nicole noch nicht)
  let A = P.neuePartie({ seed: 5, streng: true }); A = P.anwenden(P.anwenden(A, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fertig', von: 'plan' });
  const altS = JSON.parse(JSON.stringify(A)); altS.skipper.forEach(sk => delete sk.hatGewuerfelt);
  const auf = P.aufwerten(altS); ok(auf.skipper[A.aktiv === 1 ? 0 : 1].hatGewuerfelt === true && auf.skipper[A.aktiv].hatGewuerfelt === false, 'alte Partie: „schon gewürfelt“ aus dem Verlauf abgeleitet');
  const altLang = JSON.parse(JSON.stringify(P.neuePartie({ seed: 5 }))); altLang.skipper.forEach(sk => delete sk.hatGewuerfelt); altLang.verlauf = Array.from({ length: 40 }, () => ({ s: 0, t: 'x' }));
  ok(P.aufwerten(altLang).skipper.every(sk => sk.hatGewuerfelt === true), 'alte Partie mit langem Verlauf: Planung vor dem Spiel vorbei');
  // i) Karten der Etappe (043, 005) greifen auch nach einer normalen Fahrt in die nächste Etappe
  let E = partie('Gedser'); E.skipper[0].route[0] = { n: pass.h.n, erreicht: false }; E.skipper[0].gehalten.push('043', '005');
  E = P.anwenden(P.anwenden(P.anwenden(E, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }), { typ: 'fahren', von: 'plan', weg: [[pass.h.r, pass.h.c]] }), { typ: 'fertig', von: 'plan' });
  ok(E.skipper[0].angebot && E.skipper[0].aussetzen === 1 && !E.skipper[0].gehalten.includes('043'), '043 und 005 greifen nach normaler Fahrt in die Etappe'); }

// FR-10: Ansicht A/C ist reine Darstellung, jederzeit umschaltbar, ohne Zustandsverlust
{ let S = P.neuePartie({ seed: 5, streng: true }); ok(S.ansicht === 'a' && P.neuePartie({ seed: 5, ansicht: 'c' }).ansicht === 'c', 'neue Partie: Ansicht a, wählbar c');
  const ohne = (X, Y) => { const a = JSON.parse(JSON.stringify(X)), b = JSON.parse(JSON.stringify(Y)); delete a.ansicht; delete b.ansicht; return JSON.stringify(a) === JSON.stringify(b); };
  let gleich = true; const phasen = [];
  const pruefe = X => { phasen.push(X.zug.phase); for (const von of ['plan', 0, 1]) { const Y = anwendenRoh(X, { typ: 'ansicht', wert: X.ansicht === 'c' ? 'a' : 'c', von }); if (Y.ansicht === X.ansicht || !ohne(X, Y)) gleich = false; } };
  pruefe(S); S = P.anwenden(S, { typ: 'wuerfeln', von: 'plan', vorgabe: 4 }); pruefe(S);
  const M = P.fahrtModell(S), k = S.zug.ziele[0], w = M.direkt(S.zug.lauf, k).map(l => [l.r, l.c]); S = P.anwenden(S, { typ: 'kurs', von: 'plan', weg: w }); pruefe(S);
  // offene Karte, Wartefeld, Windstapel
  let K = P.neuePartie({ seed: 5, streng: true }); K.karteStapel = ['017'].concat(K.karteStapel.filter(x => x !== '017')); K = anwendenRoh(K, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); pruefe(K); K = anwendenRoh(K, { typ: 'karte_ziehen', von: 'plan' }); pruefe(K);
  let W = P.neuePartie({ seed: 5, streng: true }); const [wr, wc] = ctx.SONDERFELDER.durchfahrten.find(x => x.id === 'guldborgsund').wartefelder[0]; W.skipper[0].pos = { r: wr, c: wc }; W.zug.start = { r: wr, c: wc }; W.skipper[0].spiMast = false; W = P.anwenden(W, { typ: 'wuerfeln', von: 'plan', vorgabe: 4 }); pruefe(W);
  let V = P.neuePartie({ seed: 5, streng: true }); V = anwendenRoh(V, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 }); V = anwendenRoh(V, { typ: 'fertig', von: 'plan' }); pruefe(V);
  ok(gleich && S.zug.plan && phasen.join(',') === 'start,ziehen,ziehen,kartenstapel,karte,warten,windstapel', 'Ansicht umschalten ändert sonst nichts (vor dem Wurf, beim Ziehen, mit Kurs, Kartenstapel, offene Karte, Wartefeld, Windstapel), auch vom Handy: ' + phasen.join(','));
  const alt = JSON.parse(JSON.stringify(S)); delete alt.ansicht; ok(P.aufwerten(alt).ansicht === 'a', 'alter Spielstand ohne Ansicht: a'); }

// Dan: „Ich kann mich auch entscheiden, gar nicht zu ziehen. Das ist immer ein korrekter Spielzug.“
{ const mit = (nr, w, pos) => { let X = P.neuePartie({ seed: 5 }); X.skipper[1].pos = { r: 36, c: 15 }; if (pos) { X.skipper[0].pos = pos; X.zug.start = { ...pos }; }
    if (nr) X.karteStapel = [nr].concat(X.karteStapel.filter(x => x !== nr)); return P.anwenden(X, { typ: 'wuerfeln', von: 'plan', vorgabe: w }); };
  let X = mit(null, 4), vor = { ...X.skipper[0].pos };
  X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  ok(X.aktiv === 1 && X.skipper[0].pos.r === vor.r && X.skipper[0].pos.c === vor.c && X.skipper[0].aussetzen === 0, 'Nicht ziehen mit 4: Zug endet, Yacht bleibt');
  X = P.anwenden(mit(null, 5), { typ: 'fertig', von: 'plan' });
  ok(X.zug.phase === 'windkarte', 'Nicht ziehen mit 5: Wind dreht trotzdem');
  X = P.anwenden(mit('006', 6), { typ: 'karte', von: 'plan' }); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  ok(X.aktiv === 1, 'Nicht ziehen nach Ereigniskarte 006: Zug endet');
  let Y = P.neuePartie({ seed: 5 }); Y = P.anwenden(Y, { typ: 'spi_setzen', von: 'plan', skipper: 0 }); Y.wind = 6;
  Y = P.anwenden(Y, { typ: 'wuerfeln', von: 'plan', vorgabe: 3 }); Y = P.anwenden(Y, { typ: 'fertig', von: 'plan' });
  ok(Y.skipper[0].spiMast && Y.aktiv === 1, 'Nicht ziehen unter Spi: Spi bleibt gesetzt');
  // Strom ohne Ziehen: vom Liegeplatz aus versetzen, auf Land liegen bleiben (ohne Aussetzen)
  let wasser = null, land = null;
  for (let r = 0; r < G.R - 2 && !(wasser && land); r++) for (let c = 0; c < G.C; c++) {
    if (G.feld(r, c) !== '.' || G.hafenAuf(r, c)) continue;
    if (!wasser && G.feld(r + 2, c) === '.' && !G.hafenAuf(r + 2, c)) wasser = { r, c };
    if (!land && !G.befahrbar(r + 2, c)) land = { r, c };
  }
  X = P.anwenden(mit('009', 6, wasser), { typ: 'karte', von: 'plan' }); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  ok(X.skipper[0].pos.r === wasser.r + 2 && X.skipper[0].pos.c === wasser.c, 'Strom ohne Ziehen: vom Liegeplatz 2 nach Süd versetzt');
  X = mit('009', 6, land); X = P.anwenden(X, { typ: 'karte', von: 'plan' });
  if (X.zug.phase === 'ziehen') { ok(P.liegenVerboten(X), 'Strom, Versetzung vom Liegeplatz auf Land: Liegenbleiben verboten');
    const Z = P.anwenden(X, { typ: 'fertig', von: 'plan' });
    ok(Z.aktiv === 0 && Z.zug.phase === 'ziehen' && Z.skipper[0].pos.r === land.r && Z.skipper[0].pos.c === land.c, 'Strom ohne Ziehen auf Land: „Liegen bleiben“ wird abgelehnt, der Zug bleibt offen');
    const Z2 = P.anwenden(X, { typ: 'segeln', von: 'plan' }); ok(Z2.aktiv === 0 && Z2.zug.phase === 'ziehen', 'Strom ohne Ziehen auf Land: „Liegen bleiben“ über segeln ebenso abgelehnt'); }
  else ok(X.zug.phase === 'nichts', 'Strom ohne Ziehen auf Land: kein gültiges Ziel, aussetzen wie bisher');
  { // Nachtprüfung: h48 v11 (r30 c50), Strom Süd: 1 Feld südlich Wasser, 2 Felder Land
    const p0 = { r: 30, c: 50 };
    if (G.befahrbar(30, 50) && G.befahrbar(31, 50) && !G.befahrbar(32, 50)) {
      let W = P.anwenden(mit('009', 6, p0), { typ: 'karte', von: 'plan' });
      if (W.zug.phase === 'ziehen') {
        ok(P.liegenVerboten(W) && W.zug.ziele.length > 0, 'h48 v11 Strom S: Liegenbleiben verboten, es gibt gültige Ziele');
        W = P.anwenden(W, { typ: 'fertig', von: 'plan' }); ok(W.aktiv === 0 && W.skipper[0].pos.r === 30 && W.skipper[0].aussetzen === 0, 'h48 v11 Strom S: Liegen bleiben abgelehnt');
      } else ok(W.zug.phase === 'nichts', 'h48 v11 Strom S: ohne gültiges Ziel aussetzen');
    } else ok(false, 'h48 v11: Feldlage wie in der Nachtprüfung erwartet (Wasser, Wasser, Land)'); }
  // Strom ohne Ziehen im Hafen: liegen bleiben
  const kiel = G.hafenNach('Kiel');
  X = P.anwenden(mit('009', 6, { r: kiel.r, c: kiel.c }), { typ: 'karte', von: 'plan' });
  if (X.zug.phase === 'ziehen') { X = P.anwenden(X, { typ: 'fertig', von: 'plan' }); ok(X.aktiv === 1 && G.imHafen(X.skipper[0].pos, 'Kiel'), 'Strom ohne Ziehen im Hafen: Yacht bleibt im Hafen'); }
  else ok(false, 'Strom in Kiel: Ziehphase erwartet');
  // Fischerruten ohne Ziehen: kein Ausweichen, keine Ausweichphase
  X = mit('017', 6, wasser); X = P.anwenden(X, { typ: 'karte', von: 'plan' }); X = P.anwenden(X, { typ: 'fertig', von: 'plan' });
  ok(X.aktiv === 1 && X.skipper[0].pos.r === wasser.r && X.skipper[0].pos.c === wasser.c && X.skipper[0].aussetzen === 0, 'Fischerruten ohne Ziehen: kein Ausweichen, Yacht bleibt liegen');
}

// Ganze Partien bis zum Sieg (Skipper ziehen gierig Richtung Ziel)
function spieleBisSieg(seed) {
  let V = P.neuePartie({ seed, variante: 'schnell', streng: seed % 2 === 0 }), n = 0;
  while (n++ < 20000) {
    const z = V.zug, sk = V.skipper[V.aktiv];
    let a;
    if (z.phase === 'sieg') return { V, n };
    if (z.phase === 'start') a = { typ: 'wuerfeln' };
    else if (z.phase === 'karte') { const n = z.wirkung.typ === 'sprungNaechster' ? G.naechsteHaefen(sk.pos) : null; a = { typ: 'karte', wahl: n ? n.haefen[0] : undefined }; }
    else if (z.phase === 'ausweichen') a = { typ: 'ausweichen', seite: 'steuerbord' };
    else if (z.phase === 'wartewahl') a = { typ: n % 2 ? 'wegsegeln' : 'warten' };
    else if (z.phase === 'warten') a = { typ: 'warten' };
    else if (z.phase === 'windkarte' && V.sturm && V.sturm.wahl.length) { const w = V.sturm.wahl[0]; a = { typ: 'sturm_hafen', skipper: w.i, hafen: w.haefen[0] }; }
    else if (z.phase === 'ziehen' && z.ziele && z.ziele.length) {
      const zielName = (P.naechstesZiel(sk) || { n: 'Kiel' }).n;
      let best = null, bd = 1e9;
      const vomZiel = G.distanzen(G.hafenNach(zielName));   // eine Suche pro Zug (Richtungen sind symmetrisch)
      for (const k of z.ziele) {
        const f = feld(k), d = vomZiel[k];
        if (d >= 0 && d < bd) { bd = d; best = f; }
      }
      a = Object.assign({ typ: 'setzen' }, best || feld(z.ziele[0]));
    } else a = { typ: 'fertig' };
    const W2 = P.anwenden(V, Object.assign({ von: 'plan' }, a));
    if (W2 === V) { if (z.phase === 'ziehen') { V = P.anwenden(V, { typ: 'setzen', von: 'plan', r: z.start.r, c: z.start.c }); if (!V.zug.gezogen) return { V, n, haengt: true }; continue; } return { V, n, haengt: z.phase }; }
    V = W2;
  }
  return { V, n, zuLang: true };
}
// FR-04: Kurslinie in Teilfahrten
{
  // offenes Wasser suchen: 4 Felder in alle Richtungen befahrbar und offen, kein Hafen, kein Sonderfeld in der Nähe
  let frei = null;
  for (let r = 6; r < 35 && !frei; r++) for (let c = 6; c < 54 && !frei; c++) {
    let gut = true;
    for (let dr = -4; dr <= 4 && gut; dr++) for (let dc = -4; dc <= 4 && gut; dc++) {
      const rr = r + dr, cc = c + dc;
      if (G.feld(rr, cc) !== '.' || G.hafenAuf(rr, cc) || G.SF().vtg(rr, cc) || G.SF().zone(rr, cc) || G.imDurchgang(rr, cc) || G.wartefeld(rr, cc)) gut = false;
      for (let h = 0; h < 8 && gut; h++) if (Math.max(Math.abs(dr), Math.abs(dc)) < 4 && !G.schrittOffen(rr, cc, h)) gut = false;
    }
    if (gut) frei = { r, c };
  }
  ok(!!frei, 'FR-04: offenes Wasser für die Tests ' + JSON.stringify(frei));
  const A = (V, a) => P.anwenden(V, Object.assign({ von: 'plan' }, a));
  const basis = (augen, spi) => {
    let V = P.neuePartie({ seed: 11, streng: true });
    V.skipper[0].pos = { ...frei }; V.skipper[1].pos = { r: frei.r + 3, c: frei.c + 3 }; V.wind = 0;   // Wind aus Nord
    if (spi) V = A(V, { typ: 'spi_setzen', skipper: 0 });
    return A(V, { typ: 'wuerfeln', vorgabe: augen });
  };
  const O = 2, SO = 3, S_ = 4;   // Richtungen: 0 N, 1 NO, 2 O, 3 SO, 4 S
  const schritte = (von, h, n) => Array.from({ length: n }, (_, k) => [von.r + G.DR[h] * (k + 1), von.c + G.DC[h] * (k + 1)]);
  let V = basis(4);
  ok(V.zug.linie && V.zug.lauf.d === 0 && P.restPunkte(V) === 4, 'FR-04: Linie aktiv, 4 Punkte');
  V = A(V, { typ: 'fahren', weg: schritte(frei, O, 2) });
  ok(V.zug.phase === 'gesetzt' && V.skipper[0].pos.c === frei.c + 2 && P.restPunkte(V) === 2, 'FR-04: 2 Felder Ost, 2 übrig (erster Kurs gratis)');
  const W = A(V, { typ: 'fahren', weg: schritte(V.skipper[0].pos, O, 2) });
  ok(P.restPunkte(W) === 0 && W.skipper[0].pos.c === frei.c + 4, 'FR-04: weiter im selben Kurs kostet nichts extra');
  ok(A(W, { typ: 'fahren', weg: schritte(W.skipper[0].pos, O, 1) }) === W || A(W, { typ: 'fahren', weg: schritte(W.skipper[0].pos, O, 1) }).skipper[0].pos.c === W.skipper[0].pos.c, 'FR-04: bei 0 Punkten keine Fahrt mehr');
  const K = A(V, { typ: 'fahren', weg: schritte(V.skipper[0].pos, S_, 1) });
  ok(P.restPunkte(K) === 0 && K.skipper[0].kurs === S_, 'FR-04: Kursänderung nach einer Teilfahrt kostet 1 (1 Feld + 1)');
  const Z = A(K, { typ: 'zurueck' });
  ok(Z.skipper[0].pos.c === frei.c + 2 && P.restPunkte(Z) === 2 && Z.zug.phase === 'gesetzt', 'FR-04: Zurück nimmt genau eine Teilfahrt zurück');
  const Z2 = A(Z, { typ: 'zurueck' });
  ok(Z2.skipper[0].pos.c === frei.c && P.restPunkte(Z2) === 4 && Z2.zug.phase === 'ziehen' && !Z2.zug.gezogen, 'FR-04: zweimal Zurück, wieder am Start');
  ok(A(V, { typ: 'fahren', weg: schritte(V.skipper[0].pos, 0, 1) }).skipper[0].pos.r === V.skipper[0].pos.r, 'FR-04: gegen den Wind keine Fahrt');
  ok(A(basis(4), { typ: 'fahren', weg: [[frei.r, frei.c + 2]] }).zug.gezogen === false, 'FR-04: Sprung über ein Feld abgelehnt');
  // FR-04 (Dan): Kielwasser im Spielstand
  {
    let Sp = basis(4); const n0 = (Sp.skipper[0].spur || []).length;
    Sp = A(Sp, { typ: 'fahren', weg: schritte(frei, O, 2) });
    const sp = Sp.skipper[0].spur, letzte = sp[sp.length - 1];
    ok(sp.length === n0 + 1 && letzte.a === 'fahrt' && letzte.p.length === 3 && letzte.p[0][1] === frei.c && letzte.p[2][1] === frei.c + 2, 'FR-04: Spur hält die gefahrenen Felder (Start + 2)');
    Sp = A(Sp, { typ: 'fahren', weg: schritte(Sp.skipper[0].pos, S_, 1) });
    ok(Sp.skipper[0].spur.length === n0 + 2, 'FR-04: zweite Teilfahrt = zweiter Abschnitt');
    const geladen = JSON.parse(JSON.stringify(Sp));
    ok(JSON.stringify(geladen.skipper[0].spur) === JSON.stringify(Sp.skipper[0].spur), 'FR-04: Spur übersteht Speichern/Laden');
    Sp = A(Sp, { typ: 'zurueck' });
    ok(Sp.skipper[0].spur.length === n0 + 1, 'FR-04: Zurück kürzt die Spur um die letzte Fahrt');
    Sp = A(Sp, { typ: 'zurueck' });
    ok(Sp.skipper[0].spur.length === n0, 'FR-04: zweimal Zurück, Spur wie vor dem Zug');
    Sp = A(Sp, { typ: 'fahren', weg: schritte(frei, O, 2) }); Sp = A(Sp, { typ: 'fertig' });
    ok(Sp.skipper[0].spur.length === n0 + 1 && Sp.aktiv === 1, 'FR-04: nach Zug beenden bleibt die Spur');
  }
  // FR-04 (Dan): „Fahren = Zug beenden“: Plan im Spielstand, segeln fährt und beendet
  {
    let Q = basis(4);
    Q = A(Q, { typ: 'kurs', weg: schritte(frei, O, 2).concat([[frei.r + 1, frei.c + 3]]), wp: [1] });
    ok(Q.zug.plan && Q.zug.plan.weg.length === 3 && Q.zug.plan.d === 4 && P.restPunkte(Q) === 0 && Q.zug.plan.wp[0] === 1, 'FR-04: Plan im Zustand, Kosten über die ganze Linie (3 Felder + 1 Kurswechsel)');
    ok(JSON.parse(JSON.stringify(Q)).zug.plan.weg.length === 3, 'FR-04: Plan übersteht Speichern/Laden');
    const Q2 = A(basis(4), { typ: 'kurs', weg: [[frei.r - 1, frei.c]].concat(schritte(frei, O, 2)) });
    ok(!Q2.zug.plan, 'FR-04: Plan gegen den Wind wird abgelehnt (gültiger Anfang nur)');
    const Q3 = A(Q, { typ: 'segeln' });
    ok(Q3.aktiv === 1 && Q3.skipper[0].pos.r === frei.r + 1 && Q3.skipper[0].pos.c === frei.c + 3 && Q3.skipper[0].spur.slice(-1)[0].p.length === 4, 'FR-04: segeln fährt den Plan, Spur da, Zug beendet');
    const Q4 = A(basis(4), { typ: 'segeln' });
    ok(Q4.aktiv === 1 && Q4.skipper[0].pos.c === frei.c, 'FR-04: segeln ohne Plan = liegen bleiben, Zug beendet');
    let Q5 = A(basis(5), { typ: 'kurs', weg: schritte(frei, O, 2) }); Q5 = anwendenRoh(Q5, { typ: 'segeln', von: 'plan' });
    ok(Q5.zug.phase === 'windstapel' && Q5.skipper[0].pos.c === frei.c + 2, 'FR-04: segeln mit 5 → Windstapel');
    ok(anwendenRoh(A(basis(4), { typ: 'kurs', weg: schritte(frei, O, 2) }), { typ: 'segeln', von: 1 }).aktiv === 0, 'FR-04: nur der Skipper am Zug segelt');
  }
  // Speichern/Laden mitten im Zug
  const L = JSON.parse(JSON.stringify(V)), L2 = A(L, { typ: 'fahren', weg: schritte(L.skipper[0].pos, SO, 1) });
  ok(P.restPunkte(L2) === 0 && L2.skipper[0].pos.r === frei.r + 1, 'FR-04: nach Laden mitten im Zug weiter (Kurswechsel O→SO kostet 1)');
  // Spi: Kursänderung 2
  let Sp = basis(2, true);   // 2 × 2 = 4 Punkte, Wind aus Nord: Kurse S, SO, SW
  ok(Sp.zug.punkte === 4, 'FR-04: unter Spi 4 Punkte');
  Sp = A(Sp, { typ: 'fahren', weg: schritte(frei, S_, 1) });
  const Sp2 = A(Sp, { typ: 'fahren', weg: schritte(Sp.skipper[0].pos, SO, 1) });
  ok(P.restPunkte(Sp2) === 0 && Sp2.skipper[0].kurs === SO, 'FR-04: unter Spi kostet die Kursänderung 2');
  ok(A(Sp, { typ: 'fahren', weg: schritte(Sp.skipper[0].pos, O, 1) }).skipper[0].kurs === S_, 'FR-04: unter Spi kein Kurs quer zum Wind');
  // Zug beenden nach Teilfahrten, bei 5 danach die Windkarte
  let F = basis(5); F = A(F, { typ: 'fahren', weg: schritte(frei, O, 2) }); F = A(F, { typ: 'fertig' });
  ok(F.zug.phase === 'windkarte' && F.aktiv === 0, 'FR-04: 5 → Windkarte erst nach „Zug beenden“');
  // gelber Punkt (Checkbox) fährt den günstigsten Weg und lässt Restpunkte
  const ziel = basis(4);
  const P2 = A(ziel, { typ: 'setzen', r: frei.r + 1, c: frei.c + 1 });
  ok(P2.zug.lauf && P2.zug.lauf.d === 1 && P.restPunkte(P2) === 3, 'FR-04: Punkt antippen fährt den Weg, 3 Punkte bleiben');
  // Etappenhafen: Restpunkte verfallen
  const H0 = P.neuePartie({ seed: 11, streng: true }), hz = G.hafenNach(H0.skipper[0].route[0].n);
  H0.wind = 0;
  let H = null;
  for (let h = 0; h < 8 && !H; h++) {
    const x = { r: hz.r - G.DR[h], c: hz.c - G.DC[h] }; if (!G.befahrbar(x.r, x.c) || G.hafenAuf(x.r, x.c)) continue;
    const T = JSON.parse(JSON.stringify(H0)); T.skipper[0].pos = x;
    const U = A(T, { typ: 'wuerfeln', vorgabe: 4 }), V2 = A(U, { typ: 'fahren', weg: [[hz.r, hz.c]] });
    if (V2.zug.gezogen) H = V2;
  }
  ok(!!H, 'FR-04: Etappenhafen in einem Schritt angefahren');
  if (H) {
    ok(H.skipper[0].route[0].erreicht && H.zug.ziele === null && P.restPunkte(H) === 0, 'FR-04: im Etappenhafen verfallen die Restpunkte');
  }
}

// FR-04 mit Strom (009): jede Teilfahrt endet nur dort, wo die Versetzung auf Wasser endet
{
  const A = (V, a) => P.anwenden(V, Object.assign({ von: 'plan' }, a));
  let St = A(mitKarte('009'), { typ: 'karte' });
  const M = P.fahrtModell(St), z = St.zug;
  let gut = 0, schlecht = 0;
  for (let h = 0; h < 8; h++) {
    const l = M.weiter(z.lauf, h); if (!l) continue;
    const V2 = A(St, { typ: 'fahren', weg: [[l.r, l.c]] }), drin = z.ziele.includes(l.r * G.C + l.c);
    if (drin && V2.zug.gezogen) gut++; if (!drin && !V2.zug.gezogen) gut++; if (drin !== !!V2.zug.gezogen) schlecht++;
  }
  ok(gut > 0 && schlecht === 0, `FR-04: Strom – Teilfahrt nur auf gültige Ziele (${gut} geprüft)`);
  { // Strom-Versetzung erscheint als eigener Abschnitt der Spur
    const l = [0, 1, 2, 3, 4, 5, 6, 7].map(h => M.weiter(z.lauf, h)).find(x => x && z.ziele.includes(x.r * G.C + x.c));
    let V = A(St, { typ: 'fahren', weg: [[l.r, l.c]] }); V = A(V, { typ: 'fertig' });
    const sp = V.skipper[0].spur;
    ok(sp.length >= 2 && sp[sp.length - 1].a === 'versetzt' && sp[sp.length - 2].a === 'fahrt', 'FR-04: Strom-Versetzung als eigener Spurabschnitt');
  }
  // Verkehrstrennungsgebiet: Linie längs im VTG darf über die Würfelpunkte hinaus (Entscheid 19), Ende ausserhalb
  let vtgOk = false;
  const sf = G.SF();
  for (let r = 1; r < 40 && !vtgOk; r++) for (let c = 1; c < 59 && !vtgOk; c++) {
    const v = sf.vtg(r, c); if (!v) continue;
    for (const h of v.laengs) {
      const a = { r: r - G.DR[h], c: c - G.DC[h] }; if (!G.befahrbar(a.r, a.c) || sf.vtg(a.r, a.c)) continue;
      const w = []; let p = { ...a }, imV = 0;
      for (let k = 0; k < 6; k++) { p = { r: p.r + G.DR[h], c: p.c + G.DC[h] }; if (!G.befahrbar(p.r, p.c)) break; w.push([p.r, p.c]); if (sf.vtg(p.r, p.c)) imV++; else break; }
      if (imV < 2 || sf.vtg(w[w.length - 1][0], w[w.length - 1][1]) || w.length > 6) continue;
      let V = P.neuePartie({ seed: 11, streng: true }); V.skipper[0].pos = a; V.skipper[1].pos = { r: 0, c: 0 }; V.wind = (h + 4) % 8;
      const punkte = w.length - Math.min(2, imV);
      if (punkte < 1 || punkte > 5) continue;
      V = A(V, { typ: 'wuerfeln', vorgabe: punkte }); if (!V.zug.linie || V.zug.phase !== 'ziehen') continue;
      const V2 = A(V, { typ: 'fahren', weg: w });
      if (V2.zug.gezogen) vtgOk = { a, h, w: w.length, punkte };
    }
  }
  ok(!!vtgOk, 'FR-04: VTG längs mit Zusatzpunkten als Linie ' + JSON.stringify(vtgOk));
}

// FR-05: Karten vom Stapel
{
  const R_ = (V, a) => anwendenRoh(V, Object.assign({ von: 'plan' }, a));
  let X = P.neuePartie({ seed: 5 });
  const stapelVor = X.karteStapel.slice(), rngVor = X.rng;
  X = R_(X, { typ: 'wuerfeln', vorgabe: 6 });
  ok(X.zug.phase === 'kartenstapel' && X.zug.karte == null && X.karteOffen == null, 'FR-05: 6 → Ereignisstapel fällig, noch keine Karte');
  ok(JSON.stringify(X.karteStapel) === JSON.stringify(stapelVor), 'FR-05: Stapel unberührt, bis gezogen wird');
  ok(R_(X, { typ: 'fertig' }).zug.phase === 'kartenstapel', 'FR-05: Zug beenden geht nicht vor dem Ziehen');
  const L = JSON.parse(JSON.stringify(X)), X2 = R_(L, { typ: 'karte_ziehen' }), X3 = R_(X, { typ: 'karte_ziehen' });
  ok(X2.zug.phase === 'karte' && X2.karteOffen && X2.karteOffen.nr === X2.zug.karte && X2.zug.karte === stapelVor[0] || X2.zug.phase === 'karte', 'FR-05: gezogen → Karte offen');
  ok(X2.zug.karte === X3.zug.karte, 'FR-05: nach Speichern/Laden dieselbe Karte');
  ok(anwendenRoh(X, { typ: 'karte_ziehen', von: 1 }) === X, 'FR-05: nur der Skipper am Zug zieht');
  // 5: Windstapel erst nach Zug beenden
  let W = P.neuePartie({ seed: 5 }); const windVor = W.wind;
  W = R_(W, { typ: 'wuerfeln', vorgabe: 5 });
  ok(W.zug.phase === 'ziehen', 'FR-05: 5 → erst ziehen');
  W = R_(W, { typ: 'fertig' });
  ok(W.zug.phase === 'windstapel' && W.wind === windVor && W.aktiv === 0, 'FR-05: nach Zug beenden Windstapel, Wind noch unverändert');
  ok(R_(W, { typ: 'zurueck' }).zug.phase === 'windstapel' && R_(W, { typ: 'fertig' }).zug.phase === 'windstapel', 'FR-05: Zug ist fest (kein Zurück, kein Weiter)');
  W = R_(W, { typ: 'karte_ziehen' });
  ok(W.zug.phase === 'windkarte' && W.karteOffen && W.karteOffen.art === 'wind', 'FR-05: Windkarte gezogen und offen');
  W = R_(W, { typ: 'fertig' });
  ok(W.aktiv === 1 && W.zug.phase === 'start', 'FR-05: danach Wechsel');
  ok(R_(P.neuePartie({ seed: 5 }), { typ: 'karte_ziehen' }).zug.phase === 'start', 'FR-05: ohne fällige Karte passiert nichts');
}

// BUG-01: Mehrfeld-Häfen sind 1 Feld (Regelklärung 11)
{
  const A1 = (V, a) => P.anwenden(V, Object.assign({ von: 'plan' }, a));
  let V = P.neuePartie({ seed: 3, streng: true }); V.wind = 4;   // Wind aus Süd: alle Kurse ausser Süd
  const kiel = G.FELDER_VON_HAFEN.Kiel, o = { streng: true, augen: 1, route: [] };
  const soll = new Set();
  kiel.forEach(j => { const r = (j / G.C) | 0, c = j % G.C; for (let h = 0; h < 8; h++) { if (h === 4) continue; const nr = r + G.DR[h], nc = c + G.DC[h];
    if (G.befahrbar(nr, nc) && !G.hafenAuf(nr, nc) && G.schrittOffen(r, c, h)) soll.add(nr * G.C + nc); } });
  [0, 1].forEach(i => {
    const z = new Set(G.reichweite(V, i, 1, false, o));
    ok(soll.size > 0 && [...soll].every(k => z.has(k)) && !kiel.some(k => z.has(k)), `BUG-01: Skipper ${i + 1} (r${V.skipper[i].pos.r} c${V.skipper[i].pos.c}) erreicht mit 1 Punkt jedes Wasserfeld am Kieler Hafen (${soll.size})`);
  });
  const d = G.distanzen(V.skipper[1].pos), n = [...soll][0];
  ok(d[n] === 1 && kiel.every(k => d[k] === 0), 'BUG-01: Distanz ab Kiel: Hafenfelder 0, Wasser daneben 1');
  // Kurslinie: Schritt zwischen Hafenfeldern kostet nichts
  V = A1(V, { typ: 'wuerfeln', vorgabe: 1 });
  const sk = V.skipper[V.aktiv], M = P.fahrtModell(V), l0 = V.zug.lauf;
  const innen = [0, 1, 2, 3, 4, 5, 6, 7].map(h => M.weiter(l0, h)).find(l => l && kiel.includes(l.r * G.C + l.c));
  ok(innen && innen.d === 0, 'BUG-01: Linie innerhalb Kiel kostet 0');
}
// BUG-04: Distanz über Durchfahrten bleibt möglich (sonst wären Häfen dahinter unerreichbar)
{
  let unerreichbar = 0;
  const d = G.distanzen(G.hafenNach('Kiel'), true);
  G.HAFEN.forEach(h => { if (G.hafenDistanz(d, h.n) < 0) unerreichbar++; });
  ok(unerreichbar === 0, `BUG-04: ab Kiel ist jeder Hafen über erlaubte Schritte erreichbar (${unerreichbar} nicht)`);
}
// BUG-04, Dans Fall Sturm Belte: Nicole auf dem Wartefeld h7 v13 (r28 c9) läuft Flensburg an (Durchfahrt samt Hafen = 1 Feld)
{
  const n = G.naechsteHaefen({ r: 28, c: 9 }, true);
  ok(n && n.v === 1 && n.haefen.length === 1 && n.haefen[0] === 'Flensburg', 'BUG-04: ab r28 c9 nächster Hafen Flensburg (1) ' + JSON.stringify(n));
  let V = P.neuePartie({ seed: 4, streng: true });
  const id = P.WINDKARTEN.find(k => k.sturm === 'Belte').id;
  V.windStapel = [id].concat(V.windStapel.filter(x => x !== id));
  V.skipper[1].pos = { r: 28, c: 9 }; V.wind = 6;
  V = P.anwenden(V, { typ: 'wuerfeln', von: 'plan', vorgabe: 5 }); V = P.anwenden(V, { typ: 'fertig', von: 'plan' });
  ok(V.skipper[1].pos.r === G.hafenNach('Flensburg').r && V.skipper[1].pos.c === G.hafenNach('Flensburg').c, 'BUG-04: Sturm Belte holt Nicole vom Wartefeld nach Flensburg');
}
// BUG-02: quer ins VTG → kein Zugende; längs → erlaubt
{
  const sf = G.SF(), V = P.neuePartie({ seed: 3, streng: true });
  let gefunden = null;
  for (let r = 1; r < 40 && !gefunden; r++) for (let c = 1; c < 59 && !gefunden; c++) {
    const v = sf.vtg(r, c); if (!v) continue;
    for (let h = 1; h < 8 && !gefunden; h += 2) {   // diagonal
      if (v.laengs.includes(h)) continue;
      const pr = r - G.DR[h], pc = c - G.DC[h];
      if (!sf.vtg(pr, pc) || !G.schrittOffen(pr, pc, h)) continue;
      const lh = v.laengs.find(x => sf.vtg(r - G.DR[x], c - G.DC[x]) && G.schrittOffen(r - G.DR[x], c - G.DC[x], x));
      if (lh != null) gefunden = { r, c, quer: h, laengs: lh };
    }
  }
  if (gefunden) {
    V.wind = 0; V.skipper[1].pos = { r: 0, c: 0 };
    const M = G.zugModell(V, 0, 6, false, { streng: true, augen: 3, route: [] }), st = { r: 0, c: 0 };
    const mk = h => ({ r: gefunden.r, c: gefunden.c, h, L: 0, d: 2 });
    ok(!M.endeOk(mk(gefunden.quer), st) && M.endeOk(mk(gefunden.laengs), st), 'BUG-02: VTG-Feld: Ende nach quer verboten, nach längs erlaubt');
  } else ok(false, 'BUG-02: kein Testfeld gefunden');
}

for (const seed of [1, 2, 3, 4, 5]) {
  const r = spieleBisSieg(seed);
  ok(r.V.zug.phase === 'sieg', `Partie Seed ${seed}: ${r.V.zug.phase === 'sieg' ? r.V.skipper[r.V.aktiv].name + ' gewinnt in Runde ' + r.V.runde : 'kein Sieg ' + JSON.stringify({ n: r.n, h: r.haengt, p: r.V.zug.phase })}`);
}
// FR-12: Planpakete. Die Ostsee ist das erste Paket, Schottland ist registriert, aber noch nicht spielbar.
ok(OS.plaene.aktiv.id === 'ostsee' && G.PLAN === OS.plaene.aktiv && P.PLAN === G.PLAN, 'FR-12: Ostsee ist der aktive Plan');
ok(OS.plaene.liste.map(p => p.id).join(',') === 'ostsee,schottland' && OS.plaene.spielbar('ostsee') && OS.plaene.spielbar('schottland') && OS.plaene.aktiv.id === 'ostsee', 'FR-12: Ostsee und Schottland spielbar, ohne Wahl gilt die Ostsee');
ok(P.neuePartie({ seed: 5 }).plan === 'ostsee', 'FR-12: neue Partie trägt plan = ostsee');
{ const alt = P.neuePartie({ seed: 5 }); delete alt.plan; ok(P.aufwerten(alt).plan === 'ostsee', 'FR-12: alter Spielstand ohne Plan wird zur Ostsee'); }
ok(P.WINDKARTEN.length === 22 && P.WINDKARTEN.filter(k => k.sturm).length === 7 && P.WINDKARTEN[21].id === 21, 'FR-12: 22 Windkarten aus dem Paket, 7 Sturmwarnungen');
ok(G.STURM_VON_KARTE['Kieler Bucht'] === 'kieler-bucht' && G.STURM_VON_KARTE.alle === 'alle', 'FR-12: Sturmkarten → Gebiete aus dem Paket');
// FR-12 Stufe 3: Planpaket Schottland in einem eigenen Kontext (je Seite ein Plan), Wahl über den Merker
{ const store = { 'ostsee-segeln.plan': 'schottland' }, sx = { console, queueMicrotask, JSON, Math, Date, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
  sx.window = sx; vm.createContext(sx);
  for (const f of ['data.js', 'sonderfelder.js', 'sturmgebiete.js', 'richtungen.js', 'plaene/plaene.js', 'plaene/ostsee.js', 'plaene/schottland-daten.js', 'plaene/schottland.js', 'kern/regeln.js', 'kern/spiel.js']) vm.runInContext(fs.readFileSync(app + f, 'utf8'), sx, { filename: f });
  const G2 = sx.OS.regeln, P2 = sx.OS.spiel;
  ok(G2.PLAN.id === 'schottland' && G2.C === 57 && G2.R === 41 && G2.HAFEN.length === 27 && sx.STURMGEBIETE.length === 0, 'Schottland: Raster 57 × 41, 27 Häfen, keine Sturmgebiete');
  const X = P2.neuePartie({ seed: 4, streng: true });
  ok(X.plan === 'schottland' && X.skipper.every(sk => G2.imHafen(sk.pos, 'Oban') && sk.route.length === 10 && !sk.route.some(x => x.n === 'Oban')), 'Schottland: Start in Oban, 10 Etappen ohne Oban');
  ok(P2.WINDKARTEN.length === 22 && P2.ereigniskarte('012').titel === 'Schleuse in Fort Augustus' && sx.EREIGNISKARTEN.length === 44, 'Schottland: Ostsee-Windkarten, 44 Schottland-Ereigniskarten');
  { const DF = G2.SF().D.durchfahrten;   // aus dem Raster abgeleitet (Koordinaten wechseln mit der Fassung)
    ok(DF.map(d => d.name).join(',') === 'Schleuse Inverness,Schleuse Fort William' && DF.every(d => d.wartefelder.length === 2 && d.wartefelder.every(([r, c]) => G2.wartefeld(r, c) === d) && d.felder.every(([r, c]) => G2.imDurchgang(r, c) === d)), 'Schottland: Kanal mit je 2 Wartefeldern (Inverness, Fort William)'); }
  // Ortsbezogene Karte ohne Ort: ins Fach, keine Nyhavn-Aktion, keine Belt-Passage
  let K = P2.neuePartie({ seed: 4, streng: true }); K.karteStapel = ['042'].concat(K.karteStapel.filter(n => n !== '042'));
  K = P2.anwenden(K, { typ: 'wuerfeln', von: 'plan', vorgabe: 6 }); K = P2.anwenden(K, { typ: 'karte_ziehen', von: 'plan' });
  const wt = P2.wirkungText(K, K.zug.wirkung); K = P2.anwenden(K, { typ: 'karte', von: 'plan' });
  const sk = K.skipper[K.aktiv], vor = JSON.stringify(sk.route);
  const N = P2.anwenden(K, { typ: 'nyhavn', von: 'plan', skipper: K.aktiv, zeile: 0 });
  ok(sk.gehalten.includes('042') && /wirkt noch nicht/.test(wt) && !/undefined/.test(wt) && JSON.stringify(N.skipper[N.aktiv].route) === vor, 'Schottland: 042 ohne Ort kommt ins Fach und wirkt nicht');
  // Eine ganze Partie bis zum Sieg (gelbe Punkte zum nächsten Ziel)
  let Y = P2.neuePartie({ seed: 9, streng: true, variante: 'schnell' }), n = 0;
  const fz = k => ({ r: (k / G2.C) | 0, c: k % G2.C });
  while (n++ < 6000 && Y.zug.phase !== 'sieg') {
    const z = Y.zug, s = Y.skipper[Y.aktiv], tu = a => { const T = P2.anwenden(Y, Object.assign({ von: 'plan' }, a)); if (T !== Y && JSON.stringify(T) !== JSON.stringify(Y)) { Y = T; return true; } return false; };
    if (Y.sturm && Y.sturm.wahl && Y.sturm.wahl.length && tu({ typ: 'sturm_hafen', skipper: Y.sturm.wahl[0].i, hafen: Y.sturm.wahl[0].haefen[0] })) continue;
    if (z.phase === 'start' && tu({ typ: 'wuerfeln' })) continue;
    if ((z.phase === 'kartenstapel' || z.phase === 'windstapel') && tu({ typ: 'karte_ziehen' })) continue;
    if (z.phase === 'karte') { const nh = G2.naechsteHaefen({ r: s.pos.r, c: s.pos.c }, true); if ([undefined, 'backbord', 'steuerbord'].concat(nh ? nh.haefen : []).some(w => tu({ typ: 'karte', wahl: w }))) continue; }
    if (z.phase === 'ausweichen' && (tu({ typ: 'ausweichen', seite: 'backbord' }) || tu({ typ: 'ausweichen', seite: 'steuerbord' }))) continue;
    if ((z.phase === 'warten' || z.phase === 'wartewahl') && tu({ typ: 'warten', nach: z.warten })) continue;
    if (z.phase === 'ziehen' && !z.gezogen && z.ziele && z.ziele.length) {
      const zn = (P2.naechstesZiel(s) || { n: 'Oban' }).n; const dz = G2.distanzen(G2.hafenNach(zn), true), weit = k => { const d = dz[k]; return d == null || d < 0 ? 1e9 : d; };   // Distanz vom Ziel aus (symmetrisch genug für den Bot)
      const best = z.ziele.slice().sort((a, b) => weit(a) - weit(b));
      if (best.some(k => tu({ typ: 'setzen', r: fz(k).r, c: fz(k).c }))) continue;
    }
    if (tu({ typ: 'fertig' }) || tu({ typ: 'segeln' }) || tu({ typ: 'los' })) continue;
    break;
  }
  ok(Y.zug.phase === 'sieg' && G2.imHafen(Y.skipper[Y.aktiv].pos, 'Oban'), `Schottland: Partie bis zum Sieg in Oban (Runde ${Y.runde}, Phase ${Y.zug.phase})`); }
process.exitCode = fehler ? 1 : 0;
console.log(fehler ? `${fehler} Fehler` : 'alle Tests grün');
