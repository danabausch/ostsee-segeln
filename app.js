/* Ostsee-Segeln · Spieltisch (Stufe A) · Oberfläche

   Die Spiellogik steckt in kern/ (regeln.js, spiel.js). Diese Datei zeichnet nur
   und schickt Absichten. Der Plan (iPad) hält den verbindlichen Zustand, die
   Hände (iPhones) bitten um Aktionen (kern/sitzung.js).

   Aufruf:
     index.html                          Hot-Seat: ein iPad, beide Skipper (gespeichert)
     index.html?hand                     Handy, per QR mit dem iPad gekoppelt (WebRTC)
     index.html?geraet=iphone&skipper=1  Handy von Skipper 1 in einem zweiten Tab (BroadcastChannel)
     index.html?tisch                    Prototyp: alle drei Geräte auf einer Seite (Demo)
     ?szene=ziehen|karte|wind|gegen      Demo-Zustand zum Anschauen (wird nicht gespeichert);
                                         ohne ?hotseat im Drei-Geräte-Tisch, mit ?hotseat im Hot-Seat
     ?pruefen                            Raster, Feldtypen, Häfen und Gebiete zum Prüfen
   Alte Aliasse: ?rolle=plan (= Hot-Seat), ?rolle=hand&skipper=N (= Handy). */
(function () {
  'use strict';
  (window.OS_STAND = window.OS_STAND || {})['app.js'] = '20261221021130';   // Stand dieser Datei, setzt werkzeuge/version.sh

  const OS = window.OS, G = OS.regeln, P = OS.spiel;
  const PLAN = G.PLAN, ZIEL = PLAN.ziel, ORTE = PLAN.orte || {};   // FR-12: Planpaket dieser Seite (plaene/)
  const B = G.B, C = G.C, BILD_A = B.bild.w / B.bild.h;
  const posE = sk => ({ r: sk.pos.r, c: sk.pos.c, e: sk.eintritt == null ? null : sk.eintritt });   // mit Eintrittsrichtung (Durchquerungsverbot über den Zugwechsel)
  const { RICHTUNG, DR, DC } = G;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const felderText = n => n === 1 ? '1 Feld' : n + ' Felder';
  const mitte = (r, c) => ({ x: (B.cell.x0 + (c + 0.5) * B.cell.w) * BW, y: (B.cell.y0 + (r + 0.5) * B.cell.h) * BH });
  const KOMPASS = B.kompass;   // Mitte der gedruckten Kompassrose
  const MITTE_ORIGINAL = (B.original.x0 + B.original.x1) / 2;   // Übersicht zeigt den Originalplan mittig

  /* Der Zustand, den die gerade zeichnende Ansicht kennt (wird vor jedem Zeichnen gesetzt). */
  let S;
  const aktiv = () => S.skipper[S.aktiv];
  const { offeneRoute, naechstesZiel } = P;

  /* ---------- Modus: was ist dieses Fenster? ---------- */
  const q = new URLSearchParams(location.search);
  const VEKTOR = !q.has('original');
  const PLANBILD = (VEKTOR && PLAN.bild.vektor) || PLAN.bild.scan;   // Vektor-Plan als Standard, ?original zeigt den Scan
  // FR-10: Umschalter A/C. Freigegeben (Startbildschirm, Zahnrad, Handy); ?ansicht=a blendet ihn zur Not wieder aus
  const ANSICHT_WAHL = q.get('ansicht') !== 'a';
  // hinweis: true zeigt den Hinweis, 'platz' hält ihm den Platz frei (Startbildschirm: kein Sprung beim Umschalten, FERNGLAS Befund 2)
  const ansichtWahl = (wert, hinweis) => ANSICHT_WAHL ? `<div class="ansicht-wahl" role="radiogroup" aria-label="Ansicht"><button type="button" data-aktion="ansicht" data-wert="a" aria-pressed="${wert !== 'c'}">A · Kurs halten</button><button type="button" data-aktion="ansicht" data-wert="c" aria-pressed="${wert === 'c'}">C · Fernglas</button></div>${hinweis ? `<p class="ansicht-hinweis"${hinweis === 'platz' ? ' data-aus aria-hidden="true"' : ''}>C nutzt die Handys als Fernglas. Ohne gekoppeltes Handy bleibt das iPad in A.</p>` : ''}` : '';   // Vektor-Plan (assets/spielplan.svg) als Standard; ?original zeigt den Scan (spielplan.jpg)
  const szene = q.get('szene');
  const geraet = q.get('geraet'), rolle = q.get('rolle');
  let handNr = +(q.get('skipper') || 0);
  const MODUS = q.has('tisch') || (szene && !q.has('hotseat')) ? 'tisch'
    : (rolle === 'hand' || geraet === 'iphone' || q.has('hand')) ? 'hand' : 'hotseat';
  const RTC = 'RTCPeerConnection' in window && !!OS.transport.webrtcPlan;
  const HAND_RTC = MODUS === 'hand' && q.has('hand') && RTC;
  const HOT = MODUS === 'hotseat';
  const einzel = MODUS === 'hotseat' ? 'ipad' : MODUS === 'hand' ? 'iphone' : geraet;
  const vorgabe = () => +(($('#wb-wurf') || {}).value || ($('#wurf-vorgabe') || {}).value) || 0;

  let planSitzung = null, rtcPlan = null, rtcHand = null;
  const handSitzung = {};
  if (MODUS === 'hotseat') {
    if (szene) planSitzung = OS.sitzung.plan(OS.transport.lokal().teilnehmer(), P.neuePartie({ demo: true }), { speichern: false });
    else {
      // Plan: Tabs desselben Browsers (BroadcastChannel) und gekoppelte Handys (WebRTC)
      rtcPlan = RTC ? OS.transport.webrtcPlan() : null;
      const t = rtcPlan ? OS.transport.mehrere([OS.transport.broadcast(), rtcPlan]) : OS.transport.broadcast();
      // Ältere Partien ohne strenge Regeln: beim Laden streng, ausser bewusst locker gestartet oder die Seite läuft mit ?locker
      let gespeichert = OS.sitzung.laden();
      // FR-12: ?plan=… erzwingt den Plan dieser Seite. Eine gespeicherte Partie eines anderen Plans gilt dann nicht
      // (sonst lädt die Seite für diesen Plan neu, und ?plan holt wieder den anderen: Schleife).
      if (gespeichert && q.get('plan') && gespeichert.plan && gespeichert.plan !== PLAN.id) gespeichert = null;
      if (gespeichert && !gespeichert.streng && !gespeichert.locker && !q.has('locker')) gespeichert.streng = true;
      planSitzung = OS.sitzung.plan(t, gespeichert);
    }
  } else if (HAND_RTC) {
    rtcHand = OS.transport.webrtcHand({ id: q.get('id') });
    handSitzung[handNr] = OS.sitzung.hand(rtcHand, handNr);
  } else if (MODUS === 'hand') {
    handSitzung[handNr] = OS.sitzung.hand(OS.transport.broadcast(), handNr);
  } else {
    const t = OS.transport.lokal();
    planSitzung = OS.sitzung.plan(t.teilnehmer(), P.neuePartie({ demo: true }), { speichern: false });
    handSitzung[0] = OS.sitzung.hand(t.teilnehmer(), 0);
    handSitzung[1] = OS.sitzung.hand(t.teilnehmer(), 1);
  }
  const planAktion = a => planSitzung && planSitzung.aktion(a);
  const handAktion = (i, a) => handSitzung[i] && handSitzung[i].aktion(a);
  window.OSTSEE = { plan: planSitzung, hand: handSitzung, modus: MODUS, rtcPlan, rtcHand };   // zum Testen in der Konsole

  /* ---------- Bühne: welche Geräte zeigt dieses Fenster? ---------- */
  if (einzel) {
    document.body.classList.add('einzel', 'einzel-' + einzel);
    if (HOT) document.body.classList.add('hotseat');
    document.querySelectorAll('.geraet').forEach(g => {
      const istIpad = g.classList.contains('geraet-ipad');
      const passt = einzel === 'ipad' ? istIpad : (!istIpad && g.dataset.skipper === String(handNr));
      if (!passt) g.remove();
    });
  }

  /* =========================================================
     iPAD
     ========================================================= */
  const ipad = $('#ipad');
  let VW = 1180, VH = 820, BW = BILD_A * 820, BH = 820, CW = 0, CH = 0;
  function masse() {
    VW = ipad.clientWidth || 1180; VH = ipad.clientHeight || 820;
    // Plan ganz einpassen: alle vier Gradskalen bleiben sichtbar (auch auf dem 4:3-iPad)
    if (VW / VH < BILD_A) { BW = VW; BH = VW / BILD_A; } else { BH = VH; BW = VH * BILD_A; }
    CW = B.cell.w * BW; CH = B.cell.h * BH;
  }
  let windWinkel = null, planEl, ebeneEl, yachtEls = [], windEl, hudEl, buehneEl, meldungEl, handEl, ueberEl, letzteMeldung = 0, gebautFuer = -1;
  function baueIpad() {
    const anzahl = S ? S.skipper.length : 0;
    ipad.innerHTML = `
      <div class="plan" id="plan">
        <img class="plan-bild" src="${PLANBILD}" alt="${esc(PLAN.bild.alt)}" draggable="false">
        <div id="hafenwuerfel"></div>
        <svg class="plan-ebene" id="ebene" aria-hidden="true"></svg>
        <div id="hafenwahl"></div>
        ${S ? S.skipper.map((sk, i) => `<div class="yacht" id="yacht-${i}">${yachtSvg(sk.farbe)}</div>`).join('') : ''}
      </div>
      <div class="windrose-overlay ecke-${roseEcke}" id="windrose" role="img" aria-label="Wind aus West">
        <div class="windrose-scheibe">
          <span class="wr-n">N</span><span class="wr-o">O</span><span class="wr-s">S</span><span class="wr-w">W</span>
          <svg class="windrose-pfeil" viewBox="0 0 100 100" aria-hidden="true"><g>
            <path d="M50 4 L74 36 L58.5 33.5 L58.5 90 L41.5 90 L41.5 33.5 L26 36 Z" fill="#96DAFD" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/>
            <path d="M41.5 81 L50 72 L58.5 81" fill="none" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/>
          </g></svg>
        </div>
      </div>
      <div class="wurfzone" id="wurfzone" aria-hidden="true"><div class="wurf-schatten"></div><div class="wuerfel3d">${[1, 2, 3, 4, 5, 6].map(n => `<div class="wuerfel-flaeche f${n}">${augenHtml(n)}</div>`).join('')}</div></div>
      <div class="hud" id="hud"></div>
      ${HOT ? '<div class="kantendock" id="kantendock" hidden></div>' : ''}
      <div class="karten-buehne" id="buehne"><div class="kartenhalter" id="kartenhalter"></div></div>
      ${HOT ? '<aside class="handkante" id="handkante" data-zustand="versteckt"></aside><button type="button" class="leisten-griff" data-aktion="leiste" aria-label="Logbuch einblenden"><i></i><small>LOGBUCH</small></button><div id="ueber"></div>' : ''}
      <div class="meldung" id="meldung" role="status" aria-live="polite"></div>`;
    planEl = $('#plan', ipad); ebeneEl = $('#ebene', ipad); windEl = $('#windrose .windrose-pfeil', ipad); hudEl = $('#hud', ipad);
    stapelEl = null;
    buehneEl = $('#buehne', ipad); meldungEl = $('#meldung', ipad); handEl = $('#handkante', ipad); ueberEl = $('#ueber', ipad);
    if (HOT) { bindeLeiste(); griffZug = null; }
    // Dan: Nach Auf-/Zuklappen der Leiste gleitet das Dock (CSS-Transition); der Würfel muss danach auf den neuen Platz
    const dockEl = $('#kantendock', ipad);
    if (dockEl) dockEl.addEventListener('transitionend', e => { if (e.target === dockEl && wuerfelParkt) wuerfelParken(); });
    buehneEl.addEventListener('click', () => { if (fachKarte) { fachKarte = null; return zeichneAlles(); } planAktion({ typ: 'karte_schliessen' }); });
    windWinkel = null;
    yachtEls = S ? S.skipper.map((_, i) => $('#yacht-' + i, ipad)) : [];
    gebautFuer = anzahl;
    if (!ipad._gebunden) { bindePlan(); ipad._gebunden = true; }
    bindeRose($('#windrose', ipad));
    if (OS.pruefen) {
      OS.pruefen.baue(planEl);
      OS.pruefen.verbinde({
        zeige(r, c, s) { const m = mitte(r, c); eigeneKamera = true; setzeKamera({ s, tx: VW / 2 - m.x * s, ty: VH / 2 - m.y * s }); },
        zoom(schritt) {
          const s = Math.min(6, Math.max(1, kamera.s + schritt)), f = s / kamera.s;
          eigeneKamera = true; setzeKamera({ s, tx: VW / 2 - (VW / 2 - kamera.tx) * f, ty: VH / 2 - (VH / 2 - kamera.ty) * f });
        }
      });
    }
  }
  function yachtSvg(farbe) {
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 C27 11 29 19 28 27 C27.5 32 25 36 20 37 C15 36 12.5 32 12 27 C11 19 13 11 20 3 Z" fill="${farbe}" stroke="#fff" stroke-width="2.4"/><path d="M20 10 V30" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M20 12 L25.5 27 H20" fill="#fff" opacity=".85"/></svg>`;
  }

  let kamera = { s: 1, tx: 0, ty: 0 }, zoomZuletzt = null, eigeneKamera = false, kameraFuer = null;
  // Gürtel und Hosenträger: das iPad-Element darf nie scrollen (fokussierte Felder ziehen sonst den Plan weg)
  if (ipad) ipad.addEventListener('scroll', () => { ipad.scrollLeft = 0; ipad.scrollTop = 0; });
  function setzeKamera(k, sofort) {
    const s = k.s;
    k.tx = BW * s <= VW ? (VW - BW * s) / 2 : Math.min(0, Math.max(VW - BW * s, k.tx));
    k.ty = BH * s <= VH ? (VH - BH * s) / 2 : Math.min(0, Math.max(VH - BH * s, k.ty));
    kamera = k;
    planEl.classList.toggle('ziehe', !!sofort);
    planEl.style.transform = `translate(${k.tx}px, ${k.ty}px) scale(${s})`;
    planEl.style.setProperty('--k', (1 / Math.pow(s, 0.65)).toFixed(3));
    planEl.style.setProperty('--kehr', (1 / s).toFixed(4));   // Bildschirmgrösse unabhängig vom Zoom (Knöpfe an der Yacht)
  }
  // FR-07: Höhe der Handleiste, die den Plan verdeckt (versteckt = 0)
  const leisteHoehe = () => HOT && handEl && ipad.dataset.hand && ipad.dataset.hand !== 'versteckt' && !ipadC() ? handEl.offsetHeight : 0;
  // FR-10: Zeigt das iPad Ansicht C? (Handy des aktiven Skippers gekoppelt.) Dann ist die Handleiste weg und zählt für die Kamera nicht.
  const ipadC = () => !!(S && S.ansicht === 'c' && S.zug && S.zug.phase !== 'sieg' && handGekoppelt(S.aktiv));
  function kameraNachZustand() {
    const zoom = !!(S && S.zoom);
    // Hot-Seat: Liegt die aktive Yacht unter der offenen Handkante (z. B. in Kiel beim Start),
    // fährt der Plan etwas heran, sodass sie über dem Logbuch zu sehen ist.
    const c = ipadC();   // FERNGLAS Befund 1: in C gilt die Kamera von C (ohne Handleiste), auch direkt nach dem Umschalten
    const handHoehe = c ? 0 : HOT && ipad.dataset.hand === 'offen' ? 296 : HOT && ipad.dataset.hand === 'zu' ? 76 : 0;
    const oben = HOT && ipad.hasAttribute('data-hand-oben');
    // Massgebend sind die aktive Yacht und alle Yachten in ihrer Nähe (z. B. beide in Kiel beim Start)
    const nah = S ? S.skipper.filter(o => Math.abs(o.pos.r - aktiv().pos.r) <= 3 && Math.abs(o.pos.c - aktiv().pos.c) <= 3).map(o => mitte(o.pos.r, o.pos.c)) : [];
    const yMax = nah.length ? Math.max(...nah.map(m => m.y)) + CH : 0, yMin = nah.length ? Math.min(...nah.map(m => m.y)) - CH : 0;
    const versteckt = HOT && S && !zoom && handHoehe > 100 && !startOffen && S.zug.phase !== 'sieg' && (oben ? yMin < handHoehe + 30 : yMax > VH - handHoehe - 30);
    // Die Kamera bewegt sich nur, wenn sich dieser Schlüssel ändert: Eintritt in „ziehen“ (neuer Wurf),
    // in „ausweichen“, Sitzwechsel usw. In „gesetzt“ bleibt sie stehen, damit ein zweiter Tipp trifft.
    // Zugwechsel (Dans Wunsch): Zu Beginn jedes Zugs zeigt der Plan den Ausschnitt um die Yacht am Zug.
    const zugBeginn = S && !zoom && !startOffen && (S.zug.phase === 'start' || S.zug.phase === 'aussetzen');
    const schluessel = zoom ? 'zoom:' + S.id + ':' + S.zugNr + ':' + S.zug.wurfNr + (S.zug.phase === 'ausweichen' ? ':ausweichen' : '') + (c ? ':c' : '')
      : zugBeginn ? 'zug:' + S.id + ':' + S.zugNr + ':' + S.aktiv + ':' + (c ? 'c' : HOT ? ipad.dataset.hand || '' : '')
      : versteckt ? 'hand:' + S.aktiv + ':' + S.zugNr : c ? 'plan:c' : 'plan';
    if (zoomZuletzt === schluessel && kameraFuer === planEl) return;
    eigeneKamera = false; zoomZuletzt = schluessel; kameraFuer = planEl;
    if (zugBeginn) {
      // Yacht (und Yachten in der Nähe) mittig in der freien Fläche über bzw. unter der Handkante
      const m = mitte(aktiv().pos.r, aktiv().pos.c), frei = VH - handHoehe;
      const s = Math.max(1.4, Math.min(3, 32 / CW));
      return setzeKamera({ s, tx: VW / 2 - m.x * s, ty: (oben ? handHoehe : 0) + frei * 0.5 - m.y * s });
    }
    if (versteckt) {
      // Vergrösserung so wählen, dass die Yacht trotz Plankante über (bzw. unter) dem Logbuch liegt
      const m = mitte(aktiv().pos.r, aktiv().pos.c), frei = VH - handHoehe;
      const y = oben ? yMin : yMax;   // äusserste Yacht (plus ein Feld) muss frei liegen
      const s = Math.min(4, Math.max(1.6, oben ? (handHoehe + 80) / Math.max(1, y) : (handHoehe + 80) / Math.max(1, BH - y)));
      return setzeKamera({ s, tx: VW / 2 - m.x * s, ty: oben ? handHoehe + frei * 0.45 - m.y * s : frei * 0.5 - m.y * s });
    }
    if (zoom && S.zug.phase === 'ausweichen') {
      // Yacht und beide Ausweichziele über der Handkante einpassen
      const pts = [aktiv().pos].concat(ausweichZiele()).map(p => mitte(p.r, p.c));
      const hk = leisteHoehe(), obenHk = HOT && ipad.hasAttribute('data-hand-oben');
      const x0 = Math.min(...pts.map(p => p.x)) - 2 * CW, x1 = Math.max(...pts.map(p => p.x)) + 2 * CW;
      const y0 = Math.min(...pts.map(p => p.y)) - 2 * CH, y1 = Math.max(...pts.map(p => p.y)) + 2 * CH;
      const frei = VH - hk, s = Math.max(1, Math.min(44 / CW, (VW - 140) / (x1 - x0), frei / (y1 - y0)));
      return setzeKamera({ s, tx: VW / 2 - (x0 + x1) / 2 * s, ty: (obenHk ? hk : 0) + frei / 2 - (y0 + y1) / 2 * s });
    }
    if (zoom) {
      // Im Hot-Seat liegt unten die Handkante (zu): Yacht etwas höher zeigen
      const sk = aktiv(), m = mitte(sk.pos.r, sk.pos.c), s = Math.max(2, 44 / CW);
      const hk = leisteHoehe(), obenHk = HOT && ipad.hasAttribute('data-hand-oben');
      const frei = VH - hk;
      setzeKamera({ s, tx: VW / 2 - m.x * s, ty: (obenHk ? hk : 0) + frei / 2 - m.y * s });
    } else setzeKamera({ s: 1, tx: VW / 2 - MITTE_ORIGINAL * BW, ty: (VH - BH) / 2 });
  }
  /* ---------- FR-04: Ziehen mit Kurslinie (iPad) ----------
     Finger auf die eigene Yacht (oder das Ende der Linie) und ziehen: Feld für Feld entsteht die Kurslinie.
     Jeder Schritt läuft durch das Zugmodell des Kerns (P.fahrtModell, dieselben Regeln wie die gelben Punkte),
     die Linie hält an Land, gegen den Wind, an Sperren und bei 0 Punkten. Gefahren wird erst nach dem Loslassen:
     ½ s auf die Linie tippen (Ring), auch auf einen Zwischenpunkt. Der Rest der Linie bleibt stehen.
     Optik: Klassen .kurs-rand .kurs .kurs-knoten .kurs-wechsel .kurs-rest .kurs-halt .kurs-halten (IMPECCABLE). */
  let kurs = null;   // { basis: Lauf-JSON, pfad: [{ r, c, l, ok }], halt: Text }
  const HALTEN_MS = 500;
  const reichAn = sk => localStorage.getItem('ostsee-reich-' + sk.name + '-' + sk.farbe) === 'an';
  const linieAktiv = () => !!(S && S.zug && (S.zug.phase === 'ziehen' || S.zug.phase === 'gesetzt') && S.zug.linie && S.zug.lauf && S.zug.ziele
    && !(OS.pruefen && OS.pruefen.an()));
  function kursPruefen() {   // Linie verwerfen, wenn der Zug sich anders bewegt hat (anderes Gerät, neuer Zug)
    if (kurs && (!linieAktiv() || kurs.basis !== JSON.stringify(S.zug.lauf) + S.zugNr)) kurs = null;
    // FR-10: Hat ein anderes Gerät (Handy in C) den Kurs geändert, gilt der Kurs aus dem Spielstand. Nicht während des Ziehens.
    if (kurs && !kursGeste && !kursSendet && kurs.stand != null && kurs.stand !== planStand(S.zug)) { kurs = null; kursGesendetLeer = false; }
    // Nach Neuladen oder von einem anderen Gerät: den geplanten Kurs aus dem Spielstand übernehmen
    if (!kurs && linieAktiv() && S.zug.plan && S.zug.plan.weg.length && !kursGesendetLeer) { kurs = kursAus(S.zug.plan.weg, S.zug.plan.wp); if (kurs) kurs.stand = planStand(S.zug); }
    if (kursGesendetLeer && !kursSendet && planStand(S.zug) !== '') kursGesendetLeer = false;   // ein anderes Gerät hat inzwischen einen Kurs gesetzt
  }
  let kursGesendetLeer = false, kursGeste = null, kursSendet = false;   // kursSendet: der eigene Stand kommt gerade zurück (Plan rechnet sofort)
  // Der Kurs im Spielstand als Text (zum Vergleich mit dem, was dieses Gerät gesendet oder übernommen hat)
  const planStand = z => z && z.plan && z.plan.weg && z.plan.weg.length ? JSON.stringify([z.plan.weg, z.plan.wp || []]) : '';
  const kursWeg = k => k && k.pfad.length ? k.pfad.map(p => [p.r, p.c]) : [];
  // Linie aus einer Feldliste (Plan, gelber Punkt) über das Zugmodell aufbauen
  function kursAus(weg, wp) {
    const M = P.fahrtModell(S), z = S.zug; let l = z.lauf; const pfad = [];
    for (const [r, c] of weg) { const h = DR.findIndex((x, k) => x === r - l.r && DC[k] === c - l.c), n = h >= 0 ? M.weiter(l, h) : null; if (!n) break; l = n; pfad.push({ r, c, l: n, ok: endeErlaubt(M, n) }); }
    return pfad.length ? { basis: JSON.stringify(z.lauf) + S.zugNr, pfad, halt: '', wegpunkte: (wp || []).filter(k => k < pfad.length) } : null;
  }
  // Den gezeichneten Kurs als Plan in den Spielstand (iPhone zeigt Restpunkte, Neuladen behält ihn)
  function kursSenden() {
    const weg = kursWeg(kurs);
    kursGesendetLeer = !weg.length;
    kursSendet = true; try { planAktion({ typ: 'kurs', weg, wp: kurs ? kurs.wegpunkte || [] : [] }); } finally { kursSendet = false; }
    if (kurs) kurs.stand = planStand(S.zug);
  }
  function zelleBei(e) {
    const rect = planEl.getBoundingClientRect();
    const bx = (e.clientX - rect.left) / rect.width * BW, by = (e.clientY - rect.top) / rect.height * BH;
    return { r: Math.floor((by / BH - B.cell.y0) / B.cell.h), c: Math.floor((bx / BW - B.cell.x0) / B.cell.w), bx, by };
  }
  // Warum hält die Linie? (nur für den Hinweis; entschieden hat das Zugmodell)
  function haltGrund(M, l, h) {
    const z = S.zug;
    if (h === S.wind) return 'Gegen den Wind geht es nicht.';
    if (z.spi && !M.legal.includes(h)) return 'Unter Spi nur mit Wind von hinten.';
    const d = l.d + 1 + (l.h != null && h !== l.h ? M.wechsel : 0);
    if (d > z.punkte + M.bonus || (d > z.punkte && !G.SF())) return 'Keine Punkte mehr.';
    return 'Hier geht es nicht weiter.';
  }
  // Linie dem Finger nachführen (Plan-Koordinaten bx, by). Richtung vom letzten Linienpunkt zum Finger, eingerastet
  // auf die 8 Kurse: Ein Schritt kommt erst, wenn der Finger ~0,8 Felder weg ist. So wird eine Diagonale nicht zu
  // „gerade + Ecke“, wenn der Finger ein Nachbarfeld streift. Zurück zu einem früheren Punkt kürzt die Linie.
  function kursNach(bx, by) { kursNachZelle(kurs, (by / BH - B.cell.y0) / B.cell.h, (bx / BW - B.cell.x0) / B.cell.w); }
  // FR-10 (Dan, Entscheid 3): gemeinsamer Kern für iPad (A) und Handy (C). fr, fc: Finger in Feldern (Bruchteile),
  // gemessen in Feldbreite und Feldhöhe wie bisher (dx/CW, dy/CH); kurs wird verändert.
  function kursNachZelle(kurs, fr, fc) {
    const M = P.fahrtModell(S), z = S.zug, pfad = kurs.pfad;
    const abstand = (r, c) => Math.hypot(fc - (c + 0.5), fr - (r + 0.5));
    // Kürzen: Finger nahe an einem früheren Punkt (oder an der Yacht)
    for (let k = pfad.length - 2; k >= -1; k--) {
      const p = k < 0 ? z.lauf : pfad[k];
      if (abstand(p.r, p.c) < 0.4) { pfad.length = k + 1; kurs.halt = ''; return; }
    }
    for (let n = 0; n < 12; n++) {
      const l = pfad.length ? pfad[pfad.length - 1].l : z.lauf;
      const dx = fc - (l.c + 0.5), dy = fr - (l.r + 0.5);
      if (Math.hypot(dx, dy) < 0.8) break;
      const h = ((Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) % 8) + 8) % 8;   // 0 = Nord, im Uhrzeigersinn
      if (kurs.halt && pfad.length && kurs.haltH === h) break;   // schon gemeldet
      const neu = M.weiter(l, h);
      // Über die Punkte hinaus nur, solange die VTG-Zusatzpunkte (Entscheid 19) das Ende noch erlauben können
      if (!neu || neu.d - neu.L > z.punkte) { kurs.halt = neu ? 'Keine Punkte mehr.' : haltGrund(M, l, h); kurs.haltH = h; break; }
      kurs.halt = '';
      pfad.push({ r: neu.r, c: neu.c, l: neu, ok: endeErlaubt(M, neu) });
      const hf = G.hafenAuf(neu.r, neu.c);
      if (hf && naechstesZiel(aktiv()) && naechstesZiel(aktiv()).n === hf.n) { kurs.halt = 'Etappenhafen: Hier endet die Fahrt.'; kurs.haltH = -1; break; }   // nur die nächste Etappe; ausser der Reihe darf man durchfahren
    }
  }
  function endeErlaubt(M, l) {
    const z = S.zug;
    if (!M.endeOk(l, z.start)) return false;
    // Strom/Fischerruten: nur Felder, nach denen die Versetzung auf Wasser endet (wie im Kern)
    return !z.ziele || z.ziele.includes(l.r * C + l.c) || !z.nachher;
  }
  function kursSvg() { return kursSvgFuer(kurs, mitte, CW); }
  // Zeichnet eine Kurslinie mit Feldmitte mitte(r, c) und Feldbreite CW (iPad: Plan-px, Handy: Welt-px des Fernglases)
  function kursSvgFuer(kurs, mitte, CW) {
    if (!kurs || !kurs.pfad.length) return '';
    const z = S.zug, M = P.fahrtModell(S), a = mitte(z.lauf.r, z.lauf.c);
    const pts = [a].concat(kurs.pfad.map(p => mitte(p.r, p.c))).map(m => `${m.x.toFixed(1)},${m.y.toFixed(1)}`).join(' ');
    let g = `<polyline class="kurs-rand" points="${pts}" fill="none" stroke="#0E2A47" stroke-opacity=".55" stroke-width="${CW * 0.42}" stroke-linecap="round" stroke-linejoin="round"/>`
      + `<polyline class="kurs" points="${pts}" fill="none" stroke="#fff" stroke-width="${CW * 0.24}" stroke-linecap="round" stroke-linejoin="round"/>`;
    let vorH = z.lauf.h;
    kurs.pfad.forEach((p, k) => {
      const m = mitte(p.r, p.c);
      if (vorH != null && p.l.h !== vorH) {   // Kursänderung: +1 (unter Spi +2) an der Ecke
        const e = k ? mitte(kurs.pfad[k - 1].r, kurs.pfad[k - 1].c) : a;
        g += `<g class="kurs-wechsel"><circle cx="${e.x}" cy="${e.y}" r="${CW * 0.42}" fill="#FFD42A" stroke="#0E2A47" stroke-width="${CW * 0.06}"/>`
          + `<text x="${e.x}" y="${e.y + CW * 0.17}" text-anchor="middle" font-size="${CW * 0.46}" font-weight="700" fill="#0E2A47">+${M.wechsel}</text></g>`;
      }
      vorH = p.l.h;
      g += `<circle class="kurs-knoten${p.ok ? '' : ' gesperrt'}" cx="${m.x}" cy="${m.y}" r="${CW * (p.ok ? 0.16 : 0.1)}" fill="#fff" stroke="#0E2A47" stroke-width="${CW * 0.05}"/>`;
    });
    (kurs.wegpunkte || []).forEach(k => { const p = kurs.pfad[k]; if (!p) return; const w = mitte(p.r, p.c);
      g += `<circle class="kurs-wegpunkt" cx="${w.x}" cy="${w.y}" r="${CW * 0.3}" fill="#FFD42A" stroke="#0E2A47" stroke-width="${CW * 0.07}"/>`; });
    const e = kurs.pfad[kurs.pfad.length - 1], m = mitte(e.r, e.c), rest = Math.max(0, z.punkte - e.l.d);
    g += `<g class="kurs-rest${rest ? '' : ' null'}" transform="translate(${m.x + CW * 0.7} ${m.y})"><rect x="0" y="${-CW * 0.55}" width="${CW * (rest > 9 ? 3.9 : 3.4)}" height="${CW * 1.1}" rx="${CW * 0.4}" fill="${rest ? '#fff' : '#FFD42A'}"/>`
      + `<text x="${CW * 0.3}" y="${CW * 0.28}" font-size="${CW * 0.8}" font-weight="700" fill="#0E2A47">${rest}<tspan font-size="${CW * 0.45}" font-weight="600" dx="${CW * 0.12}">${rest === 1 ? 'Punkt' : 'Punkte'}</tspan></text></g>`;
    if (kurs.halt) g += `<text class="kurs-halt" x="${m.x}" y="${m.y - CW * 0.9}" text-anchor="middle" font-size="${CW * 0.55}" font-weight="700" fill="#0E2A47" stroke="#fff" stroke-width="${CW * 0.14}" paint-order="stroke">${esc(kurs.halt)}</text>`;
    return g;
  }
  function kursZeichnen() { const g = $('#kurs-ebene', ipad); if (g) g.innerHTML = kursSvg(); yachtKnoepfe(); }
  // Lang tippen auf die Linie: Ring füllt sich, nach ½ s fährt die Yacht bis dorthin
  let halten = null;
  function haltenStart(j) { halten = haltenRing($('#kurs-ebene', ipad), mitte(kurs.pfad[j].r, kurs.pfad[j].c), CW, () => { halten = null; kursWegpunkt(j); }); }
  function haltenAbbrechen() { if (!halten) return; halten.stopp(); halten = null; kursZeichnen(); }
  // Ring um den Linienpunkt m (Feldbreite CW) in der Ebene g; nach HALTEN_MS ruft er fertig(). Rückgabe { stopp }
  function haltenRing(g, m, CW, fertig) {
    const R0 = CW * 0.75, U = 2 * Math.PI * R0;
    g.insertAdjacentHTML('beforeend', `<circle class="kurs-halten" cx="${m.x}" cy="${m.y}" r="${R0}" fill="none" stroke="#FFD42A" stroke-width="${CW * 0.22}" stroke-linecap="round" stroke-dasharray="${U}" stroke-dashoffset="${U}" transform="rotate(-90 ${m.x} ${m.y})"/>`);
    const ring = g.lastElementChild, t0 = performance.now();
    // Der Ring ist nur Anzeige (Animationsframes); ausgelöst wird über eine Uhr, damit es auch ohne Frames sicher geht
    let aus = false, uhr = 0;
    const tick = t => {
      if (aus) return;
      ring.setAttribute('stroke-dashoffset', String(U * (1 - Math.min(1, (t - t0) / HALTEN_MS))));
      uhr = requestAnimationFrame(tick);
    };
    uhr = requestAnimationFrame(tick);
    const zeit = setTimeout(() => { if (aus) return; aus = true; cancelAnimationFrame(uhr); fertig(); }, HALTEN_MS);
    return { ring, stopp() { aus = true; cancelAnimationFrame(uhr); clearTimeout(zeit); ring.remove(); } };
  }
  /* FR-04 (Dan): Kielwasser. Jede Yacht zieht für die ganze Partie eine transparente Spur in ihrer Farbe (S.skipper[i].spur).
     Klassen: .spur[data-art=fahrt|sprung|versetzt|sturm] (Optik IMPECCABLE); Vorgaben als Attribute. */
  function spurSvg() {
    let g = '';
    S.skipper.forEach(sk => (sk.spur || []).forEach(t => {
      const pts = t.p.map(([r, c]) => { const m = mitte(r, c); return `${m.x.toFixed(1)},${m.y.toFixed(1)}`; }).join(' ');
      const strich = t.a === 'fahrt' ? '' : ` stroke-dasharray="${(CW * 0.35).toFixed(1)} ${(CW * 0.3).toFixed(1)}"`;
      g += `<polyline class="spur" data-art="${t.a}" points="${pts}" fill="none" stroke="${sk.farbe}" stroke-opacity=".35" stroke-width="${(CW * 0.3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${strich}/>`;
    }));
    return g ? `<g class="spuren">${g}</g>` : '';
  }
  /* „Fahren“ (Dan): Erst segelt die Yacht sichtbar zu Ende, Feld für Feld, die Kamera hält sie im Bild; danach 0,5 s Ruhe;
     erst dann erscheint der neue Stand (Windstapel, Versetzung, Hof und Kamera beim nächsten Skipper). Gilt auch, wenn
     „Fahren“ auf dem iPhone getippt wurde: Ein neuer Stand nach einer Fahrt wird auf dem iPad bis dahin zurückgehalten.
     Bei reduzierter Bewegung ohne Abspielen, aber mit der kurzen Pause. Die Ereigniskarte (6) kommt vor dem Zug, wie bisher. */
  const wenigerBewegung = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let segelLaeuft = false, segelWartet = null;
  window.OSTSEE.segelt = () => segelLaeuft;   // für den Selbsttest: das iPad zeigt gerade noch das Absegeln
  // Neue Spurabschnitte je Yacht (eigene Fahrt, CR-09: auch Kartensprung, Sturm, Versetzung) → [{ i, teile: [{ a, p }] }]
  function segelWeg(alt, neu) {
    if (!alt || !neu || alt.id !== neu.id || !alt.skipper || !neu.skipper) return null;
    const wege = [];
    neu.skipper.forEach((sk, i) => {
      const a = (alt.skipper[i] && alt.skipper[i].spur) || [], b = sk.spur || [];
      if (b.length <= a.length) return;
      const teile = b.slice(a.length).filter(t => t.p && t.p.length > 1);
      if (teile.length) wege.push({ i, teile });
    });
    return wege.length ? wege : null;
  }
  const svgNs = 'http://www.w3.org/2000/svg';
  function segelnZeigen(wege, neu) {
    segelLaeuft = true; segelWartet = neu;
    const alle = [];
    wege.forEach(w => { w.p = []; w.art = []; w.teile.forEach(t => { const q = w.p.length ? t.p.slice(1) : t.p; if (w.p.length && (t.p[0][0] !== w.p[w.p.length - 1][0] || t.p[0][1] !== w.p[w.p.length - 1][1])) w.p.push(t.p[0]), w.art.push('sprung');
      q.forEach((f, k) => { w.p.push(f); if (w.p.length > 1) w.art.push(t.a); }); }); w.punkte = w.p.map(([r, c]) => mitte(r, c)); alle.push(...w.punkte); });
    // Kamera: alle Wege ins Bild holen (gleicher Zoom), falls sie hinausragen
    const hk = leisteHoehe(), oben = HOT && ipad.hasAttribute('data-hand-oben'), y0 = oben ? hk : 0, y1 = VH - (oben ? 0 : hk);
    const sx = alle.map(m => kamera.tx + m.x * kamera.s), sy = alle.map(m => kamera.ty + m.y * kamera.s);
    if (Math.min(...sx) < 60 || Math.max(...sx) > VW - 60 || Math.min(...sy) < y0 + 60 || Math.max(...sy) > y1 - 60) {
      const mx = (Math.min(...alle.map(m => m.x)) + Math.max(...alle.map(m => m.x))) / 2, my = (Math.min(...alle.map(m => m.y)) + Math.max(...alle.map(m => m.y))) / 2;
      eigeneKamera = true; setzeKamera({ s: kamera.s, tx: VW / 2 - mx * kamera.s, ty: (y0 + y1) / 2 - my * kamera.s }, wenigerBewegung());   // reduziert: springen
    }
    // Absegeln ist Spielinformation (COORDINATOR): läuft immer, auch bei „Bewegung reduzieren“.
    // Dan: ≈350 ms pro Feld, höchstens ≈4 s je Yacht (lange Wege werden schneller); Bug dreht in jede Schrittrichtung,
    // ausser beim Versetzen (Strom, Ausweichen: die Yacht driftet). Mehrere Yachten (Sturm) fahren gleichzeitig.
    const kann = wege.every(w => yachtEls[w.i] && yachtEls[w.i].animate);
    wege.forEach(w => { w.n = w.p.length - 1; w.dauer = kann ? Math.min(4000, 350 * w.n) : 0; });
    const dauer = Math.max(0, ...wege.map(w => w.dauer));
    diagSegeln = { t0: performance.now(), felder: wege.map(w => w.n).join('+'), dauer, abgespielt: 'läuft', yacht: wege.map(w => w.i).join(','), arten: wege.map(w => w.teile.map(t => t.a).join('/')).join(' ') };
    let einmal = false;
    const fertig = wie => { if (einmal) return; einmal = true; if (diagSegeln) diagSegeln.abgespielt = wie || 'ja'; setTimeout(() => {
      segelLaeuft = false; faehrt = false;
      wege.forEach(w => { const el = yachtEls[w.i]; if (!el) return;
        const sv = el.firstElementChild, nk = (neu.skipper[w.i] || {}).kurs;   // Endrichtung fest setzen, sonst dreht die Yacht nach dem Abbrechen nochmal
        if (sv && nk != null) sv.style.transform = `rotate(${nk * 45}deg)`;
        el.getAnimations({ subtree: true }).forEach(x => x.cancel());
        requestAnimationFrame(() => el.classList.remove('segelt')); });
      const z = planSitzung ? planSitzung.zustand() : segelWartet; segelWartet = null;
      eigeneKamera = false; renderIpad(z || neu, true);
    }, 500); };
    if (!dauer) return fertig('nein (keine Animation möglich)');
    const laeufe = [];
    wege.forEach((w, wi) => {
      const el = yachtEls[w.i], svg = el.firstElementChild, n = w.n, sk = S.skipper[w.i] || neu.skipper[w.i];
      el.classList.add('segelt');
      // Drehung je Schritt über den kürzeren Weg, im ersten Drittel des Schritts; beim Versetzen bleibt der Bug
      const kurse = [];
      for (let j = 1; j <= n; j++) { const dr = Math.sign(w.p[j][0] - w.p[j - 1][0]), dc = Math.sign(w.p[j][1] - w.p[j - 1][1]); const h = DR.findIndex((x, q) => x === dr && DC[q] === dc); kurse.push(w.art[j - 1] === 'versetzt' || h < 0 ? null : h); }
      let winkel = (sk.kurs == null ? (kurse.find(h => h != null) || 0) : sk.kurs) * 45; const dreh = [{ offset: 0, transform: `rotate(${winkel}deg)` }];
      kurse.forEach((h, j) => { if (h == null) return; const d = ((h * 45 - winkel) % 360 + 540) % 360 - 180; const a = winkel; winkel += d;
        dreh.push({ offset: j / n, transform: `rotate(${a}deg)` }, { offset: Math.min(1, (j + 0.35) / n), transform: `rotate(${winkel}deg)` }); });
      dreh.push({ offset: 1, transform: `rotate(${winkel}deg)` });
      // Kielwasser wächst hinter der Yacht: je Abschnitt die Spur im Stil des Spielstands (gestrichelt bei Sprung,
      // Sturm, Versetzung), aufgedeckt von einer Maske, die sich Feld für Feld aufzieht
      const g = document.createElementNS(svgNs, 'g'); g.setAttribute('class', 'spuren spuren-neu'); ebeneEl.insertBefore(g, ebeneEl.firstChild);
      let s0 = 0;
      w.teile.forEach((t, ti) => {
        const q = t.p.map(([r, c]) => mitte(r, c)), lang = [0]; for (let j = 1; j < q.length; j++) lang.push(lang[j - 1] + Math.hypot(q[j].x - q[j - 1].x, q[j].y - q[j - 1].y));
        const L = lang[lang.length - 1] || 1, id = `kw-${w.i}-${ti}-${Date.now() % 1e6}`, pts = q.map(m => `${m.x.toFixed(1)},${m.y.toFixed(1)}`).join(' ');
        const strich = t.a === 'fahrt' ? '' : ` stroke-dasharray="${(CW * 0.35).toFixed(1)} ${(CW * 0.3).toFixed(1)}"`;
        g.insertAdjacentHTML('beforeend', `<mask id="${id}" maskUnits="userSpaceOnUse" x="-99999" y="-99999" width="199999" height="199999"><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${(CW * 0.5).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${L} ${L}" stroke-dashoffset="${L}"/></mask>`
          + `<polyline class="spur" data-art="${t.a}" mask="url(#${id})" points="${pts}" fill="none" stroke="${sk.farbe}" stroke-opacity=".35" stroke-width="${(CW * 0.3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${strich}/>`);
        const m = g.querySelector(`#${id} polyline`), schritte = q.length - 1, beginn = w.dauer * s0 / n, lauf = w.dauer * schritte / n;
        laeufe.push(() => m.animate(lang.map((l, j) => ({ offset: j / (lang.length - 1), strokeDashoffset: L - l })), { delay: beginn, duration: Math.max(1, lauf), easing: 'linear', fill: 'both' }));
        s0 += schritte;
      });
      laeufe.push(() => { if (svg && svg.animate) svg.animate(dreh, { duration: w.dauer, easing: 'linear', fill: 'forwards' }); });
      laeufe.push(() => el.animate(w.punkte.map(m => ({ left: m.x + 'px', top: m.y + 'px' })), { duration: w.dauer, easing: 'linear', fill: 'forwards' }).finished);
    });
    // Kamera braucht ihren Übergang, erst dann losfahren. Sicherheitsuhr: läuft die Animation nicht (Seite im Hintergrund),
    // gibt sie den Stand trotzdem frei.
    setTimeout(() => { const fin = laeufe.map(f => f()).filter(x => x && x.then); Promise.all(fin).then(() => fertig('ja'), () => fertig('abgebrochen')); }, 250);
    setTimeout(() => fertig('nein (Sicherheitsuhr, Seite im Hintergrund?)'), 250 + dauer + 1500);
  }

  /* FR-04, Änderung Dan: Halten setzt einen Wegpunkt (gefahren wird nicht). „Fahren“ segelt den ganzen Kurs ab
     (bis zum letzten Punkt, an dem die Fahrt enden darf). „Zurück“ löscht vor dem Fahren bis zum letzten Wegpunkt,
     ohne Wegpunkt die ganze Linie; ohne Linie nimmt es die letzte Fahrt zurück (bis „Zug beenden“). */
  function kursWegpunkt(j) {
    if (!kurs || !kurs.pfad[j]) return;
    kurs.wegpunkte = (kurs.wegpunkte || []).filter(k => k !== j).concat(j).sort((a, b) => a - b);
    kursSenden(); kursZeichnen();
  }
  // „Fahren“ (= Zug beenden, Dan): die Yacht segelt den Kurs sichtbar ab, dann geht segeln an den Kern.
  // Ohne Kurs bleibt sie liegen. Während des Absegelns ist die Karte an der Yacht weg.
  let faehrt = false;
  function kursFahren() {
    kursPruefen();
    if (faehrt) return;
    let bis = kurs ? kurs.pfad.length - 1 : -1; while (bis >= 0 && !kurs.pfad[bis].ok) bis--;
    if (kurs && kurs.pfad.length && bis < 0) { melde('Dort kann die Fahrt nicht enden.'); return; }
    if (bis >= 0) { kurs.pfad = kurs.pfad.slice(0, bis + 1); kursSenden(); }
    faehrt = bis >= 0; kurs = null; kursZeichnen();
    planAktion({ typ: 'segeln' });   // Absegeln und Pause zeigt renderIpad, bevor der neue Stand erscheint
  }
  function kursZurueck() {   // nur vor dem Fahren: bis zum letzten Wegpunkt, ohne Wegpunkt die ganze Linie
    kursPruefen();
    if (!kurs || !kurs.pfad.length) return;
    const wp = (kurs.wegpunkte || []).filter(k => k < kurs.pfad.length - 1);
    if (wp.length) { const k = Math.max(...wp); kurs.pfad.length = k + 1; kurs.wegpunkte = kurs.wegpunkte.filter(x => x <= k); kurs.halt = ''; }
    else kurs = null;
    kursSenden(); kursZeichnen();
  }

  /* FR-04 (Dan): Ist kein Punkt mehr übrig (oder verfallen sie im Etappenhafen, oder geht es nirgends mehr hin),
     stehen „Zug beenden“ und „Zurück“ direkt an der Yacht. Der Zug endet nie von selbst.
     Die Knöpfe liegen in der Plan-Ebene (wandern mit Kamera und Zoom) und behalten ihre Bildschirmgrösse
     (--kehr = 1/Zoom). Seite: quer zum Kurs, weg vom Rest der Linie und innerhalb des sichtbaren Bereichs.
     (Seit BUG-07 im Kantendock statt an der Yacht, siehe dockZeichnen.) */
  /* BUG-07 (Dan, „2 ja mach das“): Kantendock. Würfel, Ereignisstapel, Status und Knöpfe stehen fest an der Tischkante
     des Skippers am Zug, unten rechts (Gegenüber: oben links, gedreht). Die schwebende Karte an der Yacht entfällt.
     Würfeln-Phase: „Würfeln“ (ohne gekoppelte iPhones). Zugphase: „Zurück“ (nur mit Linie) und „Fahren“/„Liegen bleiben“.
     Optik und Lage: IMPECCABLE (styles.css „BUG-07 · KANTENDOCK“). */
  function yachtKnoepfe() { dockZeichnen(); }
  function dockZeichnen() {
    const el = $('#kantendock', ipad); if (!el) return;
    const z = S && S.zug;
    if (!z || startOffen || z.phase === 'sieg') { el.hidden = true; return; }
    el.hidden = false;
    const oben = S.sitz === 'gegen' && S.aktiv === 1, sk = aktiv();
    el.toggleAttribute('data-oben', oben);
    const zugPhase = (z.phase === 'ziehen' || z.phase === 'gesetzt') && !z.sprung;
    if (zugPhase) kursPruefen();
    const linie = !!(zugPhase && kurs && kurs.pfad && kurs.pfad.length);
    const wuerfelDa = !!z.augen && z.phase !== 'start' && z.phase !== 'aussetzen';
    const handys = !!(rtcPlan && rtcPlan.irgendwer());   // mit gekoppelten iPhones würfelt das iPhone
    let status = '', knoepfe = '';
    const k = (aktion, text, gelb, aus, extra) => `<button type="button" class="knopf ${gelb ? 'knopf-gelb' : 'knopf-hell'}" data-aktion="${aktion}"${extra || ''}${aus ? ' disabled' : ''}>${text}</button>`;
    const titel = (b, t) => `<b>${b}</b>${t || ''}`;
    // Hafenwahl auf dem Plan offen? (Sturm, Karte 022) Dann nur der Hinweis
    const wahl = hafenWahlListe();
    const dWarte = S.streng && G.wartefeld(z.start.r, z.start.c) && G.SF().durchFelder(G.wartefeld(z.start.r, z.start.c)).length;
    if (wahl.length && z.phase !== 'windkarte') {
      status = titel('Gleich weit', 'Tippe auf dem Plan den Hafen an.');
    } else if (z.phase === 'start') {
      const spi = !sk.spiMast && sk.spi.includes('sack');
      if (P.kannBelt(S)) status = titel(ORTE.beltTitel, 'Vor dem Würfeln 3 Felder nach Nord oder Süd?');
      else if (dWarte) status = titel('Wartefeld', `Nur mit einer 1 weiter (Wurf ${(z.warten || 0) + 1} von 3).`);
      else if (sk.angebot || nyhavnOffen(S.aktiv)) status = titel('Im Logbuch', 'Hafenkarten wählen');
      knoepfe = (P.kannBelt(S) ? k('belt', 'Nord', false, false, ' data-wert="nord"') + k('belt', 'Süd', false, false, ' data-wert="sued"') : '')
        + ((sk.angebot || nyhavnOffen(S.aktiv)) ? k('logbuch-oeffnen', 'Logbuch', false) : '')
        + (spi ? k('spi-setzen', 'Spi setzen', false, false, ` data-wer="${S.aktiv}"`) : sk.spiMast ? k('bergen', 'Spi bergen', false, false, ` data-wer="${S.aktiv}"`) : '')
        + k('wuerfeln', dWarte ? `Würfeln (${(z.warten || 0) + 1} von 3)` : 'Würfeln', true);   // Dan (BUG-15): Würfeln auch mit iPhones am iPad
      if (!status && S.ansicht === 'c' && handGekoppelt(S.aktiv)) status = titel(esc(sk.name) + ' ist dran', 'Würfeln am Handy');   // FR-10: in C ohne Knöpfe am iPad
    } else if (z.phase === 'warten' || z.phase === 'wartewahl') {
      status = titel('Wartefeld', `Keine 1 (Wurf ${z.warten || 1} von 3).`);
      knoepfe = k('warten-wuerfeln', `Nochmal würfeln (${(z.warten || 1) + 1} von 3)`, true, false, ` data-nach="${z.warten || 0}"`);
    } else if (z.phase === 'kartenstapel') {
      status = 'Eine 6: Ereigniskarte ziehen'; knoepfe = k('kurs-zurueck', 'Zurück', false, true) + k('kurs-fahren', 'Fahren', true, true);
    } else if (z.phase === 'karte') {
      const kt = P.ereigniskarte(z.karte);
      status = titel(esc(kt.titel), esc(P.wirkungText(S, z.wirkung)));
      knoepfe = kartenKnoepfe(z.wirkung);
    } else if (z.phase === 'windstapel') {
      status = 'Eine 5: Windkarte ziehen';
    } else if (z.phase === 'windkarte') {
      const kw = P.windkarte(z.windkarte), offen = S.sturm && S.sturm.wahl && S.sturm.wahl.length;
      const kutter = offen && S.sturm.wahl.find(w => w.art === 'kutterstag');
      status = titel(esc(kw.titel), offen ? (kutter ? 'Kutterstag: gelben Punkt oder Hafen auf dem Plan antippen.' : 'Tippe auf dem Plan den Hafen an.') : `Wind jetzt aus ${RICHTUNG[S.wind]}.`);
      knoepfe = k('fertig', 'Weiter', true, !!offen);
    } else if (z.phase === 'ausweichen') {
      status = titel('Ausweichen', '3 Felder quer zum Kurs.');
      knoepfe = ausweichZiele().map(t => k('ausweichen', (t.seite === 'backbord' ? 'Backbord' : 'Steuerbord') + (t.ok ? '' : ' (aussetzen)'), t.ok, false, ` data-wert="${t.seite}"`)).join('');
    } else if (z.phase === 'nichts') {
      status = titel(z.karte ? esc(P.ereigniskarte(z.karte).titel) : 'Zug zu Ende', esc(z.notiz || ''));
      knoepfe = k('fertig', 'Weiter', true);
    } else if (z.phase === 'aussetzen') {
      status = titel(esc(sk.name) + ' setzt aus', 'Diese Runde bleibt die Yacht liegen.');
      knoepfe = k('fertig', 'Weiter', true);
    } else if ((z.phase === 'ziehen' || z.phase === 'gesetzt') && z.sprung) {   // Ereigniskarte hat die Yacht versetzt
      status = titel('Yacht versetzt', esc(G.hafenAuf(sk.pos.r, sk.pos.c) ? 'Nach ' + G.hafenAuf(sk.pos.r, sk.pos.c).n + '.' : ''));
      knoepfe = k('fertig', 'Weiter', true);
    } else if (zugPhase && !z.linie) {   // Sonderstart mit gelben Wahlpunkten
      status = z.gezogen ? 'Yacht gesetzt' : 'Gelben Punkt wählen';
      knoepfe = k('zurueck', 'Zurück', false, !z.gezogen) + k('fertig', z.gezogen ? 'Fahren' : (z.warten ? 'Weiter' : 'Liegen bleiben'), true, !z.gezogen && P.liegenVerboten(S));
    } else if (zugPhase) {
      if (linie) {
        const e = kurs.pfad[kurs.pfad.length - 1], rest = Math.max(0, z.punkte - e.l.d);
        const hf = G.hafenAuf(e.r, e.c), nz = naechstesZiel(sk), etappe = hf && nz && nz.n === hf.n;
        const ausser = hf && !etappe && sk.route.some(x => x.n === hf.n && !x.erreicht);   // Dan: Etappe ausser der Reihe = 2× aussetzen
        status = etappe ? 'Etappenhafen ' + esc(hf.n) : ausser ? titel('Ausser der Reihe: 2× aussetzen', esc(hf.n)) : (rest === 1 ? '1 Punkt' : rest + ' Punkte') + ' bleiben';
      } else status = !z.ziele || !z.ziele.length ? 'Kein Feld erreichbar' : `${z.punkte === 1 ? '1 Punkt' : z.punkte + ' Punkte'} · Kurs ziehen`;
      knoepfe = (sk.spiMast ? k('bergen', 'Spi bergen', false, faehrt, ` data-wer="${S.aktiv}"`) : '')
        + k('kurs-zurueck', 'Zurück', false, !linie || faehrt) + k('kurs-fahren', linie ? 'Fahren' : 'Liegen bleiben', true, faehrt || (!linie && P.liegenVerboten(S)));
    }
    const stapel = el.querySelector('.kartenstapel');   // den laufenden Stapel nicht neu aufbauen (seine Animation)
    // FR-10: Rückweg nach A, solange das iPad C zeigt (sichtbar nur bei #ipad[data-ansicht="c"], Optik IMPECCABLE)
    const zuA = S.ansicht === 'c' ? '<button type="button" class="rundknopf ansicht-knopf" data-aktion="ansicht" data-wert="a" aria-label="Zur Ansicht A">Ansicht A</button>' : '';
    el.innerHTML = `${wuerfelDa ? '<div class="dock-wuerfel" aria-hidden="true"></div>' : ''}<p class="dock-status">${status}</p><div class="dock-knoepfe">${knoepfe}</div>${zuA}`;
    if (stapel) el.insertBefore(stapel, el.querySelector('.dock-status'));
  }
  const nyhavnOffen = i => { const h = nyhavnHtml(i); return !!h; };
  /* Hafenwahl auf dem Plan (Dan): Sind mehrere Häfen gleich nah (Sturm, Karte 022), werden sie gelb pulsierend mit Namen
     auf dem Plan gezeigt und sind antippbar; die Kamera holt alle ins Bild. Optik: .hafen-wahl (IMPECCABLE). */
  function hafenWahlListe() {
    const z = S && S.zug, out = [];
    if (!z) return out;
    if (z.phase === 'windkarte' && S.sturm && S.sturm.wahl) S.sturm.wahl.forEach(w => w.haefen.forEach(h => out.push({ hafen: h, wer: w.i, art: 'sturm' })));
    if (z.phase === 'karte' && z.wirkung && z.wirkung.typ === 'sprungNaechster') {
      const n = G.naechsteHaefen(posE(aktiv()), !!S.streng);
      if (n && n.haefen.length > 1) n.haefen.forEach(h => out.push({ hafen: h, art: 'karte' }));
    }
    return out;
  }
  let hafenWahlKamera = null;
  function hafenWahlZeichnen() {
    const box = $('#hafenwahl', ipad); if (!box) return;
    const liste = S ? hafenWahlListe() : [];
    box.innerHTML = liste.map(w => { const h = G.hafenNach(w.hafen), m = mitte(h.r, h.c);
      return `<button type="button" class="hafen-wahl" style="left:${m.x}px;top:${m.y}px" data-name="${esc(w.hafen)}" data-aktion="hafen-waehlen" data-hafen="${esc(w.hafen)}"${w.wer != null ? ` data-wer="${w.wer}"` : ''}>${esc(w.hafen)}</button>`; }).join('');
    // Kamera einmal pro Wahl auf alle Kandidaten
    const schluessel = liste.map(w => w.hafen + (w.wer != null ? w.wer : '')).join(',');
    if (liste.length && schluessel !== hafenWahlKamera) {
      hafenWahlKamera = schluessel;
      const ms = liste.map(w => { const h = G.hafenNach(w.hafen); return mitte(h.r, h.c); }).concat(S.skipper.filter((_, i) => liste.some(w => w.wer === i || w.wer == null && i === S.aktiv)).map(o => mitte(o.pos.r, o.pos.c)));
      const x0 = Math.min(...ms.map(m => m.x)), x1 = Math.max(...ms.map(m => m.x)), y0 = Math.min(...ms.map(m => m.y)), y1 = Math.max(...ms.map(m => m.y));
      const s = Math.max(Math.min(VW / BW, VH / BH), Math.min(3, (VW - 360) / Math.max(1, x1 - x0), (VH - 320) / Math.max(1, y1 - y0)));
      eigeneKamera = true; setzeKamera({ s, tx: VW / 2 - (x0 + x1) / 2 * s, ty: VH / 2 - (y0 + y1) / 2 * s });
    }
    if (!liste.length) hafenWahlKamera = null;
  }



  /* ---------- FR-05: Karten vom Stapel ziehen (iPad) ----------
     Der Stapel ist nur da, solange eine Karte fällig ist (Phase kartenstapel bzw. windstapel). Gezogen wird auf dem
     iPad per Wisch über die oberste Karte (> 50 px) oder Antippen (< 6 px), dazwischen federt sie zurück (Dan).
     Erst dann zieht der Kern (karte_ziehen). Kein Knopf auf dem iPhone oder in der Handleiste.
     Markup und Optik: IMPECCABLE (styles.css „FR-05 · KARTENSTAPEL“):
       .kartenstapel[data-art=ereignis|wind][data-zustand=kommt|bereit|weg] style="--x;--y;--dreh"
         > .stapel-karte ×3, button.stapel-oben, span.stapel-schild
     Nach dem Ziehen: .karten-buehne.vom-stapel mit --von-x/--von-y (Flug in die Mitte).
     Lage leicht änderbar: stapelOrt() liefert die linke obere Ecke in #ipad-px (FR-06/FR-07 können das ändern). */
  const STAPEL = { ereignis: { w: 250, h: 188 }, wind: { w: 240, h: 180 }, abstand: 18, ueberKante: 16, wisch: 50, tipp: 6 };
  let stapelEl = null, stapelZuletzt = null;
  function stapelOrt(art) {
    const gegen = S.sitz === 'gegen' && S.aktiv === 1, g = STAPEL[art];
    const ip = ipad.getBoundingClientRect(), sc = ip.width / VW || 1;
    if (art === 'wind') {   // seitlich neben der Windrose, zur Planmitte hin, 18 px Abstand
      const r = $('#windrose', ipad).getBoundingClientRect();
      const links = (r.left - ip.left) / sc, rechts = (r.right - ip.left) / sc, my = (r.top + r.height / 2 - ip.top) / sc;
      const nachRechts = (links + rechts) / 2 < VW / 2;
      // nicht aus dem iPad ragen: oben mindestens 14 px, unten über der Leiste (IMPECCABLE)
      const leisteU = !ipad.hasAttribute('data-hand-oben') ? leisteHoehe() : 0;
      const y = Math.min(Math.max(14, my - g.h / 2), VH - leisteU - 14 - g.h);
      return { x: nachRechts ? rechts + STAPEL.abstand : links - STAPEL.abstand - g.w, y, w: g.w, h: g.h, dreh: gegen ? 180 : 0 };
    }
    // Ereignis: an der Tischkante des Skippers am Zug, rechts aus seiner Sicht, 16 px über der Leiste
    const oben = gegen || (HOT && ipad.hasAttribute('data-hand-oben'));
    // FR-07: Leiste versteckt → dort, wo „Würfeln“ stand: 18 px vom Rand, 60 px von der Kante (über der Griffzone)
    if (HOT && ipad.dataset.hand === 'versteckt') return oben ? { x: STAPEL.abstand, y: 60, w: g.w, h: g.h, dreh: gegen ? 180 : 0 } : { x: VW - STAPEL.abstand - g.w, y: VH - 60 - g.h, w: g.w, h: g.h, dreh: 0 };
    const leiste = HOT && handEl ? handEl : $(gegen ? '.kante-oben' : '.kante-unten', ipad);
    const kante = leiste ? leiste.getBoundingClientRect().height / sc : 70;
    return oben ? { x: STAPEL.abstand, y: kante + STAPEL.ueberKante, w: g.w, h: g.h, dreh: gegen ? 180 : 0 }
      : { x: VW - STAPEL.abstand - g.w, y: VH - kante - STAPEL.ueberKante - g.h, w: g.w, h: g.h, dreh: 0 };
  }
  function stapelZeichnen() {
    const z = S && S.zug, art = z && z.phase === 'kartenstapel' ? 'ereignis' : z && z.phase === 'windstapel' ? 'wind' : null;
    if (!art) {
      if (stapelEl && stapelEl.dataset.zustand !== 'weg') {   // gezogen: gleitet hinaus, die offene Karte fliegt in die Mitte
        const el = stapelEl; el.dataset.zustand = 'weg'; stapelEl = null;
        setTimeout(() => el.remove(), 600);
        if (stapelZuletzt && S && S.karteOffen) {
          const o = stapelZuletzt;
          buehneEl.style.setProperty('--von-x', (o.x + o.w / 2 - VW / 2) + 'px'); buehneEl.style.setProperty('--von-y', (o.y + o.h / 2 - VH / 2) + 'px');
          buehneEl.classList.remove('vom-stapel'); void buehneEl.offsetWidth; buehneEl.classList.add('vom-stapel');
          clearTimeout(buehneEl._stapel); buehneEl._stapel = setTimeout(() => buehneEl.classList.remove('vom-stapel'), 1200);
        }
      }
      stapelZuletzt = null;
      return;
    }
    if (!stapelEl || stapelEl.dataset.art !== art || !stapelEl.isConnected) {
      if (stapelEl) stapelEl.remove();
      const name = art === 'wind' ? 'Windkarte' : 'Ereigniskarte';
      stapelEl = document.createElement('div');
      stapelEl.className = 'kartenstapel'; stapelEl.dataset.art = art; stapelEl.dataset.zustand = 'kommt';
      stapelEl.innerHTML = `<div class="stapel-karte"></div><div class="stapel-karte"></div><div class="stapel-karte"></div>
        <button type="button" class="stapel-oben" aria-label="${name} ziehen"></button><span class="stapel-schild">${name} ziehen</span>`;
      const dock = art === 'ereignis' && $('#kantendock', ipad);
      if (dock && !dock.hidden) dock.insertBefore(stapelEl, dock.querySelector('.dock-status'));   // BUG-07: im Kantendock
      else ipad.insertBefore(stapelEl, $('#hud', ipad));
      bindeStapel(stapelEl);
      const el = stapelEl; setTimeout(() => { if (el.dataset.zustand === 'kommt') el.dataset.zustand = 'bereit'; }, 450);
    }
    if (stapelEl.parentElement && stapelEl.parentElement.id === 'kantendock') {   // im Dock: Lage macht das CSS; Mitte für den Flug merken
      const ip = ipad.getBoundingClientRect(), r = stapelEl.getBoundingClientRect(), sc = ip.width / VW || 1;
      stapelZuletzt = { x: (r.left - ip.left) / sc, y: (r.top - ip.top) / sc, w: r.width / sc, h: r.height / sc, dreh: 0 };
      stapelEl.style.setProperty('--dreh', '0deg');
      return;
    }
    const o = stapelOrt(art); stapelZuletzt = o;
    stapelEl.style.setProperty('--x', o.x + 'px'); stapelEl.style.setProperty('--y', o.y + 'px'); stapelEl.style.setProperty('--dreh', o.dreh + 'deg');
  }
  function bindeStapel(el) {
    const oben = el.querySelector('.stapel-oben');
    let zug = null;
    oben.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      zug = { id: e.pointerId, x: e.clientX, y: e.clientY, weit: 0 };
      try { oben.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      oben.classList.add('zieht');
    });
    oben.addEventListener('pointermove', e => {
      if (!zug || e.pointerId !== zug.id) return;
      const sc = ipad.getBoundingClientRect().width / VW || 1;
      let dx = (e.clientX - zug.x) / sc, dy = (e.clientY - zug.y) / sc;
      zug.weit = Math.hypot(dx, dy);
      if (el.style.getPropertyValue('--dreh') === '180deg') { dx = -dx; dy = -dy; }   // gedrehter Stapel: Karte folgt dem Finger
      oben.style.translate = `${dx}px ${dy}px`;
    });
    const los = e => {
      if (!zug || e.pointerId !== zug.id) return;
      const war = zug; zug = null;
      oben.classList.remove('zieht'); oben.style.translate = '';
      // Wisch (> 50 px) oder Antippen (< 6 px) zieht; dazwischen federt sie zurück. Abbruch durch iOS zählt nur als Tipp.
      if ((war.weit > STAPEL.wisch && e.type === 'pointerup') || war.weit < STAPEL.tipp) planAktion({ typ: 'karte_ziehen' });
    };
    oben.addEventListener('pointerup', los); oben.addEventListener('pointercancel', los);
    oben.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); });   // gezogen wird über pointerup, nicht doppelt
  }

  function bindePlan() {
    let start = null;
    /* Zwei-Finger-Zoom auf dem iPad-Plan (Dan: „zoomen mit den Fingern“). Der Plan hat touch-action:none, darum
       ein eigener Pinch über Pointer Events. Er steht vor allen anderen Handlern: Sobald ein zweiter Finger dazukommt,
       brechen Kurslinie, Halten und Verschieben ab; der Punkt zwischen den Fingern bleibt unter den Fingern.
       Zoom-Grenzen: ganzer Plan (passend) bis 5-fach. Safari: gesturestart/-change unterdrückt, sonst zoomt die Seite. */
    /* Ziele, auf denen der Plan keine Geste beginnt (und den Zeiger nicht einfängt): Bedienelemente und Overlays.
       Nachtprüfung: Ohne #umplanen und Knöpfe holte sich der Plan den Zeiger, „Fertig“/„Verwerfen“ bekamen kein click. */
    const PLAN_FREI = '.hud > *, .karten-buehne.offen, .pruef-leiste, .handkante, #ueber > *, .windrose-overlay, .kantendock, .kartenstapel, .leisten-griff, .hafen-wahl, button, a, input, select, label, [role=dialog], #umplanen, .hk-einst, .hk-zahnrad, #hafenwahl > *';
    const finger = new Map(); let pinch = null;
    const ausserhalb = e => e.target.closest(PLAN_FREI);
    const pinchLage = () => { const p = [...finger.values()], r = ipad.getBoundingClientRect(), sc = r.width / VW || 1;
      return { x: ((p[0].x + p[1].x) / 2 - r.left) / sc, y: ((p[0].y + p[1].y) / 2 - r.top) / sc, abst: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / sc }; };
    ipad.addEventListener('pointerdown', e => {
      if (ausserhalb(e)) return;
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) {
        // zweiter Finger: laufende Geste abbrechen (Linie bleibt, wie sie war), Pinch beginnen
        if (kursGeste) { kursGeste = null; haltenAbbrechen(); kursZeichnen(); }
        start = null;
        finger.forEach((_, id) => { try { ipad.setPointerCapture(id); } catch (_) { /* */ } });
        pinch = { a: pinchLage(), k: { ...kamera } };
        e.stopImmediatePropagation();
      } else if (finger.size > 2) e.stopImmediatePropagation();
    }, true);
    ipad.addEventListener('pointermove', e => {
      if (!finger.has(e.pointerId)) return;
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch || finger.size < 2) return;
      e.stopImmediatePropagation();
      const b = pinchLage(), k0 = pinch.k;
      const smin = Math.min(VW / BW, VH / BH), smax = 5;
      const s = Math.max(smin, Math.min(smax, k0.s * (pinch.a.abst ? b.abst / pinch.a.abst : 1)));
      const wx = (pinch.a.x - k0.tx) / k0.s, wy = (pinch.a.y - k0.ty) / k0.s;   // Weltpunkt zwischen den Fingern beim Start
      eigeneKamera = true;
      setzeKamera({ s, tx: b.x - wx * s, ty: b.y - wy * s }, true);
    }, true);
    const fingerWeg = e => {
      if (!finger.delete(e.pointerId)) return;
      if (pinch) { e.stopImmediatePropagation(); if (finger.size < 2) { pinch = null; start = null; if (S) planEl.style.setProperty('--k', (1 / Math.pow(kamera.s, 0.65)).toFixed(3)); yachtKnoepfe(); } }
    };
    ipad.addEventListener('pointerup', fingerWeg, true); ipad.addEventListener('pointercancel', fingerWeg, true);
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
    // FR-04: Kurslinie hat Vorrang vor dem Verschieben der Karte.
    // Finger auf der Yacht: neue Linie ziehen. Auf dem Linienende: halten fährt, ziehen verlängert.
    // Auf einem anderen Linienpunkt: halten fährt bis dorthin. Trefferzone grosszügig (mind. 30 px am Bildschirm),
    // Zittern bis 14 px bricht nichts ab. Ein pointercancel von iOS (langer Druck) bricht das Halten NICHT ab,
    // nur ein früheres Loslassen oder echtes Ziehen.
    const TOL = 14;
    ipad.addEventListener('pointerdown', e => {
      if (kursGeste || !linieAktiv() || e.target.closest(PLAN_FREI)) return;
      kursPruefen();
      const z = S.zug, f = zelleBei(e), fac = planEl.getBoundingClientRect().width / BW;
      const R0 = Math.max(30, CW * fac * 0.9);   // Trefferradius in Bildschirm-px
      const weit = (r, c) => Math.hypot(((B.cell.x0 + (c + 0.5) * B.cell.w) * BW - f.bx) * fac, ((B.cell.y0 + (r + 0.5) * B.cell.h) * BH - f.by) * fac);
      let j = -1, dj = 1e9;
      if (kurs) kurs.pfad.forEach((p, k) => { const d = weit(p.r, p.c); if (d < R0 && d <= dj) { dj = d; j = k; } });   // bei Gleichstand der spätere Punkt
      const dy = weit(z.lauf.r, z.lauf.c), aufYacht = dy < R0 && dy < dj;
      if (!aufYacht && j < 0) return;
      e.stopImmediatePropagation(); try { ipad.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      const amEnde = j >= 0 && j === kurs.pfad.length - 1;
      if (aufYacht) { kurs = { basis: JSON.stringify(z.lauf) + S.zugNr, pfad: [], halt: '', wegpunkte: [], stand: planStand(z) }; kursZeichnen(); }
      kursGeste = { id: e.pointerId, x: e.clientX, y: e.clientY, bewegt: false, zeichnen: aufYacht || amEnde, los: false };
      if (j >= 0) haltenStart(j);
    }, true);
    ipad.addEventListener('pointermove', e => {
      if (!kursGeste || e.pointerId !== kursGeste.id) return;
      e.stopImmediatePropagation();
      if (!kursGeste.bewegt && Math.hypot(e.clientX - kursGeste.x, e.clientY - kursGeste.y) > TOL) { kursGeste.bewegt = true; haltenAbbrechen(); }
      if (!kursGeste.bewegt || !kursGeste.zeichnen || !kurs) return;
      const f = zelleBei(e); kursNach(f.bx, f.by); kursZeichnen();
    }, true);
    const kursLos = e => {
      if (!kursGeste || e.pointerId !== kursGeste.id) return;
      e.stopImmediatePropagation();
      const war = kursGeste; kursGeste = null;
      if (e.type === 'pointerup' && !war.bewegt) haltenAbbrechen();   // zu früh losgelassen: nicht fahren
      if (war.bewegt && kurs && !kurs.pfad.length) { if (kurs.halt) melde(kurs.halt); kurs = null; }   // kein Schritt möglich: Grund als Meldung
      if (war.bewegt) kursSenden();
      if (!halten) kursZeichnen();
    };
    ipad.addEventListener('pointerup', kursLos, true); ipad.addEventListener('pointercancel', kursLos, true);
    // Langer Druck: kein Kontextmenü (Bild sichern, Auswahl) über dem Plan, solange die Linie gilt
    ipad.addEventListener('contextmenu', e => { if (linieAktiv() && !e.target.closest('.hud > *, .handkante')) e.preventDefault(); });
    ipad.addEventListener('pointerdown', e => {
      if (e.target.closest(PLAN_FREI)) return;
      start = { x: e.clientX, y: e.clientY, k: { ...kamera }, bewegt: false, sc: ipad.getBoundingClientRect().width / VW };
      try { ipad.setPointerCapture(e.pointerId); } catch (_) { /* Safari: synthetische Zeiger */ }
    });
    ipad.addEventListener('pointermove', e => {
      if (!start) return;
      const dx = (e.clientX - start.x) / start.sc, dy = (e.clientY - start.y) / start.sc;
      if (Math.hypot(dx, dy) > 8) start.bewegt = true;
      if (start.bewegt && (BW * kamera.s > VW + 1 || BH * kamera.s > VH + 1)) { eigeneKamera = true; setzeKamera({ s: start.k.s, tx: start.k.tx + dx, ty: start.k.ty + dy }, true); }
    });
    ipad.addEventListener('pointerup', e => {
      if (!start) return;
      const war = start; start = null;
      if (war.bewegt || !S) return;
      if (HOT && ipad.dataset.hand === 'offen' && !startOffen) { leisteSetzen('versteckt'); return; }   // FR-07: Tipp auf den Plan schliesst die Leiste
      const rect = planEl.getBoundingClientRect();
      const bx = (e.clientX - rect.left) / rect.width * BW, by = (e.clientY - rect.top) / rect.height * BH;
      const c = Math.floor((bx / BW - B.cell.x0) / B.cell.w), r = Math.floor((by / BH - B.cell.y0) / B.cell.h);
      if (OS.pruefen && OS.pruefen.an()) return OS.pruefen.tippe(r, c);
      const z = S.zug;
      if ((z.phase === 'ziehen' || z.phase === 'gesetzt') && z.linie && reichAn(aktiv())) {
        // gelber Punkt (Dan: „setze“): direktester erlaubter Kurs dorthin; die Linie erscheint und die Yacht fährt sofort los
        if (z.ziele && z.ziele.includes(r * C + c) && !faehrt) {
          const M = P.fahrtModell(S), w = M.direkt(z.lauf, r * C + c, l => P.fahrtEndeOk(S, M, l));
          if (w) { kurs = kursAus(w.map(l => [l.r, l.c])); kursSenden(); kursZeichnen(); const k0 = kurs; setTimeout(() => { if (kurs === k0) kursFahren(); }, 300); }
        }
      } else if ((z.phase === 'ziehen' || z.phase === 'gesetzt') && !z.linie) planAktion({ typ: 'setzen', r, c });
      const kw = z.phase === 'windkarte' && S.sturm && (S.sturm.wahl || []).find(w => w.art === 'kutterstag' && w.ziele.includes(r * C + c));
      if (kw) planAktion({ typ: 'sturm_setzen', skipper: kw.i, r, c });
    });
  }

  /* FR-12: Ein Spielstand gehört zu seinem Planpaket. Kommt ein Stand für einen anderen (spielbaren) Plan an
     (gekoppeltes Handy, anderer Tab), merkt sich das Gerät den Plan und lädt neu: Der Kern rechnet je Seite mit einem Plan. */
  let planWechsel = false;
  function planFremd(Z) {
    if (!Z || !Z.plan || Z.plan === PLAN.id) return false;
    // Nicht neu laden, wenn ?plan den Plan erzwingt oder diese Seite gerade erst für diesen Plan neu geladen wurde (keine Schleife)
    const marke = 'ostsee-segeln.planwechsel', vor = JSON.parse(sessionStorage.getItem(marke) || 'null');
    const eben = vor && vor.plan === Z.plan && Date.now() - vor.zeit < 10000;
    if (!planWechsel && !q.get('plan') && !eben && OS.plaene.spielbar(Z.plan)) {
      planWechsel = true; OS.plaene.merken(Z.plan); sessionStorage.setItem(marke, JSON.stringify({ plan: Z.plan, zeit: Date.now() })); location.reload();
    }
    return true;
  }
  function renderIpad(neu, frei) {
    if (planFremd(neu)) return;
    if (segelLaeuft && !frei) { segelWartet = neu; return; }   // während des Absegelns: neuen Stand zurückhalten
    if (!frei && planEl && S && neu) { const w = segelWeg(S, neu); if (w) return segelnZeigen(w, neu); }
    S = neu || null;
    if (!planEl || gebautFuer !== (S ? S.skipper.length : 0)) baueIpad();
    masse();
    planEl.style.width = BW + 'px'; planEl.style.height = BH + 'px';
    ipad.style.setProperty('--rand', Math.max(14, (1 - 5136 / 5315) * BH + 8) + 'px');   // HUD über der Gradskala
    ebeneEl.setAttribute('viewBox', `0 0 ${BW} ${BH}`);
    if (!S) {   // noch keine Partie: nur der Plan und der Startbildschirm
      windEl.style.transform = 'rotate(90deg)';
      $('#hafenwuerfel', ipad).innerHTML = ''; ebeneEl.innerHTML = ''; hudEl.innerHTML = ''; buehneEl.classList.remove('offen');
      kameraNachZustand();
      if (HOT) renderHotseat();
      roseEinpassen();
      if (OS.pruefen) OS.pruefen.zeichne(BW, BH, CW, CH);
      return;
    }
    const z = S.zug, sk = aktiv();
    // Yachten (mehrere im selben Hafenfeld leicht versetzt)
    const belegt = {};
    S.skipper.forEach((s, i) => {
      const m = mitte(s.pos.r, s.pos.c), el = yachtEls[i], k = s.pos.r * C + s.pos.c, n = belegt[k] = (belegt[k] || 0) + 1;
      el.style.left = (m.x + (n - 1) * CW * 0.45) + 'px'; el.style.top = (m.y - (n - 1) * CH * 0.2) + 'px';
      el.firstElementChild.style.transform = `rotate(${s.kurs * 45}deg)`;
      el.classList.toggle('aktiv', i === S.aktiv);
    });
    yachtKnoepfe();
    stapelZeichnen();
    hafenWahlZeichnen();
    // Wind: Pfeil zeigt, wohin der Wind weht
    const ziel = (S.wind * 45 + 180) % 360;
    if (windWinkel === null) windWinkel = ziel;
    else { let d = ((ziel - windWinkel) % 360 + 540) % 360 - 180; if (d === -180 && z.windkarte != null && P.windkarte(z.windkarte).dreh > 0) d = 180; windWinkel += d; }
    windEl.style.transform = `rotate(${windWinkel}deg)`;
    $('#windrose', ipad).setAttribute('aria-label', 'Wind aus ' + RICHTUNG[S.wind]);
    // Hafenwürfel
    const w = [];
    S.skipper.forEach((s, i) => s.route.forEach(x => {
      if (x.erreicht) return; const h = G.hafenNach(x.n); if (!h) return;
      const g = CW * 0.62, left = (B.cell.x0 + h.c * B.cell.w) * BW - g * 0.35 + i * g * 0.75, top = (B.cell.y0 + h.r * B.cell.h) * BH - g * 0.35 + i * g * 0.3;
      w.push(`<span class="wuerfel-hafen"${i !== S.aktiv ? ' data-andere' : ''} title="${esc(x.n)} · ${esc(s.name)}" style="left:${left}px;top:${top}px;width:${g}px;height:${g}px;background:${s.farbe}"></span>`);
    }));
    $('#hafenwuerfel', ipad).innerHTML = w.join('');
    // Ebene: Kielwasser (FR-04, Dan), Sturmgebiet, Reichweite, Zielringe. Die Spur liegt ganz unten,
    // unter Punkten, Kurslinie und Yachten (die Yachten sind eigene Elemente darüber).
    let svg = spurSvg();
    if (z.phase === 'windkarte' && S.sturm) {
      for (let r = 0; r < G.R; r++) for (let c = 0; c < C; c++) {
        if (G.feld(r, c) === '#' || !G.imSturm(S.sturm.karte, r, c)) continue;
        svg += `<rect class="sturm-feld" x="${(B.cell.x0 + c * B.cell.w) * BW}" y="${(B.cell.y0 + r * B.cell.h) * BH}" width="${CW}" height="${CH}" fill="rgba(248,27,80,.3)"/>`;
      }
      S.sturm.folgen.forEach(f => { if (!f.hafen) return; const h = G.hafenNach(f.hafen), m = mitte(h.r, h.c); svg += `<circle class="ziel-ring" cx="${m.x}" cy="${m.y}" r="${CW * 0.85}" stroke="#fff"/>`; });
      (S.sturm.wahl || []).forEach(w => {
        w.haefen.forEach(n => { const h = G.hafenNach(n), m = mitte(h.r, h.c); svg += `<circle class="ziel-ring puls" cx="${m.x}" cy="${m.y}" r="${CW * 0.85}" stroke="#fff"/>`; });
        if (w.art === 'kutterstag') w.ziele.forEach(k => { const m = mitte((k / C) | 0, k % C); svg += `<circle class="reich-punkt" cx="${m.x}" cy="${m.y}" r="${CW * 0.17}"/>`; });
      });
    }
    if (z.phase === 'ausweichen') {   // 017: die beiden möglichen Zielfelder; Land/Untiefe rot mit „Aussetzen“
      ausweichZiele().forEach(t => {
        const m = mitte(t.r, t.c);
        if (t.ok) svg += `<circle class="ziel-ring" cx="${m.x}" cy="${m.y}" r="${CW * 0.85}" stroke="#fff"/>`;
        else svg += `<circle class="ziel-ring ziel-land" cx="${m.x}" cy="${m.y}" r="${CW * 0.85}" stroke="#F81B50" stroke-dasharray="${CW * 0.3} ${CW * 0.2}"/>`
          + `<text class="ziel-land-text" x="${m.x}" y="${m.y + CW * 1.5}" text-anchor="middle" font-size="${CW * 0.7}" font-weight="700" fill="#F81B50" stroke="#fff" stroke-width="${CW * 0.12}" paint-order="stroke">Aussetzen</text>`;
      });
    }
    if ((z.phase === 'ziehen' || z.phase === 'gesetzt') && z.ziele && (!z.linie || reichAn(sk))) {
      z.ziele.forEach(i => { const m = mitte((i / C) | 0, i % C); svg += `<circle class="reich-punkt" cx="${m.x}" cy="${m.y}" r="${CW * 0.17}"/>`; });
      const ziele = offeneRoute(sk).map(x => x.n);
      if (!ziele.length) ziele.push(ZIEL);
      ziele.forEach(n => {
        const felder = G.FELDER_VON_HAFEN[n] || [], h = G.hafenNach(n);
        if (h && felder.some(j => z.ziele.includes(j))) { const m = mitte(h.r, h.c); svg += `<circle class="ziel-ring puls" cx="${m.x}" cy="${m.y}" r="${CW * 0.85}" stroke="#fff"/>`; }
      });
      const st = mitte(z.start.r, z.start.c);
      svg += `<circle cx="${st.x}" cy="${st.y}" r="${CW * 0.22}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 2"/>`;
    }
    kursPruefen();
    ebeneEl.innerHTML = svg + `<g id="kurs-ebene">${kursSvg()}</g>`;
    kameraNachZustand();

    // HUD
    const gegen = S.sitz === 'gegen';
    const marke = (s, i) => `<div class="skipper-marke${i === S.aktiv ? ' dran' : ''}"><span class="punkt" style="background:${s.farbe}"></span><b>${esc(s.name)}</b><span>${s.route.filter(x => x.erreicht).length}/${s.route.length} Häfen · ${s.spi.filter(x => x === 'sack').length} Spi im Sack${s.spiMast ? ' · Spi gesetzt' : ''}</span></div>`;
    const tafel = HOT ? '' : wurftafel();
    const unten = gegen ? [0] : [0, 1], oben = gegen ? [1] : [];
    const tafelUnten = !gegen || S.aktiv === 0;
    const siegKnopf = HOT && z.phase === 'sieg' && siegVersteckt
      ? `<button type="button" class="rundknopf" data-aktion="sieg-zeigen" aria-label="Sieger zeigen" title="Sieger zeigen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 20h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/></svg></button>` : '';
    const koppelnKnopf = rtcPlan ? `<button type="button" class="rundknopf" data-aktion="koppeln" aria-label="Handys koppeln" title="Handys koppeln"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg></button>` : '';
    const klackKnopf = `<button type="button" class="rundknopf" data-aktion="klack" aria-pressed="${klackAn}" aria-label="Würfelgeräusch ${klackAn ? 'an' : 'aus'}" title="Würfelgeräusch ${klackAn ? 'ausschalten' : 'einschalten'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/>${klackAn ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg></button>`;
    const diagKnopf = `<button type="button" class="rundknopf" data-aktion="diagnose" aria-label="Diagnose" title="Diagnose (Ton, Bewegung, Würfel)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg></button>`;
    const neuKnopf = HOT ? `<button type="button" class="rundknopf" data-aktion="neues-spiel" aria-label="Neues Spiel" title="Neues Spiel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4"/></svg></button>` : '';
    const menue = `<button type="button" class="rundknopf" data-aktion="sitz" aria-pressed="${gegen}" aria-label="Sitzordnung: ${gegen ? 'gegenüber' : 'nebeneinander'}" title="Sitzordnung umschalten">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${gegen ? '<path d="M8 3h8M8 21h8M4 8v8h16V8z"/>' : '<path d="M6 20h4M14 20h4M4 7v9h16V7z"/>'}</svg>
        </button>
        <button type="button" class="rundknopf" data-aktion="zoom" aria-pressed="${S.zoom}" aria-label="${S.zoom ? 'Ganzer Plan' : 'Zur Yacht'}" title="${S.zoom ? 'Ganzer Plan' : 'Zur Yacht'}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${S.zoom ? '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' : '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8v6M8 11h6"/>'}</svg>
        </button>${siegKnopf}${klackKnopf}${koppelnKnopf}${diagKnopf}${neuKnopf}
        <label class="reich-schalter" title="Gilt für ${esc(sk.name)}"><input type="checkbox" data-aktion="reich" ${reichAn(sk) ? 'checked' : ''}><span>Erreichbare Felder zeigen</span></label>
        <label class="reich-schalter wurf-schalter" title="Gilt für dieses iPad"><input type="checkbox" data-aktion="wurf-zeigen" ${wurfZeigen ? 'checked' : ''}><span>Würfelwurf zeigen</span></label>`;
    menueHtml = menue;   // FR-07: im Hot-Seat steht das Menü im Kopf der Handleiste, nicht mehr links auf dem Plan
    hudEl.innerHTML = `
      ${HOT ? '' : `<div class="seitenleiste">${menue}</div>`}
      <div class="kante kante-unten">${unten.map(i => marke(S.skipper[i], i)).join('')}${tafelUnten ? tafel : ''}</div>
      ${gegen ? `<div class="kante kante-oben">${oben.map(i => marke(S.skipper[i], i)).join('')}${!tafelUnten ? tafel : ''}</div>` : ''}`;

    // grosse Karte auf dem Plan (Ereignis- oder Windkarte, oder eine Karte aus dem Kartenfach)
    const ko = fachKarte ? { art: 'ereignis', nr: fachKarte } : S.karteOffen;
    buehneEl.classList.toggle('offen', !!ko);
    if (ko) buehneEl.removeAttribute('aria-hidden'); else { buehneEl.setAttribute('aria-hidden', 'true'); $('#kartenhalter', ipad).innerHTML = ''; }
    buehneEl.classList.toggle('gegen', gegen && S.aktiv === 1);
    if (ko) $('#kartenhalter', ipad).innerHTML = ko.art === 'ereignis' ? ereignisKarte(P.ereigniskarte(ko.nr)) : windKarte(P.windkarte(ko.id));

    // Meldung (jede neue Meldung genau einmal)
    if (S.meldung && S.meldung.nr !== letzteMeldung) { if (letzteMeldung !== 0) melde(S.meldung.text); letzteMeldung = S.meldung.nr; }
    else if (letzteMeldung === 0) letzteMeldung = -1;   // erster Stand: alte Meldung nicht wiederholen
    if (HOT) { renderHotseat(); kameraNachZustand(); }
    roseEinpassen();
    // FR-01: Bei jedem neuen Wurf fällt der 3D-Würfel auf den Plan (Augenzahl aus dem Kern)
    // (neue Partie oder erstes Zeichnen: kein Würfel; nur ein neuer Wurf derselben Partie)
    ipad.dataset.wurf = wurfZeigen ? 'zeigen' : 'aus';
    if (wuerfelParkt) { wuerfelParken(); clearTimeout(wuerfelNachUhr); wuerfelNachUhr = setTimeout(() => { if (wuerfelParkt) wuerfelParken(); }, 420); }   // FR-06; nach der Dock-Transition nochmals: kleiner Würfel an der Rose (auch nach Neuaufbau des iPads)
    if (!ipadWurf || ipadWurf.id !== S.id) { if (ipadWurf) { wuerfelParkt = false; const zn = $('#wurfzone', ipad); if (zn) zn.classList.remove('wirft', 'liegt', 'weg', 'geparkt'); } ipadWurf = { id: S.id, nr: z.wurfNr };
      // Nachtprüfung: nach Neuladen mitten im Zug (z. B. Windstapel) den gewürfelten Würfel ohne Flug gleich ins Dock legen
      const zn = $('#wurfzone', ipad); if (zn && z.augen >= 1 && z.augen <= 6 && z.phase !== 'start') { const zr = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }[z.augen];   // wie WURF_ZIEL
        zn.dataset.augen = z.augen; zn.style.setProperty('--rx', zr[0] + 'deg'); zn.style.setProperty('--ry', zr[1] + 'deg'); zn.style.setProperty('--rz', '0deg'); wuerfelParkt = true; wuerfelParken(true);
        clearTimeout(wuerfelNachUhr); wuerfelNachUhr = setTimeout(() => { if (wuerfelParkt) wuerfelParken(); }, 420); } }   // nach der Dock-Transition nochmals
    else if (ipadWurf.nr !== z.wurfNr) { ipadWurf.nr = z.wurfNr; if (z.augen) wuerfelFaellt(z.augen); }
    if (OS.pruefen) OS.pruefen.zeichne(BW, BH, CW, CH);
    ansichtIpad();
    if (HOT) umplanenZeichnen();
  }
  /* FR-10 Ansicht C (Fernglas) auf dem iPad. C gilt nur, wenn das Handy des aktiven Skippers verbunden ist (WebRTC oder es
     meldet gerade seinen Ausschnitt); sonst Rückfall auf A, damit nie eine Entscheidung fehlt. Der gelbe Rahmen zeigt den
     Ausschnitt, den das Handy meldet (Anteile des Plans, gedrosselt). Optik: styles.css „ANSICHT C · FERNGLAS“. */
  const blicke = {};   // Skipper → { l, t, w, h, zeit }
  function handGekoppelt(i) {
    if (rtcPlan && rtcPlan.zustand && rtcPlan.zustand(i) === 'verbunden') return true;
    const b = blicke[i]; return !!b && performance.now() - b.zeit < 15000;
  }
  function ansichtIpad() {
    if (!ipad || !S || !planEl) return;
    const gek = handGekoppelt(S.aktiv), c = S.ansicht === 'c' && gek && S.zug.phase !== 'sieg';
    ipad.dataset.ansicht = c ? 'c' : 'a';
    ipad.toggleAttribute('data-hand-gekoppelt', gek);
    let r = $('.fernglas-rahmen', planEl);
    const b = blicke[S.aktiv];
    if (!c || !b) { if (r) r.hidden = true; return; }
    if (!r) { r = document.createElement('div'); r.className = 'fernglas-rahmen'; planEl.appendChild(r); }
    r.hidden = false; r.dataset.name = S.skipper[S.aktiv].name; r.toggleAttribute('data-zu', !!b.zu);   // Handy zeigt das Logbuch
    Object.assign(r.style, { left: (b.l * BW).toFixed(1) + 'px', top: (b.t * BH).toFixed(1) + 'px', width: (b.w * BW).toFixed(1) + 'px', height: (b.h * BH).toFixed(1) + 'px' });
  }
  if (planSitzung && planSitzung.beiBlick) planSitzung.beiBlick(n => {
    if (n.wer == null || !isFinite(n.l)) return;
    const war = handGekoppelt(n.wer);
    blicke[n.wer] = { l: +n.l, t: +n.t, w: +n.w, h: +n.h, zu: !!n.zu, zeit: performance.now() };
    if (!war && S && n.wer === S.aktiv && !segelLaeuft) zeichneAlles(); else ansichtIpad();
  });

  /* ---------- Diagnose iPad (BUG-05/06): Knopf „i“ im Menü zeigt Ton, reduzierte Bewegung und den letzten Wurf ---------- */
  let diagWurf = null, diagUhr = null, diagSegeln = null;
  function diagnoseZeigen() {
    let el = $('.diag-ipad', ipad);
    if (el) { el.remove(); clearInterval(diagUhr); return; }
    el = document.createElement('div'); el.className = 'diag-ipad';
    el.style.cssText = 'position:absolute;left:12px;top:12px;z-index:60;max-width:420px;background:rgba(0,0,0,.82);color:#fff;font:12px/1.4 ui-monospace,monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap;pointer-events:none';
    ipad.appendChild(el);
    const zeigen = () => {
      const zone = $('#wurfzone', ipad), w = diagWurf;
      el.textContent = `Stand ${OS_STAND['app.js']}\n`
        + `Ton (Würfelgeräusch): ${klackAn ? 'an' : 'aus'} · AudioContext ${ton.zustand()}\n`
        + `Bewegung reduzieren: ${wenigerBewegung() ? 'JA' : 'nein'} · Würfelwurf zeigen: ${wurfZeigen ? 'an' : 'aus'}\n`
        + `Würfelzone jetzt: ${zone ? zone.className : '–'}${zone && zone.dataset.augen ? ' · Augen ' + zone.dataset.augen : ''}\n`
        + (w ? `Letzter Wurf: ${w.augen} vor ${((performance.now() - w.t0) / 1000).toFixed(1)} s · Klassen ${w.klassen.join(' → ')}\n  Animation: ${w.animation || '–'}` : 'Noch kein Wurf seit dem Laden.')
        + `\n${diagSegeln ? `Letztes Absegeln: ${diagSegeln.felder} Felder, ${diagSegeln.dauer} ms, vor ${((performance.now() - diagSegeln.t0) / 1000).toFixed(1)} s, abgespielt: ${diagSegeln.abgespielt}` : 'Noch kein Absegeln seit dem Laden.'}`
        + `\nGerät: ${navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 90)}`;
    };
    zeigen(); diagUhr = setInterval(() => { if (!el.isConnected) return clearInterval(diagUhr); zeigen(); }, 500);
  }

  /* ---------- FR-01: 3D-Würfel auf dem iPad (Optik IMPECCABLE in wuerfel.css) ---------- */
  let ipadWurf = null, wurfUhren = [];
  let klackAn = localStorage.getItem('ostsee-klack') !== 'aus';
  // BUG-06 (Dan, Variante C): „Würfelwurf zeigen“, pro Gerät, Standard AN, auch bei „Bewegung reduzieren“.
  // #ipad[data-wurf="zeigen"|"aus"]; aus: der Würfel liegt sofort am Ziel (ohne Flug).
  let wurfZeigen = localStorage.getItem('ostsee-wurf') !== 'aus';
  // Endwinkel je Augenzahl (Übergabe IMPECCABLE): Grundwinkel + volle Umdrehungen
  const WURF_ZIEL = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  // FR-06 (Dan): Der Würfel landet in der Mitte des gerade sichtbaren Spielplans (ohne Handkante); 2,5 s darf er Felder verdecken.
  // BUG-07 (Dan): Der Würfel landet direkt auf seinem Platz im Kantendock (.dock-wuerfel) und bleibt dort gross liegen,
  // bis der nächste Skipper dran ist. Ohne Dock (Tisch-Demo): Mitte des sichtbaren Plans.
  function dockPlatz() {
    const d = $('#kantendock .dock-wuerfel', ipad); if (!d || $('#kantendock', ipad).hidden) return null;
    const ip = ipad.getBoundingClientRect(), r = d.getBoundingClientRect(), sc = ip.width / VW || 1;
    return { x: (r.left + r.width / 2 - ip.left) / sc, y: (r.top + r.height / 2 - ip.top) / sc };
  }
  function landepunkt() {
    const p = dockPlatz(); if (p) return [p.x, p.y];
    const hk = leisteHoehe(), hkOben = HOT && ipad.hasAttribute('data-hand-oben');
    const y0 = hkOben ? hk : 0, y1 = VH - (hkOben ? 0 : hk);
    return [VW / 2, (y0 + y1) / 2];
  }
  const parkplatz = () => dockPlatz();
  let wuerfelParkt = false, wuerfelNachUhr = null;
  function wuerfelParken(sofort) {
    const zone = $('#wurfzone', ipad); if (!zone || !wuerfelParkt) return;
    const p = parkplatz();
    if (!p) { wuerfelParkt = false; zone.classList.remove('wirft', 'liegt', 'weg', 'geparkt'); return; }   // kein Würfelplatz mehr (nächster Zug)
    zone.style.setProperty('--zr', $('#kantendock', ipad).hasAttribute('data-oben') ? '180deg' : '0deg');
    zone.style.setProperty('--zx', p.x + 'px'); zone.style.setProperty('--zy', p.y + 'px');
    if (sofort || !zone.classList.contains('geparkt')) { zone.classList.remove('wirft', 'liegt', 'weg'); zone.classList.add('geparkt'); }
  }
  function wuerfelFaellt(n) {
    const zone = $('#wurfzone', ipad); if (!zone || !WURF_ZIEL[n]) return;
    wurfUhren.forEach(clearTimeout); wurfUhren = []; wuerfelParkt = false;
    zone.dataset.augen = n;   // BUG-03: im Parkzustand zeigt wuerfel.css nur die gewürfelte Fläche
    zone.classList.remove('wirft', 'liegt', 'weg', 'geparkt');
    const [zx, zy] = landepunkt(), gegen = S.sitz === 'gegen' && S.aktiv === 1;
    const zuf = (a, b) => a + Math.random() * (b - a);
    const rx = WURF_ZIEL[n][0] + 360 * (2 + (Math.random() * 2 | 0)), ry = WURF_ZIEL[n][1] + 360 * (1 + (Math.random() * 2 | 0));
    // Start von unten links schräg ins Dock (Gegenüber gespiegelt), damit der Flug sichtbar lang ist
    Object.entries({ '--sx': (gegen ? zx + zuf(160, 320) : zx - zuf(160, 320)) + 'px', '--sy': (gegen ? -90 : VH + 90) + 'px', '--zx': zx + 'px', '--zy': zy + 'px',
      '--rx': rx + 'deg', '--ry': ry + 'deg', '--rz': zuf(-20, 20) + 'deg' }).forEach(([k, v]) => zone.style.setProperty(k, v));
    void zone.offsetWidth;
    if (!wurfZeigen) {   // Schalter aus: ohne Flug gleich im Dock liegen (landepunkt = Dock), dann geparkt
      zone.classList.add('liegt');
      diagWurf = { t0: performance.now(), augen: n, klassen: ['liegt (ohne Flug)'], animation: 'aus (Schalter)' };
      if (klackAn) wurfUhren.push(setTimeout(() => ton.aufschlag(0.8), 30));
      wurfUhren.push(setTimeout(() => { wuerfelParkt = true; wuerfelParken(); }, 60));
      return;
    }
    zone.classList.add('wirft');
    diagWurf = { t0: performance.now(), augen: n, klassen: ['wirft'], animation: '' };
    setTimeout(() => { const w = zone.querySelector('.wuerfel3d'), cs = w && getComputedStyle(w); if (cs && diagWurf) diagWurf.animation = `${cs.animationName} ${cs.animationDuration} ${cs.animationPlayState}`; }, 120);
    // Wurf 1,15 s mit drei leiser werdenden Aufschlägen (wuerfel.css: 40 %, 68 %, 82 %), dann 3 s liegen (IMPECCABLE)
    if (klackAn) [[460, 1], [780, 0.55], [940, 0.28]].forEach(([ms, st]) => wurfUhren.push(setTimeout(() => ton.aufschlag(st), ms + (Math.random() * 16 - 8))));
    wurfUhren.push(setTimeout(() => { zone.classList.remove('wirft'); zone.classList.add('liegt'); if (diagWurf) diagWurf.klassen.push('liegt'); }, 1150));
    // BUG-07: Er landet schon im Dock; gleich danach gilt er als geparkt (gross, flach, bleibt bis zum nächsten Zug)
    wurfUhren.push(setTimeout(() => { wuerfelParkt = true; wuerfelParken(); }, 1200));
  }

  /* Geräusche ohne Dateien (WebAudio): „Klack“ am iPad, Klappern im Becher am iPhone.
     iOS gibt Ton erst nach einer Berührung frei: Der erste Tipp auf die Seite schaltet ihn frei. */
  const ton = (() => {
    /* BUG-05 (iPad ohne Ton): iOS startet den AudioContext „suspended“; resume() ist asynchron und braucht eine
       Berührung. Darum: (1) audioSession „playback“, damit Safari auch bei Stummschaltung spielt (ab iOS 16.4),
       (2) beim ersten Tipp (pointerup/touchend, auch später, bis er läuft) entsperren, mit einem stillen Puffer,
       (3) Töne nicht verwerfen, sondern nach resume() spielen. */
    let ctx = null, letzterFehler = '';
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) { /* älteres iOS */ }
    const holen = () => {
      if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
      if (ctx.state !== 'running') ctx.resume().catch(e => { letzterFehler = e.message; });
      return ctx;
    };
    const spielen = fn => {
      const c = holen(); if (!c) return;
      if (c.state === 'running') fn(c);
      else c.resume().then(() => { if (c.state === 'running') fn(c); }).catch(e => { letzterFehler = e.message; });
    };
    const entsperren = () => {
      const c = holen(); if (!c) return;
      try { const b = c.createBuffer(1, 1, 22050), q = c.createBufferSource(); q.buffer = b; q.connect(c.destination); q.start(0); } catch (_) { /* egal */ }
      if (c.state === 'running') ['pointerup', 'touchend', 'keydown'].forEach(t => removeEventListener(t, entsperren, true));
    };
    ['pointerup', 'touchend', 'keydown'].forEach(t => addEventListener(t, entsperren, true));
    const knall = (staerke, dauer, frequenz) => spielen(c => {
      const n = Math.floor(c.sampleRate * dauer), puffer = c.createBuffer(1, n, c.sampleRate), d = puffer.getChannelData(0);
      for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 4);
      const q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      q.buffer = puffer; f.type = 'bandpass'; f.frequency.value = frequenz; f.Q.value = 1.2; g.gain.value = staerke;
      q.connect(f); f.connect(g); g.connect(c.destination); q.start();
    });
    // Holzwürfel auf dem Tisch (Klang IMPECCABLE): heller Anschlag (Rauschen um 2,4 kHz) und hohler Körper
    // (zwei kurze, leicht fallende Sinustöne). Tonhöhe je Aufschlag ±7 %.
    const aufschlag = (staerke) => spielen(c => {
      const t = c.currentTime, f = 1 + (Math.random() - 0.5) * 0.14;
      const n = Math.floor(c.sampleRate * 0.018), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3);
      const q = c.createBufferSource(), bp = c.createBiquadFilter(), g1 = c.createGain();
      q.buffer = b; bp.type = 'bandpass'; bp.frequency.value = 2400 * f; bp.Q.value = 2.5; g1.gain.value = 0.55 * staerke;
      q.connect(bp); bp.connect(g1); g1.connect(c.destination); q.start(t);
      [[520, 0.5, 0.07], [1270, 0.25, 0.04]].forEach(([hz, v, dauer]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(hz * f, t); o.frequency.exponentialRampToValueAtTime(hz * f * 0.92, t + dauer);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * staerke, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dauer + 0.02);
      });
    });
    return {
      frei: holen, aufschlag,
      zustand: () => (ctx ? ctx.state : 'noch keiner') + (navigator.audioSession ? ' · Sitzung ' + navigator.audioSession.type : ' · keine audioSession') + (letzterFehler ? ' · Fehler ' + letzterFehler : ''),
      klack: (s) => knall(0.9 * s, 0.06, 1800),
      klapper: () => { knall(0.5, 0.03, 3200); setTimeout(() => knall(0.35, 0.025, 2600), 45 + Math.random() * 40); }
    };
  })();

  /* Schwebende Windrose (Dans Wunsch, Optik IMPECCABLE in styles.css): sitzt in einer der 4 Ecken.
     Bei jedem Zugwechsel rückt sie in die Ecke, die am weitesten von der aktiven Yacht entfernt ist
     (die Abstände zur Handkante rechnet das CSS). Von Hand verschoben gilt bis zum nächsten Zugwechsel. */
  let roseEcke = 'or', roseHand = false, roseZug = null;
  function setzeRoseEcke(el, ecke) {
    if (!el) return;
    if (wuerfelParkt && ecke !== roseEcke) setTimeout(() => wuerfelParken(), 480);   // FR-06: der kleine Würfel folgt der Rose, wenn sie liegt
    const alt = roseEcke; roseEcke = ecke;
    if (!el._steht) {   // erstes Setzen nach dem Aufbau: ohne Gleiten gleich in die richtige Ecke
      el._steht = true; el.style.transition = 'none';
      el.classList.remove('ecke-ol', 'ecke-or', 'ecke-ul', 'ecke-ur'); el.classList.add('ecke-' + ecke);
      void el.offsetWidth; el.style.transition = '';
      if (alt !== ecke && stapelEl && stapelEl.dataset.art === 'wind' && stapelEl.dataset.zustand !== 'weg') stapelZeichnen();   // Nachtprüfung: Stapel neben die Rose (ohne Gleiten)
      return;
    }
    el.classList.remove('ecke-ol', 'ecke-or', 'ecke-ul', 'ecke-ur'); el.classList.add('ecke-' + ecke);
    if (alt !== ecke) { el.classList.add('rastet'); clearTimeout(el._rastet); el._rastet = setTimeout(() => el.classList.remove('rastet'), 300); }
    // Nachtprüfung: Der Windstapel liegt neben der Rose. Wechselt sie die Ecke, folgt er, sobald sie angekommen ist
    // (stapelOrt misst die Rose; während des Gleitens stünde sie noch unterwegs).
    if (alt !== ecke && stapelEl && stapelEl.dataset.art === 'wind') {
      const nach = () => { if (stapelEl && stapelEl.dataset.art === 'wind' && stapelEl.dataset.zustand !== 'weg') stapelZeichnen(); };
      clearTimeout(el._stapelNach); el._stapelNach = setTimeout(nach, 520);
      el.addEventListener('transitionend', function f(e) { if (e.target !== el) return; el.removeEventListener('transitionend', f); nach(); });
    }
  }
  function roseEinpassen() {
    const el = $('#windrose', ipad); if (!el || !S) return;
    const schluessel = S.id + ':' + S.zugNr + ':' + S.aktiv;
    if (schluessel !== roseZug) { roseZug = schluessel; roseHand = false; }
    const dockEcke = HOT ? (S.sitz === 'gegen' && S.aktiv === 1 ? 'ol' : 'ur') : null;   // BUG-07: die Ecke des Kantendocks bleibt frei
    if (roseHand && roseEcke !== dockEcke) return;   // von Hand gesetzt gilt, ausser sie liegt in der Dock-Ecke
    // Bildschirmlage der aktiven Yacht nach der (Ziel-)Kamera
    const m = mitte(aktiv().pos.r, aktiv().pos.c), x = kamera.tx + m.x * kamera.s, y = kamera.ty + m.y * kamera.s;
    // freie Fläche ohne Handkante (Hot-Seat: unten bzw. oben bei gegenüber)
    const hk = leisteHoehe(), hkOben = HOT && ipad.hasAttribute('data-hand-oben');
    const y0 = hkOben ? hk : 0, y1 = VH - (hkOben ? 0 : hk);
    const ecken = { ol: [0, y0], or: [VW, y0], ul: [0, y1], ur: [VW, y1] };
    let best = roseEcke, bd = -1;
    if (best === dockEcke) best = null;
    for (const [e, [ex, ey]] of Object.entries(ecken)) { if (e === dockEcke) continue; const d = Math.hypot(ex - x, ey - y); if (!best || d > bd + 1) { bd = d; best = e; } }
    setzeRoseEcke(el, best);
  }
  function bindeRose(el) {
    if (!el) return;
    let zug = null;
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      zug = { x: e.clientX, y: e.clientY, sc: ipad.getBoundingClientRect().width / VW };
      el.classList.add('zieht');
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* Safari: synthetische Zeiger */ }
    });
    el.addEventListener('pointermove', e => {
      if (!zug) return;
      el.style.translate = `${(e.clientX - zug.x) / zug.sc}px ${(e.clientY - zug.y) / zug.sc}px`;
    });
    const los = e => {
      if (!zug) return;
      e.stopPropagation(); zug = null;
      const ip = ipad.getBoundingClientRect(), r = el.getBoundingClientRect();
      const mx = r.left + r.width / 2 - ip.left, my = r.top + r.height / 2 - ip.top;
      const ecke = (my < ip.height / 2 ? 'o' : 'u') + (mx < ip.width / 2 ? 'l' : 'r');
      roseHand = true;
      setzeRoseEcke(el, ecke); el.classList.remove('zieht'); el.style.translate = '';
      roseEinpassen();   // in die Ecke des Kantendocks gezogen: weicht in die nächste freie Ecke aus
    };
    el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los);
  }

  /* 017 Ausweichen: die beiden Zielfelder 3 Felder quer zum Kurs (ok = befahrbar, sonst aussetzen) */
  function ausweichZiele() {
    const sk = aktiv();
    return [-2, 2].map(d => {
      const h = (sk.kurs + d + 8) % 8, r = sk.pos.r + G.DR[h] * 3, c = sk.pos.c + G.DC[h] * 3;
      return { r: Math.max(0, Math.min(G.R - 1, r)), c: Math.max(0, Math.min(C - 1, c)), ok: G.befahrbar(r, c), seite: d < 0 ? 'backbord' : 'steuerbord' };
    });
  }

  function wurftafel() {
    const z = S.zug, sk = aktiv();
    let klein = `Runde ${S.runde} · ${esc(sk.name)}`, gross = 'ist am Zug', knoepfe = '';
    if (z.phase === 'aussetzen') gross = 'setzt aus';
    if (z.phase === 'karte') gross = `6 · ${esc(P.ereigniskarte(z.karte).titel)}`;
    if (z.phase === 'ziehen' || z.phase === 'gesetzt') {
      gross = punkteGross(z);
      klein += ` · Wurf ${z.augen}${z.karte ? ' + Karte' : ''}${z.spi ? ' · unter Spi' : ''}`;
      knoepfe = zugKnoepfe();
    }
    if (z.phase === 'wartewahl') { gross = `Wurf ${z.augen}`; klein += ' · Wartefeld'; knoepfe = warteKnoepfe(z); }
    if (z.phase === 'warten') { gross = `Wurf ${z.augen}`; klein += ` · Wartefeld, Wurf ${z.warten} von 3`; knoepfe = warteKnoepfe(z); }
    if (z.phase === 'windkarte') gross = 'Wind dreht';
    if (z.phase === 'kartenstapel') gross = '6 · Karte ziehen';
    if (z.phase === 'windstapel') gross = '5 · Windkarte ziehen';
    if (z.phase === 'sieg') gross = 'gewinnt!';
    return `<div class="wurftafel"><span class="punkt" style="width:14px;height:14px;border-radius:50%;background:${sk.farbe};box-shadow:0 0 0 2px #fff"></span>
      <div class="tafel-text"><small>${klein}</small><strong>${gross}</strong></div>${knoepfe}</div>`;
  }
  // Dan: Nicht ziehen ist immer ein korrekter Spielzug. Solange nicht gezogen ist, sagt der Knopf das („Liegen bleiben“).
  // FR-04: übrige Punkte nach Teilfahrten ("5 Felder" vor der ersten Fahrt, danach "3 von 5 Punkten übrig")
  const punkteGross = z => !z.ziele ? 'Etappe erreicht' : z.linie && ((z.fahrten && z.fahrten.length) || z.plan) ? `${P.restPunkte(S)} von ${z.punkte} übrig` : felderText(z.punkte);
  const kannFertig = () => true;
  const fertigText = z => z.gezogen || z.sprung ? 'Zug beenden' : 'Liegen bleiben';   // wie am iPad (FERNGLAS, Befund 6)
  // Wartefeld (Frage 25): nach dem 1. Wurf ohne 1 die Wahl, danach nur noch „Nochmal würfeln“
  const warteKnoepfe = z => (z.phase === 'wartewahl' ? `<button type="button" class="knopf knopf-hell" data-aktion="wegsegeln">Wegsegeln (${z.augen})</button>` : '')
    + `<button type="button" class="knopf knopf-gelb" data-aktion="warten" data-nach="${z.warten || 0}">Nochmal würfeln${z.phase === 'warten' ? ` (${z.warten + 1}/3)` : ''}</button>`;
  function zugKnoepfe() {
    const z = S.zug;
    if (z.linie && !z.sprung) return segelnKnopf(z);   // FR-04: „Fahren“ = Zug beenden; „Zurück“ gibt es nur für die Linie an der Yacht
    return `<button type="button" class="knopf knopf-hell" data-aktion="zurueck" ${z.gezogen && !z.sprung ? '' : 'disabled'}>Zurück</button>
        <button type="button" class="knopf knopf-gelb" data-aktion="fertig" ${kannFertig(z) ? '' : 'disabled'}>${fertigText(z)}</button>`;
  }
  // „Fahren“ (mit Kurs) bzw. „Liegen bleiben“ (ohne): fährt den Plan und beendet den Zug
  const segelnKnopf = z => { const mit = z.plan && z.plan.weg.length; return `<button type="button" class="knopf knopf-gelb" data-aktion="segeln"${!mit && P.liegenVerboten(S) ? ' disabled' : ''}>${mit ? 'Fahren' : 'Liegen bleiben'}</button>`; };

  function ereignisKarte(k) {
    return `<img class="ereigniskarte" src="${PLAN.karteBild(k.nr)}" alt="Ereigniskarte ${esc(k.titel)}: ${esc(k.text)} ${esc(k.anweisung)}">`;
  }
  // FR-05: neue Windkarte (Optik IMPECCABLE): Band, Rose mit gelbem Bogen für Richtung und Grösse der Drehung
  function windBogen(d) {
    const th = d * Math.PI / 4, ex = 93 * Math.sin(th), ey = -93 * Math.cos(th), gross = Math.abs(d) > 4 ? 1 : 0, sw = d > 0 ? 1 : 0;
    const pfad = `M0,-93 A93,93 0 ${gross} ${sw} ${ex.toFixed(2)},${ey.toFixed(2)}`;
    const t = sw ? [Math.cos(th), Math.sin(th)] : [-Math.cos(th), -Math.sin(th)], n = [Math.sin(th), -Math.cos(th)];
    const pt = (a, b) => `${(ex + a * t[0] + b * n[0]).toFixed(2)},${(ey + a * t[1] + b * n[1]).toFixed(2)}`;
    return `<path d="${pfad}" stroke="#0E2A47" stroke-width="15" fill="none" stroke-linecap="round"/><path d="${pfad}" stroke="#FFD42A" stroke-width="10" fill="none" stroke-linecap="round"/>`
      + `<polygon points="${pt(16, 0)} ${pt(-2, 11)} ${pt(-2, -11)}" fill="#FFD42A" stroke="#0E2A47" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  function windKarte(k) {
    const folgen = k.sturm && S.sturm ? `<p class="sturm-folgen">${S.sturm.folgen.map(f => esc(f.text)).join('<br>')}</p>` : '';
    const dreh = !k.sturm && k.dreh;
    return `<div class="windkarte" data-art="${k.sturm ? 'sturm' : 'dreh'}"><div class="wk-band">${k.sturm ? 'Sturmwarnung' : 'Windkarte'}</div>
      <div class="wk-inhalt"><div class="wk-rose"><svg class="wk-bogen" viewBox="-110 -110 220 220" aria-hidden="true">${dreh ? windBogen(k.dreh) : ''}</svg></div>
      <div class="wk-text"><h3>${esc(k.titel)}</h3><p>${esc(k.text)}</p>${folgen}</div></div></div>`;
  }

  let meldungTimer;
  function melde(t) {
    if (!meldungEl) return;
    meldungEl.textContent = t; meldungEl.classList.add('sichtbar');
    clearTimeout(meldungTimer); meldungTimer = setTimeout(() => meldungEl.classList.remove('sichtbar'), 2600);
  }

  /* =========================================================
     HOT-SEAT: Handkante, Wechsel, Neues Spiel, Sieg
     ========================================================= */
  const CHEVRON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 8l5 5 5-5"/></svg>';
  let menueHtml = '';
  let handManuell = null;          // { k: Schlüssel der Zugphase, z: 'offen'|'zu' }
  let wechsel = null;              // { von, aus } während das Wechselschild steht
  let bekannt = null;              // { id, zugNr, aktiv } zuletzt gezeichneter Stand
  let siegVersteckt = false, startOffen = false, fachKarte = null;
  let startWahl = null;            // Eingaben auf dem Startbildschirm (nur lokal)

  function renderHotseat() {
    // Wechselschild aus dem Spielstand: neuer Zug, noch nicht begonnen (weder „Los“ noch eine Aktion, auch nicht vom Handy)
    if (S && bekannt && bekannt.id === S.id && S.zugNr !== bekannt.zugNr && S.aktiv !== bekannt.aktiv) fachKarte = null;
    // FR-08 (Dan): kein „Los“-Bildschirm mehr; „Fahren“ übergibt direkt an den nächsten Skipper (Hof an der Yacht, Griff stupst)
    wechsel = null;
    if (S && bekannt && bekannt.id !== S.id) { wechsel = null; siegVersteckt = false; handManuell = null; }
    bekannt = S ? { id: S.id, zugNr: S.zugNr, aktiv: S.aktiv } : null;

    const zeigeStart = !S || startOffen;
    let ueber = '';
    if (zeigeStart) ueber = startHtml();
    else if (S.zug.phase === 'sieg' && !siegVersteckt) ueber = siegHtml();
    else if (wechsel) ueber = wechselHtml();
    ueberEl.innerHTML = ueber;

    if (!S || zeigeStart) { ipad.removeAttribute('data-hand'); ipad.removeAttribute('data-hand-oben'); handEl.className = 'handkante weg'; handEl.innerHTML = ''; return; }
    const z = S.zug, i = S.aktiv;
    /* FR-07: Die Handleiste ist versteckt. Auf geht sie per Wisch am Griff (oder Tipp darauf); zu mit Wisch nach unten,
       „Plan frei“, Tipp auf den Plan und beim Skipperwechsel (Schlüssel = Zug). Keine Zeitschaltung.
       Ausnahme: Steht ein Entscheid an, den es nur in der Leiste gibt (Karte ausführen, Wartefeld, Ausweichen,
       Weiter nach der Windkarte, Aussetzen …), geht sie mit dieser Phase von selbst auf. */
    const k = `${S.id}:${S.zugNr}`;
    const manuell = handManuell && handManuell.k === k ? handManuell.z : null;   // gilt bis zum Skipperwechsel
    const zustand = manuell || 'versteckt';   // Dan: die Leiste öffnet sich nie von selbst; Entscheide stehen im Kantendock
    if (griffZug !== k) { griffZug = k; griffStupsen(); }
    const oben = S.sitz === 'gegen' && i === 1;
    ipad.dataset.hand = zustand;
    if (oben) ipad.dataset.handOben = ''; else ipad.removeAttribute('data-hand-oben');
    handEl.className = 'handkante' + (oben ? ' oben' : '') + (wechsel || z.phase === 'sieg' ? ' weg' : '');
    handEl.dataset.zustand = zustand;
    handEl.dataset.k = k;
    handEl.setAttribute('aria-label', `Logbuch und Steuerstand von ${aktiv().name}`);
    handEl.innerHTML = handHtml(i, zustand);
    bindeRoute(i, handEl); bindeSpi(i, handEl);
    // Griff und „Würfeln“ an der Tischkante (sichtbar nur bei versteckter Leiste, das regelt das CSS)
    const griff = $('.leisten-griff', ipad);
    if (griff) griff.toggleAttribute('data-oben', oben);
    const kw = $('.kante-wuerfeln', ipad); if (kw) kw.remove();   // BUG-07: „Würfeln“ steht jetzt im Kantendock
  }
  const LEISTE_ENTSCHEID = ['karte', 'wartewahl', 'warten', 'ausweichen', 'windkarte', 'nichts', 'aussetzen'];
  let griffZug = null;
  function griffStupsen() {
    const g = $('.leisten-griff', ipad); if (!g) return;
    g.removeAttribute('data-stupst'); void g.offsetWidth; g.setAttribute('data-stupst', '');
    clearTimeout(g._stups); g._stups = setTimeout(() => g.removeAttribute('data-stupst'), 3000);
  }
  function leisteSetzen(z) {
    if (!S || !handEl) return;
    handManuell = { k: `${S.id}:${S.zugNr}`, z, phase: S.zug.phase }; zeichneAlles();
  }
  /* Wisch am Griff (auf) und am Kopf der offenen Leiste (zu). Ab 20 px folgt die Leiste dem Finger,
     nach einem Drittel ihrer Höhe geht sie ganz auf bzw. zu, sonst federt sie zurück. */
  function bindeLeiste() {
    const griff = $('.leisten-griff', ipad); if (!griff || !handEl) return;
    let w = null;
    const start = (e, auf) => {
      w = { id: e.pointerId, y0: e.clientY, d: 0, auf, h: handEl.offsetHeight || 330, oben: handEl.classList.contains('oben') };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    };
    const bewegen = e => {
      if (!w || e.pointerId !== w.id) return;
      const sc = ipad.getBoundingClientRect().height / VH || 1;
      const roh = (e.clientY - w.y0) / sc * (w.oben ? 1 : -1);   // > 0 = in den Plan hinein
      w.d = w.auf ? roh : -roh;
      if (w.d < 20 && !handEl.classList.contains('zieht')) return;
      handEl.classList.add('zieht');
      const weg = w.auf ? Math.max(0, Math.min(w.h, w.d)) : Math.max(0, Math.min(w.h, w.d));
      // versteckt: um weg hinein; offen: um weg hinaus
      const y = w.auf ? -weg : weg;
      handEl.style.translate = `0 ${w.oben ? -y : y}px`;
    };
    const ende = e => {
      if (!w || e.pointerId !== w.id) return;
      const war = w; w = null;
      const gezogen = handEl.classList.contains('zieht');
      handEl.classList.remove('zieht'); handEl.style.translate = '';
      if (!gezogen) return;
      griff._wisch = true; setTimeout(() => { griff._wisch = false; }, 400);   // kein zusätzlicher Klick
      if (war.d > war.h / 3) leisteSetzen(war.auf ? 'offen' : 'versteckt');
    };
    griff.addEventListener('pointerdown', e => { e.stopPropagation(); start(e, true); });
    griff.addEventListener('pointermove', bewegen); griff.addEventListener('pointerup', ende); griff.addEventListener('pointercancel', ende);
    handEl.addEventListener('pointerdown', e => {
      if (ipad.dataset.hand !== 'offen' || !e.target.closest('.hk-kopf') || e.target.closest('button, input, label, .chip')) return;
      start(e, false);
    });
    handEl.addEventListener('pointermove', bewegen); handEl.addEventListener('pointerup', ende); handEl.addEventListener('pointercancel', ende);
  }

  function windHtml() {
    const rot = (S.wind * 45 + 180) % 360;
    return `<span class="lb-wind" title="Wind aus ${RICHTUNG[S.wind]}"><svg viewBox="0 0 24 24" style="transform:rotate(${rot}deg)" aria-hidden="true"><path d="M12 3l5 7h-3.5v11h-3V10H7z" fill="#F81B50"/></svg>Wind aus ${RICHTUNG[S.wind]}</span>`;
  }

  /* Aufgeräumtes Logbuch (Dan: „Das aufgeräumte Logbuch kannst Du umsetzen“, Optik IMPECCABLE, styles.css .lb2):
     Kopf mit Zahnrad (Einstellungen als Popover), darunter Törn (Fortschritt, erreichte Häfen, Route), Segelsack und
     Kartenfach. Entscheide stehen nur im Kantendock; die Reihenfolge ändert man erst nach „Reihenfolge ändern“. */
  const ZAHNRAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  let einstOffen = false;   // Einstellungen (Zahnrad) im Kopf der Leiste offen
  const ordnen = {};        // Skipper → Reihenfolge ändern aktiv
  // Im Popover stehen Icon und Wort nebeneinander: jedem Rundknopf ein sichtbares Wort
  const KNOPF_WORT = { sitz: 'Sitzordnung', zoom: () => S.zoom ? 'Ganzer Plan' : 'Zur Yacht', klack: 'Ton', koppeln: 'Handys koppeln', diagnose: 'Diagnose', 'neues-spiel': 'Neues Spiel …', 'sieg-zeigen': 'Sieger zeigen' };
  const mitWort = html => html.replace(/(<button type="button" class="rundknopf" data-aktion="([^"]+)"[^>]*>)([\s\S]*?)<\/button>/g, (m, a, akt, inhalt) => {
    const w = KNOPF_WORT[akt]; return w ? `${a}${inhalt}<span>${esc(typeof w === 'function' ? w() : w)}</span></button>` : m; });
  function spiTokens(i) {
    const sk = S.skipper[i], z = S.zug, dran = i === S.aktiv;
    const sackKann = dran && z.phase === 'start' && !sk.spiMast && sk.spi.includes('sack');
    return sk.spi.map((st, j) => {
      if (st === 'mast') return `<span class="spi leer" aria-hidden="true">Spi ${j + 1}</span>`;
      if (st === 'leer') return `<span class="spi leer" aria-hidden="true"></span>`;
      if (st === 'verbraucht') return `<span class="spi verbraucht" aria-label="Spi ${j + 1} verbraucht">Spi ${j + 1}</span>`;
      return sackKann ? `<button type="button" class="spi" data-spi="${j}" aria-label="Spi ${j + 1} setzen">Spi ${j + 1}</button>` : `<span class="spi">Spi ${j + 1}</span>`;
    }).join('');
  }
  function pipsHtml(sk) {
    const n = sk.route.filter(x => x.erreicht).length, jetzt = naechstesZiel(sk) ? 1 : 0;
    return `<div class="lb-pips" aria-hidden="true">${'<i class="ok"></i>'.repeat(n)}${'<i class="jetzt"></i>'.repeat(jetzt)}${'<i></i>'.repeat(Math.max(0, sk.route.length - n - jetzt))}</div>`;
  }
  const erreichtHtml = sk => { const e = sk.route.filter(x => x.erreicht && !x.gestrichen).map(x => esc(x.n)); return `<div class="lb-erreicht">${e.length ? `${HAKEN}<span>${e.join(' · ')}</span>` : ''}</div>`; };
  const ordnenKnopf = i => { if (!P.darfOrdnen(S, i)) { ordnen[i] = false; return ''; } return ordnenKnopfHtml(i); };
  const ordnenKnopfHtml = i => S.skipper[i].route.some(x => !x.erreicht) ? `<button type="button" class="lb-ordnen" data-aktion="ordnen" data-wer="${i}">${ordnen[i] ? 'Fertig' : 'Reihenfolge ändern'}</button>` : '';
  const spiFach = i => `<section class="lb-fach"><span class="lb-titel">Segelsack</span><div class="lb-spis">${spiTokens(i)}</div><p>Antippen setzt den Spi für den nächsten Wurf.</p></section>`;
  const kartenFach = (sk, attr) => `<section class="lb-fach"><span class="lb-titel">Kartenfach</span>${sk.gehalten.length ? sk.gehalten.map(nr => `<button type="button" class="chip" ${attr}="${nr}">${esc(P.ereigniskarte(nr).titel)}</button>`).join('') : '<p>Noch keine Karte.</p>'}</section>`;
  const mitOrdnen = (html, i) => ordnen[i] ? html.replace('<ol class="route"', '<ol class="route" data-ordnen') : html;

  /* ---------- FR-11 „Route neu planen“ (iPad, Vollbild): 3/4 Plan mit den offenen Etappen des Skippers am Zug (römisch
     nummeriert, gestrichelte Linie von der Yacht über alle Etappen bis Kiel), 1/4 Liste mit Griffen. Umsortiert wird nur in
     der Liste (Dan), die Karte zeigt nur. „Fertig“ speichert (route_setzen), „Verwerfen“ verwirft. Offen nur, solange
     Umplanen erlaubt ist (P.darfOrdnen). Optik: styles.css „FR-11 · ROUTE NEU PLANEN“. */
  let umplan = null;   // { i, route: Kopie }
  function umplanenKnopf(i, zeile) {
    const sk = S.skipper[i]; if (!sk || !sk.route.some(x => !x.erreicht)) return '';
    const darf = P.darfOrdnen(S, i), grund = 'Umplanen nur vor dem Würfeln';
    return `<button type="button" class="lb-umplanen" data-aktion="umplanen" data-wer="${i}"${darf ? '' : ` disabled title="${grund}"`}>Route neu planen</button>${darf ? '' : `<small class="lb-umplanen-grund">${grund}</small>`}`;
  }
  function umplanenZeichnen() {
    let el = $('#umplanen', ipad);
    if (umplan && (!S || !S.skipper[umplan.i] || !P.darfOrdnen(S, umplan.i) || startOffen)) umplan = null;   // Regel greift nicht mehr: schliessen
    ipad.toggleAttribute('data-umplanen', !!umplan);
    if (!umplan) { if (el) el.remove(); return; }
    const i = umplan.i, sk = S.skipper[i], route = umplan.route;
    if (!el) { el = document.createElement('div'); el.id = 'umplanen'; el.className = 'umplanen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'up-titel'); ipad.appendChild(el); }
    // Plan eingepasst (contain) in die linken drei Viertel
    const bw = VW * 3 / 4, bh = VH, a = B.bild.w / B.bild.h, W = Math.min(bw, bh * a), H = W / a;
    const pt = (r, c) => ({ x: (B.cell.x0 + (c + 0.5) * B.cell.w) * W, y: (B.cell.y0 + (r + 0.5) * B.cell.h) * H });
    const offen = route.map((x, j) => ({ x, j })).filter(o => !o.x.erreicht && !o.x.gestrichen && G.hafenNach(o.x.n));
    const naechstes = offen[0];
    const kiel = G.hafenNach(ZIEL), y0 = pt(sk.pos.r, sk.pos.c);
    const linie = [y0].concat(offen.map(o => { const h = G.hafenNach(o.x.n); return pt(h.r, h.c); }), [pt(kiel.r, kiel.c)]).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const haefen = offen.map(o => { const h = G.hafenNach(o.x.n), p = pt(h.r, h.c); return `<span class="up-hafen${o === naechstes ? ' naechstes' : ''}" style="left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px" title="${esc(o.x.n)}">${ROEM[o.j]}</span>`; }).join('');
    const d = G.distanzen(posE(sk), !!S.streng);
    const rows = route.map((x, j) => {
      const dist = G.hafenDistanz(d, x.n), cls = [x.erreicht ? 'erreicht' : '', naechstes && naechstes.x === x ? 'naechstes' : ''].join(' ');
      const meta = x.gestrichen ? 'gestrichen' : x.erreicht ? `${HAKEN}erreicht` : `${dist > 0 ? felderText(dist) : ''}<button type="button" class="griff" data-griff="${j}" aria-label="${esc(x.n)} verschieben">${GRIFF}</button>`;
      return `<li class="${cls}" data-zeile="${j}"><span class="nr">${ROEM[j]}</span><span class="ort">${esc(x.n)}</span><span class="meta">${meta}</span></li>`;
    }).join('');
    const listeY = el.querySelector('#route-up') ? el.querySelector('#route-up').scrollTop : 0;
    el.innerHTML = `<div class="up-plan"><div class="up-welt" style="width:${W.toFixed(1)}px;height:${H.toFixed(1)}px">
        <img class="up-karte" src="${PLANBILD}" alt="">
        <svg class="up-linien" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" aria-hidden="true"><polyline points="${linie}"/></svg>
        ${haefen}<span class="up-yacht" style="left:${y0.x.toFixed(1)}px;top:${y0.y.toFixed(1)}px;--farbe:${sk.farbe}"></span></div></div>
      <aside class="up-liste"><h2 id="up-titel">Route neu planen</h2><p class="up-hinweis">${esc(sk.name)}: Am Griff ziehen ändert die Reihenfolge. Die Karte zeigt sie.</p>
        <ol class="route" id="route-up" data-ordnen aria-label="Route">${rows}</ol>
        <div class="up-knoepfe"><button type="button" class="knopf knopf-hell" data-aktion="umplanen-verwerfen">Verwerfen</button><button type="button" class="knopf knopf-gelb" data-aktion="umplanen-fertig">Fertig</button></div></aside>`;
    el.querySelector('#route-up').scrollTop = listeY;
    bindeRoute(i, el, { id: 'route-up', route, fertig: (von, nach) => { const [x] = route.splice(von, 1); route.splice(nach, 0, x); umplanenZeichnen(); } });
  }

  function handHtml(i, zustand) {
    const sk = S.skipper[i];
    const kopf = `<div class="hk-kopf"><span class="hk-marke" style="color:${sk.farbe}">Logbuch</span><span class="wer"><b>${esc(sk.name)}</b> · Yacht ${esc(sk.farbname)} · Runde ${S.runde}</span>
      ${HOT ? `<button type="button" class="hk-zahnrad" data-aktion="einstellungen" aria-expanded="${einstOffen}" aria-label="Einstellungen">${ZAHNRAD}</button>` : ''}<button type="button" class="hk-umschalter" data-aktion="hand">${CHEVRON}${zustand === 'offen' ? 'Plan frei' : 'Logbuch'}</button></div>`;
    const einst = HOT ? `<div class="hk-einst"${einstOffen && zustand === 'offen' ? ' data-offen' : ''}>${umplanenKnopf(i, false)}${ansichtWahl(S.ansicht, S.ansicht === 'c' && !handGekoppelt(S.aktiv))}${mitWort(menueHtml)}</div>` : '';
    const d = G.distanzen(posE(sk), !!S.streng), n = sk.route.filter(x => x.erreicht).length;
    // Hafenkarten-Angebote (Hilfe unter Seglern, Nyhavn) bleiben in der Leiste (COORDINATOR); alle anderen Entscheide im Dock
    const angebot = angebotHtml(i) + nyhavnHtml(i);
    const toern = `<section class="lb-toern"><div class="lb-fortschritt"><span class="lb-titel">Törn · ${n} von ${sk.route.length} Häfen</span>${pipsHtml(sk)}</div>
      ${angebot ? `<div class="lb-angebot">${angebot}</div>` : ''}${erreichtHtml(sk)}${routeHtml(i, d)}<div class="lb-umplanen-zeile">${umplanenKnopf(i, true)}</div></section>`;   // FR-11: der Planer ersetzt „Reihenfolge ändern“
    return `${kopf}${einst}<div class="hk-koerper lb2">${toern}${spiFach(i)}${kartenFach(sk, 'data-fach')}</div>`;
  }

  function wechselHtml() {
    const sk = aktiv(), oben = S.sitz === 'gegen' && S.aktiv === 1;
    return `<div class="wechsel${oben ? ' oben' : ''}" role="status" data-aktion="los"><div class="wechsel-schild"><div class="mastbalken" style="background:${sk.farbe}"></div>
      <div><small>Runde ${S.runde} · Zug von ${esc(wechsel.von)} beendet</small><strong>${esc(sk.name)} ${wechsel.aus ? 'setzt aus' : 'ist am Zug'}</strong><button type="button" class="knopf knopf-gelb" data-aktion="los">Los</button></div></div></div>`;
  }

  function siegHtml() {
    const sk = aktiv(), oben = S.sitz === 'gegen' && S.aktiv === 1;
    const andere = S.skipper.filter((_, j) => j !== S.aktiv).map(o => {
      const dk = G.hafenDistanz(G.distanzen(posE(o), !!S.streng), ZIEL);
      return `<p class="sieg-andere"><b>${esc(o.name)}</b> · ${o.route.filter(x => x.erreicht).length} von ${o.route.length} Etappen, ${dk} Felder bis ${esc(ZIEL)}</p>`;
    }).join('');
    const route = `<ol class="route">${sk.route.map((x, j) => `<li class="erreicht"><span class="nr">${ROEM[j]}</span><span class="ort">${esc(x.n)}</span><span class="meta">${x.gestrichen ? 'gestrichen' : HAKEN + 'erreicht'}</span></li>`).join('')}</ol>`;
    return `<div class="sieg${oben ? ' oben' : ''}"><div class="sieg-blatt"><div class="mastbalken" style="background:${sk.farbe}"><span class="ring"></span></div>
      <div><small>Runde ${S.runde} · ${esc(ZIEL)} erreicht</small><h1>${esc(sk.name)} gewinnt</h1>
      <ul class="zahlen"><li><b>${sk.route.filter(x => x.erreicht && !x.gestrichen).length}/${sk.route.length}</b>Etappen</li><li><b>${S.runde}</b>Runden</li><li><b>${sk.spiGesetzt}</b>Spi gesetzt</li><li><b>${sk.karten}</b>Ereigniskarten</li></ul>
      ${route}${andere}
      <div class="knoepfe"><button type="button" class="knopf knopf-hell" data-aktion="plan-ansehen">Plan ansehen</button><button type="button" class="knopf knopf-gelb" data-aktion="neues-spiel">Neue Partie</button></div></div></div></div>`;
  }

  /* ---------- Startbildschirm ---------- */
  function neueStartWahl() {
    const alt = S ? S.skipper : null;
    return {
      variante: S ? S.variante || 'normal' : 'normal', sitz: S ? S.sitz : 'neben',
      namen: alt ? alt.map(s => s.name) : ['Dan', 'Nicole'],
      farben: alt ? alt.map(s => s.farbe) : ['#0000FE', '#DA0B03'],
      wuerfe: [null, null], gleich: false,
      schritt: 'plan', plan: S && planErlaubt(S.plan) ? S.plan : planErlaubt(PLAN.id) ? PLAN.id : OS.plaene.STANDARD   // FR-12: zuerst „Wo segelt ihr?“
    };
  }
  // Versteckte Pläne (plaene.js) stehen nicht in der Planwahl. Wählbar sind sie nur, wenn ?plan=… genau sie verlangt.
  const planErlaubt = id => OS.plaene.spielbar(id) && (!OS.plaene.versteckt(id) || q.get('plan') === id);
  const planWahlListe = () => OS.plaene.liste.filter(p => !p.versteckt || q.get('plan') === p.id);
  /* FR-12: erster Schritt von „Neues Spiel“: Planwahl. Nur spielbare Pakete sind wählbar, die anderen stehen
     ausgegraut mit „in Vorbereitung“. Optik: styles.css „FR-12 · PLANWAHL“ (IMPECCABLE). */
  function planWahlHtml(w) {
    const karte = p => `<button type="button" class="plan-karte" data-aktion="planwahl" data-wert="${esc(p.id)}" aria-pressed="${w.plan === p.id}"${p.bereit ? '' : ' disabled'}>
        <span class="plan-vorschau">${p.bild && p.bild.vorschau ? `<img src="${esc(p.bild.vorschau)}" alt="" draggable="false">` : ''}${p.bereit ? '' : '<span class="plan-band">in Vorbereitung</span>'}</span>
        <span class="plan-text"><b class="plan-name">${esc(p.name)}</b><small class="plan-meta">${esc(p.meta || '')}</small></span></button>`;
    const gewaehlt = OS.plaene.von(w.plan) || PLAN;
    return `<section class="start start-planwahl" aria-label="Neues Spiel: Spielplan wählen">
      <div class="start-kopf"><h1>Neues Spiel<span>Wo segelt ihr?</span></h1></div>
      <div class="plan-wahl" role="group" aria-label="Spielplan">${planWahlListe().map(karte).join('')}</div>
      <div class="start-fuss"><p class="hinweis"><b>${esc(gewaehlt.name)}</b> · ${esc(gewaehlt.untertitel || '')}</p>${S ? '<button type="button" class="knopf knopf-hell" data-aktion="start-abbrechen">Zurück zur Partie</button>' : ''}<button type="button" class="knopf knopf-gelb" data-aktion="plan-weiter">Weiter: Skipper</button></div>
    </section>`;
  }
  function startHtml() {
    if (!startWahl) startWahl = neueStartWahl();
    if (startWahl.schritt === 'plan' && planWahlListe().length < 2) startWahl.schritt = 'skipper';   // nur ein Plan wählbar: Schritt entfällt
    if (startWahl.schritt === 'plan') return planWahlHtml(startWahl);
    const w = startWahl, n = w.variante === 'schnell' ? 8 : 10, gewaehlt = OS.plaene.von(w.plan) || PLAN;
    const beide = w.wuerfe[0] != null && w.wuerfe[1] != null && !w.gleich;
    const beginnt = beide ? (w.wuerfe[0] > w.wuerfe[1] ? 0 : 1) : -1;
    const seg = (name, wert, inhalt) => `<button type="button" data-aktion="${name}" data-wert="${wert}" aria-pressed="${(name === 'variante' ? w.variante : w.sitz) === wert}">${inhalt}</button>`;
    const karte = i => {
      const wurf = w.wuerfe[i];
      const ergebnis = wurf == null ? '' : `<div class="wuerfel">${augenHtml(wurf)}</div><div class="ergebnis">${wurf}<small>${w.gleich ? 'Gleichstand: nochmal' : beide ? (beginnt === i ? 'höchster Wurf: beginnt' : 'zweiter') : ''}</small></div>`;
      const gewuerfelt = wurf != null && !w.gleich;
      return `<div class="start-skipper"><div class="mastbalken" style="background:${w.farben[i]}"><span class="ring"></span></div>
        <label class="feld-name">Skipper ${i + 1}<input value="${esc(w.namen[i])}" autocomplete="off" data-name="${i}" maxlength="20"></label>
        <div class="wahl"><span>Yacht</span><div class="farben">${P.FARBEN.map(f => `<button type="button" class="farbe-wahl" data-aktion="farbe" data-wer="${i}" data-farbe="${f.farbe}" style="background:${f.farbe}" aria-label="${f.farbname}" aria-pressed="${w.farben[i] === f.farbe}" ${w.farben[1 - i] === f.farbe ? 'disabled' : ''}></button>`).join('')}</div></div>
        <div class="startwurf"><button type="button" class="knopf knopf-weiss" data-aktion="startwurf" data-wer="${i}" ${gewuerfelt ? 'disabled' : ''}>${gewuerfelt ? 'Gewürfelt' : 'Würfeln'}</button>${ergebnis}</div></div>`;
    };
    const hinweis = beide ? `<b>${esc(w.namen[beginnt] || 'Skipper ' + (beginnt + 1))} beginnt.</b> Jeder zieht ${n} Hafenkarten, Start in ${esc(gewaehlt.start.hafen)}, Wind aus ${gewaehlt.start.windText}.` : 'Beide würfeln. Der höhere Wurf beginnt.';
    // Strenge Regeln (Stufe B) sind Standard (Entscheid COORDINATOR 2026-12-19); ?locker spielt ohne Sonderfelder-Prüfung
    const streng = q.has('locker') ? ' Ohne Prüfung der Sonderfelder (?locker).' : ` Mit Sonderfeldern: ${esc(gewaehlt.sonderfelder || 'Wartefelder und Durchfahrten')} werden geprüft.`;
    return `<section class="start" data-sitz="${w.sitz}" aria-label="Neues Spiel">
      <div class="start-kopf"><h1>Neues Spiel<span>Segeltörn · ${esc(gewaehlt.name)}${gewaehlt.untertitel ? ', ' + esc(gewaehlt.untertitel) : ''}</span></h1>
        ${planWahlListe().length < 2 ? '' : `<div class="wahl"><span>Plan</span><div class="segment"><button type="button" data-aktion="plan-zurueck" aria-pressed="true" aria-label="Plan ${esc(gewaehlt.name)} ändern">${esc(gewaehlt.name)}<small>ändern</small></button></div></div>`}
        <div class="wahl"><span>Variante</span><div class="segment">${seg('variante', 'normal', 'Normal<small>10 Häfen · 2 Spi</small>')}${seg('variante', 'schnell', 'Schnell<small>8 Häfen · 3 Spi</small>')}</div></div>
        <div class="wahl"><span>Sitzordnung</span><div class="segment">${seg('sitzwahl', 'neben', 'Nebeneinander')}${seg('sitzwahl', 'gegen', 'Gegenüber')}</div></div>
        ${ANSICHT_WAHL ? `<div class="wahl"><span>Ansicht</span>${ansichtWahl(w.ansicht, w.ansicht === 'c' ? true : 'platz')}</div>` : ''}</div>
      <div class="start-skipper-reihe">${karte(0)}${karte(1)}</div>
      <div class="start-fuss"><p class="hinweis">${hinweis}${streng}</p>${S ? '<button type="button" class="knopf knopf-hell" data-aktion="start-abbrechen">Zurück zur Partie</button>' : ''}<button type="button" class="knopf knopf-gelb" data-aktion="auslaufen" ${beide ? '' : 'disabled'}>Häfen ziehen und auslaufen</button></div>
    </section>`;
  }
  const NEUSTART = 'ostsee-segeln.neustart';   // FR-12: Optionen einer neuen Partie über das Neuladen für einen anderen Plan
  function startwurf(i) {
    const w = startWahl;
    if (w.gleich) { w.wuerfe = [null, null]; w.gleich = false; }
    w.wuerfe[i] = 1 + (Math.random() * 6 | 0);
    if (w.wuerfe[0] != null && w.wuerfe[1] != null && w.wuerfe[0] === w.wuerfe[1]) w.gleich = true;
  }
  function auslaufen() {
    const w = startWahl;
    const beginnt = w.wuerfe[0] > w.wuerfe[1] ? 0 : 1;
    const skipper = [0, 1].map(i => {
      const f = P.FARBEN.find(x => x.farbe === w.farben[i]) || P.FARBEN[i];
      return { name: (w.namen[i] || '').trim() || `Skipper ${i + 1}`, farbe: f.farbe, farbname: f.farbname };
    });
    const optionen = { skipper, variante: w.variante, sitz: w.sitz, beginnt, seed: q.has('seed') ? +q.get('seed') : undefined, streng: !q.has('locker'), locker: q.has('locker'), ansicht: w.ansicht === 'c' ? 'c' : 'a' };
    if (w.plan !== PLAN.id && OS.plaene.spielbar(w.plan)) {   // FR-12: anderer Plan: merken, neu laden, dort auslaufen
      sessionStorage.setItem(NEUSTART, JSON.stringify(optionen)); OS.plaene.merken(w.plan);
      if (q.get('plan')) { const u = new URL(location.href); u.searchParams.set('plan', w.plan); location.replace(u.href); } else location.reload();   // ?plan erzwingt sonst den alten Plan
      return;
    }
    OS.plaene.merken(PLAN.id);
    startOffen = false; startWahl = null; siegVersteckt = false; wechsel = null; handManuell = null; fachKarte = null;
    planAktion({ typ: 'neu', optionen });
  }

  /* =========================================================
     LOGBUCH-TEILE (Handy und Handkante)
     ========================================================= */
  const ROEM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const HAKEN = '<svg class="haken" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
  const GRIFF = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></svg>';

  function routeHtml(i, d) {
    const sk = S.skipper[i], naechstes = naechstesZiel(sk), darf = P.darfOrdnen(S, i);   // Dan: Törnplanung nur vor dem ersten Wurf
    const rows = sk.route.map((x, j) => {
      const dist = G.hafenDistanz(d, x.n), h = G.hafenNach(x.n);
      const cls = [x.erreicht ? 'erreicht' : '', naechstes === x ? 'naechstes' : ''].join(' ');
      const meta = x.gestrichen ? 'gestrichen' : x.erreicht ? `${HAKEN}erreicht`
        : `${dist > 0 ? felderText(dist) : ''}${darf ? `<button type="button" class="griff" data-griff="${j}" aria-label="${esc(x.n)} verschieben">${GRIFF}</button>` : ''}`;
      return `<li class="${cls}" data-zeile="${j}"><span class="nr">${ROEM[j]}</span><span class="ort">${esc(x.n)}${h ? `<small>${esc(h.reg.split(' ')[0] || '')}</small>` : ''}</span><span class="meta">${meta}</span></li>`;
    }).join('');
    return `<ol class="route" id="route-${i}" aria-label="Route">${rows}</ol>`;
  }

  /* =========================================================
     iPHONE
     ========================================================= */
  /* ---------- FR-03 (ersetzt FR-01-Becher): Schütteln würfelt, Aufhören wirft ----------
     Einmal per Tipp die Sensor-Erlaubnis (iOS verlangt eine Geste: der erste Tipp beim Beitreten/Koppeln).
     Ist der Skipper in der Phase start dran: Schütteln (ohne Tipp) klappert; nach ca. 1 s „Jetzt aufhören“;
     nach 0,5 s Ruhe wird gewürfelt (Augenzahl aus dem Kern). Kürzer geschüttelt zählt nicht. „Würfeln“ bleibt. */
  const SCHUETTELN_MIN = 1000, RUHE = 500;
  const becher = { zustand: 'bereit', key: null, aus: false, an: false, augen: 4 };
  let schuettelStart = 0, letzterStoss = 0, letzterKlapper = 0, becherUhr = null, zukurzUhr = null;
  // Braucht dieses Gerät noch einen Tipp für den Bewegungssensor? (auch für kopplung.js: Knopf „Bewegung erlauben“)
  const bewegungNoetig = () => MODUS === 'hand' && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && !becher.an && !becher.aus;
  OS.bewegungNoetig = bewegungNoetig;
  const becherMoeglich = () => MODUS === 'hand' && typeof DeviceMotionEvent !== 'undefined' && !becher.aus;
  const becherDran = () => !!(S && S.zug && S.skipper[handNr] && S.aktiv === handNr && S.zug.phase === 'start');
  function becherHtml(spiZeile, extra, bergen) {
    const key = S.id + ':' + S.zugNr + ':' + S.zug.wurfNr;
    if (becher.key !== key) { Object.assign(becher, { key, zustand: 'bereit' }); if (S.zug.augen) becher.augen = S.zug.augen; }
    const T = {
      bereit: ['Du bist dran', `${spiZeile} Schüttle das iPhone, um zu würfeln.`],
      schuetteln: ['Es klappert …', 'Weiter schütteln …'],
      genug: ['Jetzt aufhören', 'Hör auf zu schütteln, dann fällt der Würfel.'],
      zukurz: ['Zu kurz geschüttelt', 'Schüttle etwas länger.']
    }[becher.zustand];
    const ladung = becher.zustand === 'bereit' ? 0 : becher.zustand === 'schuetteln' ? Math.min(99, Math.round((letzterStoss - schuettelStart) / SCHUETTELN_MIN * 100)) : becher.zustand === 'genug' ? 100 : 0;
    return `<section class="steuerstand becher-ansicht" data-becher="${becher.zustand}"><h2>${T[0]}</h2><p class="zeile">${T[1]}</p>${extra}
      <div class="becher-feld"><div class="wuerfel becher-wuerfel">${augenHtml(becher.augen)}</div></div>
      <div class="becher-ladung" role="progressbar" aria-label="Geschüttelt" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ladung}" style="--ladung:${ladung}%"><i></i></div>
      <div class="knoepfe">${bergen}<button type="button" class="knopf knopf-gelb" data-aktion="wuerfeln">Würfeln</button></div>
      ${bewegungNoetig() ? '<button type="button" class="becher-erlauben" data-aktion="bewegung">Schütteln einschalten</button>' : ''}</section>`;
  }
  // Erlaubnis einmal per Tipp: Knopf „Bewegung erlauben“ beim Koppeln (kopplung.js), Notweg „Schütteln einschalten“
  // im Steuerstand. Geräte ohne Erlaubnisabfrage (Android) hören sofort zu.
  async function sensorErlauben() {
    if (becher.an || becher.aus || MODUS !== 'hand' || typeof DeviceMotionEvent === 'undefined') return;
    ton.frei();
    try {
      if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') becher.aus = true;
    } catch (_) { becher.aus = true; }   // ohne HTTPS oder abgelehnt: Tippen bleibt
    if (!becher.aus) { becher.an = true; addEventListener('devicemotion', bewegung); }
    document.querySelectorAll('[data-aktion="bewegung"]').forEach(b => b.remove());
    zeichneHand(handNr);
  }
  if (MODUS === 'hand' && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission !== 'function') { becher.an = true; addEventListener('devicemotion', bewegung); }
  // Nach Neuladen (Safari, Home-Bildschirm-App) weiss die Seite nichts mehr von der Erlaubnis beim Koppeln.
  // Kommen trotzdem Bewegungsdaten, gilt sie noch. Sonst holt der erste Tipp irgendwo sie still nach
  // (war sie schon erteilt, fragt iOS nicht erneut); „Schütteln einschalten“ bleibt der sichtbare Notweg.
  if (bewegungNoetig()) {
    const probe = e => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null || becher.an) return;
      removeEventListener('devicemotion', probe);
      becher.an = true; addEventListener('devicemotion', bewegung); zeichneHand(handNr);
    };
    addEventListener('devicemotion', probe);
    addEventListener('click', () => { if (bewegungNoetig()) sensorErlauben(); }, { capture: true, once: true });
  }
  function becherDom() { return document.querySelector('#phone-' + handNr + ' .becher-ansicht'); }
  function becherSetzen(z) { becher.zustand = z; zeichneHand(handNr); }
  function bewegung(e) {
    if (BECHER_OBEN) return becherOben.bewegung(e);   // FR-14: in der App gilt der Becher von oben
    if (!becherDran() || becher.aus) return;   // nicht dran: Schütteln zählt nicht
    const l = e.acceleration, a = e.accelerationIncludingGravity;
    const stoss = l && l.x != null ? Math.hypot(l.x, l.y, l.z) : a && a.x != null ? Math.abs(Math.hypot(a.x, a.y, a.z) - 9.81) : 0;
    if (stoss < 8) return;
    const t = performance.now();
    if (becher.zustand === 'bereit' || becher.zustand === 'zukurz') {
      clearTimeout(zukurzUhr); schuettelStart = t; letzterStoss = t; becherSetzen('schuetteln');
      clearInterval(becherUhr); becherUhr = setInterval(becherTakt, 100);
    }
    letzterStoss = t;
    if (t - letzterKlapper > 110) {
      letzterKlapper = t; ton.klapper();
      if (OS.nativ && OS.nativ.haptik) OS.nativ.haptik('rassel', Math.min(1, stoss / 25));   // FR-13: nur in der App, im Takt des Klappertons
      const b = becherDom() && becherDom().querySelector('.becher-wuerfel');
      if (b) {
        becher.augen = 1 + (Math.random() * 6 | 0); b.innerHTML = augenHtml(becher.augen);   // nur Optik, gewürfelt wird im Kern
        b.classList.add('rappelt'); clearTimeout(b._uhr); b._uhr = setTimeout(() => b.classList.remove('rappelt'), 200);
      }
    }
  }
  function becherTakt() {
    const t = performance.now();
    if (!becherDran()) { clearInterval(becherUhr); becher.zustand = 'bereit'; return; }
    const lad = becherDom() && becherDom().querySelector('.becher-ladung');
    if (becher.zustand === 'schuetteln') {
      const n = Math.min(100, Math.round((letzterStoss - schuettelStart) / SCHUETTELN_MIN * 100));
      if (lad) { lad.style.setProperty('--ladung', n + '%'); lad.setAttribute('aria-valuenow', n); }
      if (letzterStoss - schuettelStart >= SCHUETTELN_MIN) becherSetzen('genug');
    }
    if (t - letzterStoss >= RUHE) {   // aufgehört
      clearInterval(becherUhr);
      if (becher.zustand === 'genug') { if (OS.nativ && OS.nativ.haptik) OS.nativ.haptik('wurf'); handAktion(handNr, { typ: 'wuerfeln', vorgabe: vorgabe() }); }
      else { becherSetzen('zukurz'); clearTimeout(zukurzUhr); zukurzUhr = setTimeout(() => { if (becher.zustand === 'zukurz') becherSetzen('bereit'); }, 1500); }
    }
  }
  /* ---------- FR-14: Würfelbecher von oben (nur in der iOS-App, OS.nativ; Safari behält FR-03) ----------
     Ist der Skipper am Zug und muss würfeln, deckt eine eigene Ebene den ganzen Bildschirm: der Becher von oben,
     darin ein 3D-Würfel in Originalgrösse (1,6 cm). Kippen rollt ihn an die tiefe Seite, Schütteln wirft ihn an die
     Wand (Klappern und Vibration bei jedem Anschlag, beides abschaltbar). Umdrehen (Display oder Kopf nach unten,
     250 ms gehalten) wirft immer, auch ohne Schütteln, mit der Haptik 'wurf'. Doppeltipp auf den Becher wirft auch
     (ohne Sensor). Die Augenzahl kommt aus dem Kern, nicht aus der Lage des Würfels.
     Wartefeld: erst „Wegsegeln“ / „Nochmal würfeln“ im Steuerstand, „Nochmal würfeln“ zeigt den Becher.
     „Steuerstand“ oben links blendet den Becher aus (Spi setzen, Belt, Angebote); „Zum Becher“ holt ihn zurück.
     Die Ebene liegt ausserhalb von #phone-N, damit das Neuzeichnen der Hand die Physik nicht unterbricht.
     Optik: becher.css (aus dem Mock-up feature-requests/FR-14-becher-ios.html). */
  const BECHER_OBEN = MODUS === 'hand' && !!OS.nativ;
  const becherOben = (() => {
    if (!BECHER_OBEN) return null;
    const PX_CM = 62.5;                                   // CSS-Pixel pro cm auf dem iPhone (≈ 160 pt/Zoll)
    /* NACHSTELLEN (Dans Gefühl): Physik des Würfels im Becher. Schütteln wirkt wie in echt: Der Becher bewegt sich
       unter dem Würfel weg, der Würfel bleibt träge und fliegt an die Wand (RUCK = 1 heisst 1:1 in Zentimetern). */
    const PHYSIK = {
      RUCK: 1.6,            // Übertragung Ruck → Würfelimpuls (1 = physikalisch, grösser = lebhafter)
      RUCK_SCHWELLE: 0.5,   // m/s²: darunter zählt die Bewegung nicht (Sensorrauschen, ruhige Hand)
      DRALL_AB: 3,          // m/s²: ab diesem Ruck dreht sich der Würfel zusätzlich wild
      KIPPEN: 260,          // px/s² je m/s² Neigung: wie schnell er zur tiefen Seite rollt
      REIBUNG: 0.45,        // Verlust pro Sekunde auf dem Becherboden (0 = Eis)
      ABPRALL: 0.8,         // Anteil der Geschwindigkeit, der an der Wand zurückkommt
      VMAX: 4000,           // px/s, Obergrenze
      ANSCHLAG_AB: 70,      // px/s Aufprall: ab da klappert und vibriert es
      ANSCHLAG_VOLL: 1500,  // px/s Aufprall für volle Stärke von Klappern und Vibration
      ANSCHLAG_ABSTAND: 55  // ms Mindestabstand zweier Anschläge
    };
    const UMDREHEN = {
      HALTEN: 130,          // ms Display/Kopf nach unten, bis es wirft (Hinlegen mit Display nach oben wirft nie)
      AUFRECHT_VORHER: 300, // ms aufrecht, bevor Umdrehen zählt (liegt es beim Zugbeginn schon verkehrt, wirft es nicht)
      SCHWELLE: 6.5         // m/s² Schwerkraft auf der Display- bzw. Kopfseite
    };
    const QUER_HALTEN = 1500;   // ms stabil im Querformat, bis die Queransicht (FR-02) den Becher ablöst
    const WUERFEL = Math.round(1.6 * PX_CM);              // 100 px
    const st = {
      an: false, key: null, weg: null, geworfen: null, warte: null,
      px: 0, py: 0, vx: 0, vy: 0, rx: -20, ry: 25, rz: 0, wx: 0, wy: 0,
      gx: 0, gy: 0, maus: false, sperre: 0, quer: false, querSeit: 0, sensorZeit: -1e9, stehtQuer: false, letzterSchlag: 0, kopfueber: 0, scharf: 0, uhr: null, zeit: 0, tipp: null
    };
    let klapperAn = localStorage.getItem('ostsee-klapper') !== 'aus';
    let vibrationAn = localStorage.getItem('ostsee-vibration') !== 'aus';
    const el = document.createElement('section');
    el.className = 'becher-oben'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Würfelbecher');
    el.style.setProperty('--wuerfel', WUERFEL + 'px');
    const flaechen = [1, 2, 3, 4, 5, 6].map(n => `<div class="bo-fl bo-f${n}">${augenHtml(n)}</div>`).join('');
    el.innerHTML = `
      <div class="bo-leiste">
        <button type="button" class="bo-zurueck" data-bo="steuerstand">‹ Steuerstand</button>
        <span class="bo-schalter">
          <button type="button" class="bo-schalt" data-bo="klapper" aria-pressed="${klapperAn}" aria-label="Klappern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="bo-wellen" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/><path class="bo-strich" d="M3 3l18 18"/></svg></button>
          <button type="button" class="bo-schalt" data-bo="vibration" aria-pressed="${vibrationAn}" aria-label="Vibration"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="4" width="8" height="16" rx="2"/><path class="bo-wellen" d="M4 9v6M20 9v6M1.5 11v2M22.5 11v2"/><path class="bo-strich" d="M3 3l18 18"/></svg></button>
        </span>
      </div>
      <div class="bo-titel"></div>
      <div class="bo-becher" role="button" tabindex="0" aria-label="Becher. Umdrehen oder doppelt tippen wirft.">
        <div class="bo-innen"><div class="bo-schatten"></div><div class="bo-wuerfel">${flaechen}</div></div>
      </div>
      <p class="bo-hinweis"><b>Umdrehen wirft</b><br>oder Doppeltipp auf den Becher</p>
      <div class="bo-spi" hidden></div>
      <button type="button" class="bo-erlauben" data-bo="erlauben" hidden>Schütteln einschalten</button>`;
    document.body.appendChild(el);
    const $b = s => el.querySelector(s);
    const becherEl = $b('.bo-becher'), wEl = $b('.bo-wuerfel'), schEl = $b('.bo-schatten');

    const schluessel = () => S.id + ':' + S.zugNr + ':' + S.zug.wurfNr + ':' + (S.zug.warten || 0) + ':' + S.zug.phase;
    const warteDran = () => !!(S && S.zug && S.aktiv === handNr && (S.zug.phase === 'wartewahl' || S.zug.phase === 'warten'));
    // Was der Becher wirft: in der Phase start „würfeln“, auf dem Wartefeld nach „Nochmal würfeln“ den Wartewurf
    function auftrag() {
      if (!S || !S.zug || !S.skipper[handNr]) return null;
      const k = schluessel();
      if (becherDran()) return { k, a: { typ: 'wuerfeln', vorgabe: vorgabe() } };
      if (warteDran() && st.warte === k) return { k, a: [{ typ: 'warten', nach: S.zug.warten || 0 }, { typ: 'wuerfeln', vorgabe: vorgabe() }] };   // wie „warten-wuerfeln“
      return null;
    }
    function pruefen() {
      const t = auftrag();
      if (st.quer && !querJetzt()) { st.quer = false; st.querSeit = 0; }   // zurück im Hochformat: Becher wieder, solange am Zug
      const zeigen = !!t && !st.quer && st.weg !== t.k && st.geworfen !== t.k && performance.now() > st.sperre;   // kurz nach dem Wurf nicht wieder aufgehen
      if (zeigen && !st.an) oeffnen(t.k);
      else if (!zeigen && st.an) schliessen();
      if (st.an) {
        const sk = S.skipper[handNr];
        $b('.bo-titel').textContent = S.zug.phase === 'start' ? `${sk.name} würfelt` : `Wartefeld · Wurf ${(S.zug.warten || 0) + 1} von 3`;
        $b('.bo-hinweis').hidden = localStorage.getItem('ostsee-becher-hinweis') === String(S.id);
        $b('.bo-erlauben').hidden = !bewegungNoetig();
        spiZeichnen(sk);
      }
    }
    // Spi direkt am Becher (gleiche Regel wie sackZeileHtml): setzen nur am Zug in der Phase start, Spi im Sack, keiner am Mast
    function spiZeichnen(sk) {
      const box = $b('.bo-spi'), imSack = sk.spi.filter(x => x === 'sack').length;
      const start = S.zug.phase === 'start' && S.aktiv === handNr;
      if (!start || (!imSack && !sk.spiMast)) { box.hidden = true; box.innerHTML = ''; return; }
      box.hidden = false;
      const html = sk.spiMast
        ? `<button type="button" class="bo-spi-knopf am-mast" data-bo="spi-bergen" aria-label="Spi am Mast, doppelt. Spi bergen"><svg class="bo-spi-segel" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M7 4c6 1 10 6 10 12H7"/></svg>Spi bergen<small>am Mast ×2</small></button>`
        : `<button type="button" class="bo-spi-knopf" data-bo="spi-setzen" aria-label="Spi setzen, ${imSack} im Sack"><svg class="bo-spi-segel" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M7 4c6 1 10 6 10 12H7"/></svg>Spi setzen<small><b>${imSack}</b> im Sack</small></button>`;
      if (box.innerHTML !== html) box.innerHTML = html;
    }
    function oeffnen(k) {
      st.an = true; st.key = k; el.hidden = false; document.documentElement.classList.add('becher-offen');
      Object.assign(st, { px: 0, py: 0, vx: 0, vy: 0, wx: 0, wy: 0, rx: -20 + Math.random() * 40, ry: Math.random() * 360, rz: Math.random() * 360, kopfueber: 0, scharf: 0 });
      wEl.classList.remove('faellt'); becherEl.classList.remove('weg');
      st.zeit = performance.now(); cancelAnimationFrame(st.uhr); st.uhr = requestAnimationFrame(takt);
      ton.frei();
    }
    function schliessen() {
      st.an = false; el.hidden = true; document.documentElement.classList.remove('becher-offen');
      cancelAnimationFrame(st.uhr);
    }
    // Physik in Pixeln und Sekunden. Schwerkraft in der Bildschirmebene: gx nach rechts, gy nach unten (m/s²).
    function takt(t) {
      if (!st.an) return;
      querPruefen(); if (!st.an) return;
      const dt = Math.min(0.05, (t - st.zeit) / 1000); st.zeit = t;
      const innen = becherEl.clientWidth * 0.84, R = Math.max(10, innen / 2 - WUERFEL * 0.62);
      st.vx += st.gx * PHYSIK.KIPPEN * dt; st.vy += st.gy * PHYSIK.KIPPEN * dt;
      const reib = Math.exp(-PHYSIK.REIBUNG * dt); st.vx *= reib; st.vy *= reib;
      st.px += st.vx * dt; st.py += st.vy * dt;
      const r = Math.hypot(st.px, st.py);
      if (r > R) {
        const nx = st.px / r, ny = st.py / r, vn = st.vx * nx + st.vy * ny;
        st.px = nx * R; st.py = ny * R;
        if (vn > 0) {
          st.vx -= (1 + PHYSIK.ABPRALL) * vn * nx; st.vy -= (1 + PHYSIK.ABPRALL) * vn * ny;
          st.wx += (Math.random() - 0.5) * vn * 0.6; st.wy += (Math.random() - 0.5) * vn * 0.6;
          if (vn > PHYSIK.ANSCHLAG_AB) anschlag(Math.min(1, vn / PHYSIK.ANSCHLAG_VOLL));
        }
      }
      const v = Math.hypot(st.vx, st.vy), roll = 57.3 / (WUERFEL / 2);
      st.rx += (st.wx - st.vy * roll) * dt; st.ry += (st.wy + st.vx * roll) * dt; st.rz += st.vx * 0.05 * dt;
      st.wx *= Math.exp(-3 * dt); st.wy *= Math.exp(-3 * dt);
      if (v < 25 && Math.abs(st.wx) + Math.abs(st.wy) < 40) {   // in Ruhe auf eine Fläche kippen
        const z = 1 - Math.exp(-8 * dt);
        st.rx += (Math.round(st.rx / 90) * 90 - st.rx) * z; st.ry += (Math.round(st.ry / 90) * 90 - st.ry) * z;
      }
      const hoch = Math.min(WUERFEL * 0.3, v * 0.03);
      wEl.style.transform = `translate(${st.px.toFixed(1)}px,${st.py.toFixed(1)}px) translateZ(${hoch.toFixed(1)}px) rotateX(${st.rx.toFixed(1)}deg) rotateY(${st.ry.toFixed(1)}deg) rotateZ(${st.rz.toFixed(1)}deg)`;
      schEl.style.transform = `translate(${(st.px + 5 + hoch * 0.3).toFixed(1)}px,${(st.py + 8 + hoch * 0.5).toFixed(1)}px) scale(${(1 + hoch / WUERFEL).toFixed(3)})`;
      schEl.style.opacity = (1 - hoch / WUERFEL).toFixed(2);
      st.uhr = requestAnimationFrame(takt);
    }
    function anschlag(s) {
      const t = performance.now(); if (t - st.letzterSchlag < PHYSIK.ANSCHLAG_ABSTAND) return; st.letzterSchlag = t;
      if (klapperAn) ton.klapper();
      if (vibrationAn && OS.nativ.haptik) OS.nativ.haptik('rassel', s);
      becherEl.classList.remove('schlag'); void becherEl.offsetWidth; becherEl.classList.add('schlag');
    }
    // Geräteachsen (x rechts, y oben, hochkant) auf Bildschirmachsen (x rechts, y unten), auch wenn die Ansicht gedreht ist.
    // window.orientation: 90 = gegen den Uhrzeiger gedreht, −90 = mit dem Uhrzeiger, 180 = Kopf nach unten.
    const winkel = () => ((typeof window.orientation === 'number' ? window.orientation : screen.orientation ? screen.orientation.angle : 0) + 360) % 360;
    function schirm(x, y) {
      switch (winkel()) { case 90: return [-y, -x]; case 270: return [y, x]; case 180: return [-x, y]; default: return [x, -y]; }
    }
    // Queransicht (FR-02) erst nach QUER_HALTEN ms echtem Querformat: Ansicht quer und, wenn der Sensor läuft, das iPhone
    // steht auf der langen Kante (Schwerkraft entlang x). Kippen zum Rollen (flach gehalten) zählt so nicht.
    const querJetzt = () => !!(QUER && QUER.matches) && (performance.now() - st.sensorZeit > 600 || st.stehtQuer);
    function querPruefen() {
      if (!st.an) return;
      if (!querJetzt()) { st.querSeit = 0; return; }
      const t = performance.now();
      if (!st.querSeit) st.querSeit = t;
      else if (t - st.querSeit >= QUER_HALTEN) { st.quer = true; schliessen(); zeichneHand(handNr); }
    }
    // Sensor: dieselbe devicemotion-Erlaubnis wie FR-03 (bewegung() reicht die Ereignisse hierher)
    function bewegung(e) {
      if (!st.an) return;
      const a = e.accelerationIncludingGravity, l = e.acceleration;
      if (a && a.x != null) {
        if (!st.maus) [st.gx, st.gy] = schirm(a.x, a.y);   // iOS: Werte zeigen in Richtung der Schwerkraft, y nach oben
        st.sensorZeit = performance.now(); st.stehtQuer = Math.abs(a.x) > 6.5 && Math.abs(a.z) < 6.5;
        // Umdrehen: Display nach unten (z > 0) oder Kopf nach unten (y > 0), erst „scharf“ nach 300 ms aufrecht
        const t = performance.now(), ueber = a.z > UMDREHEN.SCHWELLE || a.y > UMDREHEN.SCHWELLE;
        if (!ueber) { st.kopfueber = 0; if (!st.scharf) st.scharf = t; }
        else if (st.scharf && t - st.scharf > UMDREHEN.AUFRECHT_VORHER) { if (!st.kopfueber) st.kopfueber = t; else if (t - st.kopfueber >= UMDREHEN.HALTEN) return werfen('umdrehen'); }
      }
      if (l && l.x != null) {                             // Schütteln: der Würfel bleibt träge, der Becher bewegt sich
        // Sofort, ohne Glätten: Impuls = −Beschleunigung × Zeit seit dem letzten Sensorwert, in px (1 m = 100 × PX_CM)
        const t = performance.now(), dtb = Math.min(0.05, Math.max(0.008, (t - (st.letzteBew || t - 16)) / 1000)); st.letzteBew = t;
        const ruck = Math.hypot(l.x, l.y);
        if (ruck > PHYSIK.RUCK_SCHWELLE) {
          const k = PHYSIK.RUCK * 100 * PX_CM * dtb;
          const [sx, sy] = schirm(l.x, l.y); st.vx -= sx * k; st.vy -= sy * k;
          const m = Math.hypot(st.vx, st.vy); if (m > PHYSIK.VMAX) { st.vx *= PHYSIK.VMAX / m; st.vy *= PHYSIK.VMAX / m; }
        }
        if (Math.hypot(l.x, l.y, l.z) > PHYSIK.DRALL_AB) { st.wx += (Math.random() - 0.5) * 500; st.wy += (Math.random() - 0.5) * 500; }
      }
    }
    function werfen(art) {
      const t = auftrag(); if (!st.an || !t) return;
      st.geworfen = t.k; st.sperre = performance.now() + 1200;
      [].concat(t.a).forEach(x => handAktion(handNr, x));   // sofort senden: das iPad startet den Wurf, sobald der Stand ankommt
      if (art === 'umdrehen' && vibrationAn && OS.nativ.haptik) OS.nativ.haptik('wurf');
      if (art === 'umdrehen' && klapperAn) { ton.klapper(); setTimeout(() => ton.klapper(), 90); }
      localStorage.setItem('ostsee-becher-hinweis', S.id);
      wEl.classList.add('faellt'); becherEl.classList.add('weg');
      setTimeout(() => { if (st.geworfen === t.k) schliessen(); }, 200);
      // Kam nichts an (Verbindung weg), nach 2,5 s den Becher wieder zeigen
      setTimeout(() => { if (st.geworfen === t.k && auftrag() && auftrag().k === t.k) { st.geworfen = null; schliessen(); pruefen(); } else pruefen(); }, 2500);
    }

    // Doppeltipp (zwei Tipps in 350 ms, nah beieinander) und Tastatur
    becherEl.addEventListener('pointerdown', e => {
      const t = performance.now();
      if (st.tipp && t - st.tipp.t < 350 && Math.hypot(e.clientX - st.tipp.x, e.clientY - st.tipp.y) < 40) { st.tipp = null; e.preventDefault(); return werfen('doppeltipp'); }
      st.tipp = { t, x: e.clientX, y: e.clientY };
    });
    becherEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); werfen('taste'); } });
    becherEl.addEventListener('dblclick', e => e.preventDefault());
    // Attrappe im Browser: die Maus über dem Becher kippt ihn
    if (OS.nativ.attrappe) {
      becherEl.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = becherEl.getBoundingClientRect();
        st.maus = true; st.gx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))) * 9.81; st.gy = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2))) * 9.81;
      });
      becherEl.addEventListener('pointerleave', () => { st.maus = false; st.gx = st.gy = 0; });
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-bo]'); if (!b) return;
      const a = b.dataset.bo;
      if (a === 'steuerstand') { st.weg = st.key; schliessen(); }
      else if (a === 'spi-setzen') handAktion(handNr, { typ: 'spi_setzen', skipper: handNr });
      else if (a === 'spi-bergen') handAktion(handNr, { typ: 'spi_bergen', skipper: handNr });
      else if (a === 'klapper') { klapperAn = !klapperAn; localStorage.setItem('ostsee-klapper', klapperAn ? 'an' : 'aus'); b.setAttribute('aria-pressed', klapperAn); if (klapperAn) ton.klapper(); }
      else if (a === 'vibration') { vibrationAn = !vibrationAn; localStorage.setItem('ostsee-vibration', vibrationAn ? 'an' : 'aus'); b.setAttribute('aria-pressed', vibrationAn); if (vibrationAn && OS.nativ.haptik) OS.nativ.haptik('rassel', 0.6); }
      else if (a === 'erlauben') sensorErlauben().then(pruefen);
    });
    return {
      pruefen, bewegung,
      zeigen() { st.weg = null; st.geworfen = null; pruefen(); },
      warten() { st.warte = schluessel(); st.weg = null; st.geworfen = null; pruefen(); },
      // Für Tests im Browser (?nativattrappe): Schütteln und Umdrehen ohne Sensor
      probe: OS.nativ.attrappe ? {
        schuetteln(n = 1) { for (let i = 0; i < n; i++) { const w = Math.random() * 6.283; bewegung({ accelerationIncludingGravity: { x: 0, y: -9.81, z: -1 }, acceleration: { x: Math.cos(w) * 25, y: Math.sin(w) * 25, z: 0 } }); } },
        umdrehen() { st.scharf = performance.now() - 1000; st.kopfueber = performance.now() - 300; bewegung({ accelerationIncludingGravity: { x: 0, y: 0, z: 9.81 }, acceleration: null }); },
        zustand: () => ({ an: st.an, key: st.key, weg: st.weg, geworfen: st.geworfen, px: st.px, py: st.py, klapperAn, vibrationAn })
      } : null
    };
  })();
  if (becherOben) OS.becherOben = becherOben;
  /* ---------- FR-02: iPhone quer (Optik IMPECCABLE, styles.css „FR-02 · iPHONE QUER“) ----------
     Links der Spielplan (ein Finger verschiebt, zwei zoomen), beide Yachten live, nur die eigenen Häfen mit
     Logbuch-Nummer; rechts die Logbuch-Stationen (Tipp: Plan fährt hin, Griff: Reihenfolge). Spi, Karten
     und Zug bestätigen gibt es nur hochkant. */
  const QUER = MODUS === 'hand' && window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 520px)') : null;
  if (QUER) QUER.addEventListener('change', () => zeichneHand(handNr));
  // Fläche neu messen, wenn sich Fenster, Ausrichtung oder sichtbarer Bereich ändern (z. B. Safari-Leisten, schmaleres Logbuch)
  const querNeuMessen = () => { const el = $('#phone-' + handNr), q = el && el.querySelector('.quer'); if (q) querInsel(q); if (q && S) renderQuer(handNr, el); };
  // Seite der Kamera-Insel (Notch/Dynamic Island) im Querformat, für den Safe-Area-Rand im CSS (IMPECCABLE):
  // landscape-primary = Insel links, landscape-secondary = Insel rechts (Angabe IMPECCABLE, Dan prüft auf dem Gerät).
  // Fallback window.orientation: 90 = Insel links, −90 = Insel rechts. Unbekannt: kein Attribut (Rand beidseitig).
  function querInsel(q) {
    const typ = screen.orientation && screen.orientation.type, alt = typeof window.orientation === 'number' ? window.orientation : null;
    const seite = typ === 'landscape-primary' ? 'links' : typ === 'landscape-secondary' ? 'rechts' : !typ && alt === 90 ? 'links' : !typ && alt === -90 ? 'rechts' : null;
    if (seite) q.dataset.insel = seite; else delete q.dataset.insel;
  }
  if (QUER) { if (screen.orientation) screen.orientation.addEventListener('change', querNeuMessen); addEventListener('resize', querNeuMessen); addEventListener('orientationchange', () => setTimeout(querNeuMessen, 300)); if (window.visualViewport) visualViewport.addEventListener('resize', querNeuMessen); }
  let querKam = null;   // { s, tx, ty } in Pixeln der .quer-plan-Fläche
  const QUER_MAX = 8;
  function querMasse(el) {
    // Tatsächlich sichtbare Fläche von .quer-plan: getBoundingClientRect, beschnitten auf den sichtbaren Bereich
    // (visualViewport: in Safari quer ist 100vh grösser als das Sichtbare), in CSS-Pixeln der Fläche.
    const plan = el.querySelector('.quer-plan'), r = plan.getBoundingClientRect(), vv = window.visualViewport;
    const sx = r.width / (plan.offsetWidth || r.width || 1), sy = r.height / (plan.offsetHeight || r.height || 1);
    const sichtB = vv ? vv.offsetLeft + vv.width : innerWidth, sichtH = vv ? vv.offsetTop + vv.height : innerHeight;
    const W = Math.max(1, (Math.min(r.right, sichtB) - Math.max(r.left, 0)) / (sx || 1));
    const H = Math.max(1, (Math.min(r.bottom, sichtH) - Math.max(r.top, 0)) / (sy || 1));
    const a = B.bild.w / B.bild.h;
    const PH = H, PW = H * a;   // Welt: der Plan in voller Höhe der Fläche (Grundmassstab 1)
    return { plan, W, H, PW, PH };
  }
  const querMitte = (m, r, c) => ({ x: (B.cell.x0 + (c + 0.5) * B.cell.w) * m.PW, y: (B.cell.y0 + (r + 0.5) * B.cell.h) * m.PH });
  function querKamera(el, k, gleiten) {
    const m = querMasse(el), welt = el.querySelector('.quer-welt');
    k.s = Math.max(Math.min(1, m.W / m.PW), Math.min(QUER_MAX, k.s));
    k.tx = m.PW * k.s <= m.W ? (m.W - m.PW * k.s) / 2 : Math.min(0, Math.max(m.W - m.PW * k.s, k.tx));
    k.ty = m.PH * k.s <= m.H ? (m.H - m.PH * k.s) / 2 : Math.min(0, Math.max(m.H - m.PH * k.s, k.ty));
    querKam = k;
    querRaender(el, m, k);
    welt.classList.toggle('zieht', !gleiten);
    welt.style.transform = `translate(${k.tx}px, ${k.ty}px) scale(${k.s})`;
    welt.style.setProperty('--s', k.s.toFixed(3));
  }
  /* FR-08: Eigene offene Häfen ausserhalb des Ausschnitts als Hinweis am Rand, mit Pfeil (data-richtung), das Ziel gelb */
  const RICHTUNG_KURZ = ['n', 'no', 'o', 'so', 's', 'sw', 'w', 'nw'];
  function querRaender(el, m, k) {
    const box = el.querySelector('.quer-raender'); if (!box || !S) return;
    const i = +el.id.slice(-1), sk = S.skipper[i]; if (!sk) return;
    const ziel = naechstesZiel(sk), rand = 18, randX = 70;
    // Ziel zuerst platzieren (es bekommt den genauen Platz), dann die übrigen
    const reihe = sk.route.map((x, j) => ({ x, j })).sort((a, b) => (b.x === ziel) - (a.x === ziel));
    box.innerHTML = reihe.map(({ x, j }) => {
      if (x.erreicht || x.gestrichen) return '';
      const h = G.hafenNach(x.n); if (!h) return '';
      const p = querMitte(m, h.r, h.c), sx = k.tx + p.x * k.s, sy = k.ty + p.y * k.s;
      if (sx >= 0 && sx <= m.W && sy >= 0 && sy <= m.H) return '';   // im Ausschnitt
      const cx = m.W / 2, cy = m.H / 2, dx = sx - cx, dy = sy - cy;
      const f = Math.min(Math.abs(dx) > 0 ? (cx - randX) / Math.abs(dx) : 1e9, Math.abs(dy) > 0 ? (cy - rand) / Math.abs(dy) : 1e9);
      const x2 = cx + dx * f, y2 = cy + dy * f;
      const r8 = ((Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) % 8) + 8) % 8;
      return `<span class="quer-rand${ziel === x ? ' naechstes' : ''}" data-richtung="${RICHTUNG_KURZ[r8]}" style="left:${x2.toFixed(0)}px;top:${y2.toFixed(0)}px">${ROEM[j]} ${esc(x.n)}</span>`;
    }).join('');
    // Nicht übereinander: mit den echten Grössen entlang des Rands ausweichen (oben/unten seitlich, sonst senkrecht)
    const da = [], pr = el.querySelector('.quer-plan').getBoundingClientRect();
    el.querySelectorAll('.quer-hinweis, .quer-knoepfe').forEach(o => { const r = o.getBoundingClientRect(); if (r.width) da.push({ x: r.left - pr.left + r.width / 2, y: r.top - pr.top + r.height / 2, w: r.width + 8, h: r.height + 8 }); });
    [...box.children].forEach(sp => {
      let x = parseFloat(sp.style.left), y = parseFloat(sp.style.top);
      const w = sp.offsetWidth + 6, hh = sp.offsetHeight + 4, waagrecht = y <= rand + 1 || y >= m.H - rand - 1;
      const stoesst = () => da.some(o => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + hh) / 2);
      // Richtung einmal festlegen (zur Mitte hin), in kleinen Schritten; am Rand umkehren
      let dir = waagrecht ? (x > m.W / 2 ? -1 : 1) : (y > m.H / 2 ? -1 : 1);
      const x0 = x, y0 = y;
      for (let reihe = 0; reihe < 3 && stoesst(); reihe++) {   // passt es nicht, eine Reihe weiter nach innen
        if (reihe) { if (waagrecht) { y = y0 + (y0 > m.H / 2 ? -1 : 1) * hh * reihe; x = x0; } else { x = x0 + (x0 > m.W / 2 ? -1 : 1) * (w + 4) * reihe; y = y0; } }
        let d = dir;
        for (let n = 0; n < 120 && stoesst(); n++) {
          if (waagrecht) { x += d * 8; if (x < w / 2 || x > m.W - w / 2) { d = -d; x += d * 16; } }
          else { y += d * 6; if (y < hh / 2 || y > m.H - hh / 2) { d = -d; y += d * 12; } }
        }
      }
      x = Math.min(m.W - w / 2, Math.max(w / 2, x)); y = Math.min(m.H - hh / 2, Math.max(hh / 2, y));
      sp.style.left = x.toFixed(0) + 'px'; sp.style.top = y.toFixed(0) + 'px'; da.push({ x, y, w, h: hh });
    });
  }
  function querZeige(el, r, c, s) {
    const m = querMasse(el), p = querMitte(m, r, c), z = Math.max(s || 0, querKam ? querKam.s : 2.5);
    querKamera(el, { s: z, tx: m.W / 2 - p.x * z, ty: m.H / 2 - p.y * z }, true);
  }
  function renderQuer(i, el) {
    const sk = S.skipper[i], d = G.distanzen(posE(sk), !!S.streng);
    if (!el.querySelector('.quer')) {
      el.innerHTML = `<div class="quer">
        <div class="quer-plan">
          <div class="quer-welt"><img class="quer-karte" src="${PLANBILD}" alt=""><div class="quer-marken" style="display:contents"></div></div>
          <div class="quer-hinweis"></div>
          <div class="quer-raender"></div>
          <div class="quer-knoepfe">
            <button type="button" class="rundknopf" data-aktion="quer-plus" aria-label="Vergrössern">+</button>
            <button type="button" class="rundknopf" data-aktion="quer-minus" aria-label="Verkleinern">−</button>
            <button type="button" class="rundknopf" data-aktion="quer-ich" aria-label="Zu meiner Yacht"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg></button>
          </div>
        </div>
        <aside class="quer-logbuch"></aside>
      </div>`;
      bindeQuer(i, el);
      querInsel(el.querySelector('.quer'));
      querKam = null;
    }
    const m = querMasse(el), welt = el.querySelector('.quer-welt');
    welt.style.width = m.PW + 'px'; welt.style.height = m.PH + 'px';
    const naechstes = naechstesZiel(sk);
    const haefen = sk.route.map((x, j) => {
      const h = G.hafenNach(x.n); if (!h || x.gestrichen) return '';
      const p = querMitte(m, h.r, h.c), cls = x.erreicht ? ' erreicht' : naechstes === x ? ' naechstes' : '';
      return `<span class="quer-hafen${cls}" style="left:${p.x}px;top:${p.y}px">${ROEM[j]}</span>`;
    }).join('');
    const yachten = S.skipper.map((o, j) => { const p = querMitte(m, o.pos.r, o.pos.c); return `<span class="quer-yacht${j === i ? ' eigen' : ''}${j === S.aktiv ? ' dran' : ''}" style="left:${p.x}px;top:${p.y}px;--farbe:${o.farbe};--kurs:${(o.kurs || 0) * 45}deg" title="${esc(o.name)}"></span>`; }).join('');
    // FR-08: Die geplante Kurslinie (z.plan aus dem Spielstand) läuft live mit, in der Yachtfarbe, mit Wegpunkten.
    // Liegt in der Welt (wandert mit Pan/Zoom); Strichbreite bleibt am Bildschirm gleich. Klassen: .quer-kurs, .quer-wegpunkt
    let linie = '';
    const plan = S.zug && S.zug.plan, pz = S.zug && ['ziehen', 'gesetzt'].includes(S.zug.phase);
    if (plan && plan.weg.length && pz) {
      const ak = S.skipper[S.aktiv], a0 = querMitte(m, ak.pos.r, ak.pos.c);
      const pts = [a0].concat(plan.weg.map(([r, c]) => querMitte(m, r, c))).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const zr = B.cell.w * m.PW * 0.22;
      const wp = (plan.wp || []).map(k => plan.weg[k]).filter(Boolean).map(([r, c]) => { const p = querMitte(m, r, c); return `<circle class="quer-wegpunkt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${zr.toFixed(1)}" fill="#FFD42A" stroke="#0E2A47" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`; }).join('');
      const e = querMitte(m, plan.weg[plan.weg.length - 1][0], plan.weg[plan.weg.length - 1][1]);
      linie = `<svg class="quer-kurs" viewBox="0 0 ${m.PW} ${m.PH}" width="${m.PW}" height="${m.PH}" aria-hidden="true" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible">
        <polyline points="${pts}" fill="none" stroke="#0E2A47" stroke-opacity=".5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        <polyline points="${pts}" fill="none" stroke="${ak.farbe}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        ${wp}<circle class="quer-kurs-ende" cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="${zr.toFixed(1)}" fill="#fff" stroke="${ak.farbe}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    }
    el.querySelector('.quer-marken').innerHTML = linie + haefen + yachten;
    // FR-08: am Zug „Du bist dran · 8 Punkte unter Spi“, sonst Runde und Wind
    const z = S.zug, dran = i === S.aktiv && z.phase !== 'sieg';
    const pkt = (z.phase === 'ziehen' || z.phase === 'gesetzt') && z.ziele ? P.restPunkte(S) : null;
    el.querySelector('.quer-hinweis').innerHTML = dran
      ? `Du bist dran${pkt != null ? ` · <b>${pkt === 1 ? '1 Punkt' : pkt + ' Punkte'}</b>${z.spi ? ' unter Spi' : ''}` : ''}`
      : `Runde ${S.runde} · Wind aus <b>${RICHTUNG[S.wind]}</b>`;
    const erreicht = s => s.route.filter(x => x.erreicht).length;
    const andere = S.skipper.filter((_, j) => j !== i).map(o => `${esc(o.name)} ${erreicht(o)} von ${o.route.length}`).join(' · ');
    const aside = el.querySelector('.quer-logbuch'), routeY = scrollMerken(aside, '.route');
    aside.innerHTML = `<div class="quer-kopf"><span class="quer-wort">Logbuch</span><span><b>${esc(sk.name)}</b> · Yacht ${esc(sk.farbname)}</span></div>
      ${routeHtml(i, d)}
      <div class="quer-fuss"><b>${erreicht(sk)} von ${sk.route.length}</b><span>Häfen erreicht${andere ? ' · ' + andere : ''}</span></div>`;
    scrollSetzen(aside, '.route', routeY);
    bindeRoute(i, aside);
    if (!querKam) querZeige(el, sk.pos.r, sk.pos.c, 2.5); else querKamera(el, querKam, false);
  }
  function bindeQuer(i, el) {
    const plan = el.querySelector('.quer-plan'), zeiger = new Map();
    let geste = null;
    const lage = () => { const r = plan.getBoundingClientRect(), p = [...zeiger.values()];
      const x = p.reduce((a, q) => a + q.x, 0) / p.length - r.left, y = p.reduce((a, q) => a + q.y, 0) / p.length - r.top;
      const abst = p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; return { x, y, abst }; };
    const neu = () => { geste = zeiger.size ? { start: lage(), k: { ...querKam } } : null; };
    plan.addEventListener('pointerdown', e => {
      if (e.target.closest('.quer-knoepfe')) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { plan.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      plan.classList.add('zieht'); neu();
    });
    plan.addEventListener('pointermove', e => {
      if (!zeiger.has(e.pointerId) || !geste) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const jetzt = lage(), k0 = geste.k;
      const s = geste.start.abst && jetzt.abst ? k0.s * jetzt.abst / geste.start.abst : k0.s;
      // Punkt unter dem Schwerpunkt bleibt unter den Fingern
      const wx = (geste.start.x - k0.tx) / k0.s, wy = (geste.start.y - k0.ty) / k0.s;
      querKamera(el, { s, tx: jetzt.x - wx * s, ty: jetzt.y - wy * s }, false);
    });
    const los = e => { if (!zeiger.delete(e.pointerId)) return; if (!zeiger.size) plan.classList.remove('zieht'); neu(); };
    plan.addEventListener('pointerup', los); plan.addEventListener('pointercancel', los);
    // Tipp auf eine Station (nicht auf den Griff): Plan fährt zum Hafen
    el.querySelector('.quer-logbuch').addEventListener('click', e => {
      if (e.target.closest('[data-griff]')) return;
      const li = e.target.closest('li[data-zeile]'); if (!li) return;
      const x = S.skipper[i].route[+li.dataset.zeile], h = x && G.hafenNach(x.n);
      if (h) querZeige(el, h.r, h.c, 3);
    });
    el.querySelector('.quer-knoepfe').addEventListener('click', e => {
      const b = e.target.closest('[data-aktion]'); if (!b || !querKam) return;
      const m = querMasse(el), f = b.dataset.aktion === 'quer-plus' ? 1.6 : b.dataset.aktion === 'quer-minus' ? 1 / 1.6 : 0;
      if (f) { const s = querKam.s * f; querKamera(el, { s, tx: m.W / 2 - (m.W / 2 - querKam.tx) * s / querKam.s, ty: m.H / 2 - (m.H / 2 - querKam.ty) * s / querKam.s }, true); }
      else { const sk = S.skipper[i]; querZeige(el, sk.pos.r, sk.pos.c, 3); }
    });
  }

  const letzterWurf = {};
  function rolltJetzt(i) {
    const z = S.zug, dran = i === S.aktiv;
    const r = dran && z.augen && letzterWurf[i] !== undefined && letzterWurf[i] !== z.wurfNr;
    letzterWurf[i] = z.wurfNr;
    return r;
  }
  /* iPhone: Das Dokument darf nie gescrollt sein. Alles liegt in .tisch (position:fixed); ist das Fenster trotzdem
     verschoben (iOS nach Tastatur, Drehen, Zurückkehren, Gummiband), stimmen Gezeichnetes und Treffer nicht mehr
     überein: Tipps landen eine oder zwei Zeilen tiefer (Dans Gerätetest 19.12., iPhone 16 Pro). Darum sofort zurück auf 0. */
  if (MODUS === 'hand') {
    const nullen = () => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); };
    addEventListener('scroll', nullen, { passive: true });
    addEventListener('pageshow', nullen); addEventListener('resize', nullen); addEventListener('orientationchange', () => setTimeout(nullen, 300));
    document.addEventListener('visibilitychange', nullen);
    if (window.visualViewport) { visualViewport.addEventListener('resize', nullen); visualViewport.addEventListener('scroll', nullen); }
    addEventListener('touchstart', nullen, { passive: true, capture: true });
    nullen();
  }
  /* Diagnose für den Gerätetest: ?diag oder dreimal schnell auf die Kopfzeile (Name) tippen schaltet ein/aus.
     Zeigt Fenster- und Sichtbereichsmasse und bei jeder Berührung ein Kreuz an der gemeldeten Stelle samt
     getroffenem Element. Liegt das Kreuz nicht unter dem Finger, verschiebt iOS Treffer gegenüber der Anzeige. */
  if (MODUS === 'hand') {
    let diagAn = q.has('diag') || localStorage.getItem('ostsee-diag') === 'an', tipps = [];
    const feld = document.createElement('div'), kreuz = document.createElement('div');
    feld.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top,0px) + 2px);z-index:9999;pointer-events:none;background:rgba(0,0,0,.78);color:#fff;font:11px/1.3 ui-monospace,monospace;padding:4px 6px;border-radius:6px;white-space:pre;max-width:96vw;overflow:hidden';
    kreuz.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;width:30px;height:30px;margin:-15px 0 0 -15px;border:2px solid #f0f;border-radius:50%;box-shadow:0 0 0 1px #fff';
    const name = el => !el ? '–' : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (el.dataset && el.dataset.aktion ? '[' + el.dataset.aktion + ']' : el.dataset && el.dataset.griff ? '[griff ' + el.dataset.griff + ']' : '');
    let letzter = '';
    const zeigen = () => {
      if (!diagAn) { feld.remove(); kreuz.remove(); return; }
      if (!feld.isConnected) document.body.append(feld, kreuz);
      const vv = window.visualViewport, t = $('#tisch') ? $('#tisch').getBoundingClientRect() : null;
      feld.textContent = `inner ${innerWidth}×${innerHeight}  screen ${screen.width}×${screen.height}  dpr ${devicePixelRatio}\n`
        + `scroll ${scrollX},${scrollY}  vv ${vv ? `${Math.round(vv.width)}×${Math.round(vv.height)} off ${Math.round(vv.offsetLeft)},${Math.round(vv.offsetTop)} pageTop ${Math.round(vv.pageTop)} s ${vv.scale.toFixed(2)}` : '–'}\n`
        + `tisch ${t ? Math.round(t.top) + '…' + Math.round(t.bottom) : '–'}  standalone ${navigator.standalone ? 'ja' : 'nein'}\n` + letzter;
    };
    addEventListener('pointerdown', e => {
      if (e.target.closest && e.target.closest('.lb-kopf .wer')) { const t = performance.now(); tipps = tipps.filter(x => t - x < 700).concat(t); if (tipps.length >= 3) { tipps = []; diagAn = !diagAn; localStorage.setItem('ostsee-diag', diagAn ? 'an' : 'aus'); } }
      if (!diagAn) return zeigen();
      kreuz.style.left = e.clientX + 'px'; kreuz.style.top = e.clientY + 'px';
      letzter = `tipp ${Math.round(e.clientX)},${Math.round(e.clientY)} (${e.pointerType})  ziel ${name(e.target)}\n  unter Punkt ${name(document.elementFromPoint(e.clientX, e.clientY))}`;
      zeigen();
    }, true);
    ['scroll', 'resize'].forEach(t => { addEventListener(t, zeigen, { passive: true }); if (window.visualViewport) visualViewport.addEventListener(t, zeigen); });
    if (diagAn) addEventListener('load', zeigen);
    setTimeout(zeigen, 500);
  }

  /* Nicht neu zeichnen, solange ein Finger auf dem Handy liegt: Ein neuer Stand (Zug des anderen Skippers,
     Verbindungsstatus, Becher) ersetzt sonst den Knopf zwischen Berühren und Loslassen (der Tipp geht verloren)
     oder reisst die Route beim Ziehen weg. Nachgeholt wird kurz nach dem Loslassen (nach dem click).
     Ein Finger, der 4 s ohne Ereignis liegt, gilt als verloren (iOS schickt nicht immer pointerup). */
  const finger = new Set();
  let fingerZeit = 0, wartet = null, wartUhr = null;
  function nachholen() { clearTimeout(wartUhr); if (wartet == null) return; const i = wartet; wartet = null; zeichneHand(i); }
  function fingerPruefen() {
    if (finger.size && performance.now() - fingerZeit < 4000) { clearTimeout(wartUhr); wartUhr = setTimeout(fingerPruefen, 500); return; }
    finger.clear(); nachholen();
  }
  if (MODUS === 'hand') {
    const hoch = e => { finger.delete(e.pointerId); fingerZeit = performance.now(); if (!finger.size && wartet != null) { clearTimeout(wartUhr); wartUhr = setTimeout(nachholen, 80); } };
    addEventListener('pointerdown', e => { finger.add(e.pointerId); fingerZeit = performance.now(); }, true);
    addEventListener('pointermove', e => { if (finger.has(e.pointerId)) fingerZeit = performance.now(); }, true);
    addEventListener('pointerup', hoch, true); addEventListener('pointercancel', hoch, true);
    document.addEventListener('visibilitychange', () => { finger.clear(); nachholen(); });
  }
  // Scroll-Stand einer Liste über das Neuzeichnen retten (sonst springt das Logbuch bei jedem Stand nach oben)
  const scrollMerken = (el, sel) => { const x = el.querySelector(sel); return x ? x.scrollTop : 0; };
  const scrollSetzen = (el, sel, y) => { const x = el.querySelector(sel); if (x && y) x.scrollTop = y; };

  /* FR-08 · iPhone hochkant: „Nächstes Ziel“ mit Entfernung und die Segelsack-Zeile (Optik IMPECCABLE, styles.css) */
  const logbuchAuf = {};   // Skipper → Zugnummer, in der „Logbuch ⌃“ getippt wurde (gilt bis zum Zugwechsel)
  function zielKarteHtml(i, d) {
    const sk = S.skipper[i], ziel = naechstesZiel(sk);
    const name = ziel ? ziel.n : ZIEL, j = ziel ? sk.route.indexOf(ziel) : -1, weit = G.hafenDistanz(d, name);
    return `<div class="lb-ziel"><span class="lb-ziel-titel">${ziel ? 'Nächstes Ziel' : 'Zurück nach'}</span>
      <div class="lb-ziel-zeile">${j >= 0 ? `<span class="nr">${ROEM[j]}</span>` : ''}<b>${esc(name)}</b><span class="lb-ziel-weit">${weit > 0 ? felderText(weit) : weit === 0 ? 'da' : ''}</span></div>${pipsHtml(sk)}</div>${erreichtHtml(sk)}`;
  }
  function sackZeileHtml(i) {
    const sk = S.skipper[i], z = S.zug, dran = i === S.aktiv;
    const sackKann = dran && z.phase === 'start' && !sk.spiMast && sk.spi.includes('sack');
    const chips = sk.spi.map((st, j) => st === 'sack' ? (sackKann ? `<button type="button" class="chip-spi" data-aktion="spi-setzen" data-wer="${i}" aria-label="Spi ${j + 1} an den Mast setzen">Spi ${j + 1}</button>` : `<span class="chip-spi">Spi ${j + 1}</span>`) : '').join('');
    const mast = sk.spiMast ? '<span class="chip-spi am-mast">Spi am Mast ×2</span>' : '';
    return `<div class="lb-sack"><span>Segelsack</span>${mast}${chips}<button type="button" class="lb-auf" data-aktion="logbuch-auf" data-wer="${i}">Logbuch ⌃</button></div>`;
  }
  /* ---------- FR-10 Ansicht C: Fernglas auf dem Handy (hochkant) ----------
     Die Querkarte (gleiche Welt, Pan und Pinch) hochkant und stark gezoomt um die eigene Yacht. Der Kurs wird gezogen wie
     in A am iPad (Dans Entscheid 3, Details COORDINATOR): Ein Finger auf der eigenen Yacht oder dem Linienende zieht die
     Kurslinie, sonst verschiebt er die Karte; zwei Finger zoomen. Lang tippen auf die Linie setzt einen Wegpunkt.
     „Zurück“ und „Fahren“ wie in A. Linie, Punkte und Kursänderungen kommen aus demselben Code wie am iPad
     (kursNachZelle, kursSvgFuer, haltenRing, Kernaktion „kurs“). Gelbe Felder wie in A: beim Sonderstart (Tipp setzt)
     und mit „Reichweite zeigen“. Hafenwahl als .hafen-wahl. Der Ausschnitt geht als „blick“ ans iPad (Fernglas-Rahmen).
     Optik: styles.css „ANSICHT C · FERNGLAS“, Linie wie FR-04 (.fg-kurs). */
  const FG_FELD = 50;   // gewünschte Feldbreite in px
  const fgKurse = {};   // Skipper → { kurs, geste, halten }
  const fgK = i => fgKurse[i] || (fgKurse[i] = { kurs: null, geste: null, halten: null });
  const fgLinie = i => i === S.aktiv && linieAktiv();
  // wie kursPruefen am iPad: verwerfen bei neuem Zug, übernehmen aus dem Spielstand, wenn ein anderes Gerät ihn geändert hat
  function fgKursPruefen(i) {
    const f = fgK(i), z = S.zug, ps = fgLinie(i) ? planStand(z) : '';
    if (f.kurs && (!fgLinie(i) || f.kurs.basis !== JSON.stringify(z.lauf) + S.zugNr)) f.kurs = null;
    if (f.kurs && !f.geste && f.kurs.stand != null && ps !== f.kurs.stand && ps !== f.kurs.vorher) f.kurs = null;
    if (!f.kurs && ps) { f.kurs = kursAus(z.plan.weg, z.plan.wp); if (f.kurs) f.kurs.stand = f.kurs.vorher = ps; }
    return f.kurs;
  }
  function fgSenden(i) {
    const f = fgK(i), z = S.zug, weg = kursWeg(f.kurs), wp = f.kurs ? f.kurs.wegpunkte || [] : [], vorher = planStand(z);
    if (!f.kurs) f.kurs = { basis: JSON.stringify(z.lauf) + S.zugNr, pfad: [], halt: '', wegpunkte: [] };
    f.kurs.stand = weg.length ? JSON.stringify([weg, wp]) : ''; f.kurs.vorher = vorher;   // bis der Plan antwortet, gilt der eigene Kurs
    handAktion(i, { typ: 'kurs', weg, wp });
  }
  function fgHinweis(el, t) { const h = el.querySelector('.fg .quer-hinweis'); if (h) { h.textContent = t; h.classList.add('blinkt'); setTimeout(() => h.classList.remove('blinkt'), 1600); } }
  function fgKursZeichnen(i, fg) {
    const g = fg && fg.querySelector('.fg-kurs-ebene'); if (!g) return;
    const m = fgMasse(fg), f = fgK(i);
    g.innerHTML = fgLinie(i) ? kursSvgFuer(f.kurs, (r, c) => querMitte(m, r, c), B.cell.w * m.PW) : '';
    if (f.halten && f.halten.ring) g.appendChild(f.halten.ring);
  }
  function fgWegpunkt(i, fg, j) {
    const f = fgK(i); if (!f.kurs || !f.kurs.pfad[j]) return;
    f.kurs.wegpunkte = (f.kurs.wegpunkte || []).filter(k => k !== j).concat(j).sort((a, b) => a - b);
    fgSenden(i); fgKursZeichnen(i, fg);
  }
  function fgZurueck(i) {   // wie kursZurueck: bis zum letzten Wegpunkt, ohne Wegpunkt die ganze Linie
    const f = fgK(i), k = fgKursPruefen(i);
    if (!k || !k.pfad.length) return;
    const wp = (k.wegpunkte || []).filter(x => x < k.pfad.length - 1);
    if (wp.length) { const n = Math.max(...wp); k.pfad.length = n + 1; k.wegpunkte = k.wegpunkte.filter(x => x <= n); k.halt = ''; }
    else f.kurs = null;
    fgSenden(i); zeichneHand(i);
  }
  function fgFahren(i) {   // wie kursFahren: bis zum letzten Punkt, an dem die Fahrt enden darf
    const f = fgK(i), k = fgKursPruefen(i), el = $('#phone-' + i);
    let bis = k ? k.pfad.length - 1 : -1; while (bis >= 0 && !k.pfad[bis].ok) bis--;
    if (k && k.pfad.length && bis < 0) { if (el) fgHinweis(el, 'Dort kann die Fahrt nicht enden.'); return; }
    if (bis >= 0 && (bis < k.pfad.length - 1 || k.stand !== JSON.stringify([kursWeg(k), k.wegpunkte || []]))) { k.pfad = k.pfad.slice(0, bis + 1); k.wegpunkte = (k.wegpunkte || []).filter(x => x <= bis); fgSenden(i); }
    f.kurs = null;
    handAktion(i, { typ: 'segeln' });
  }
  function fgZiele(i) {   // gelbe Felder wie in A (Sonderstart; mit Linie nur bei „Reichweite zeigen“)
    const z = S.zug; if (i !== S.aktiv || !z || !['ziehen', 'gesetzt'].includes(z.phase) || z.sprung || !z.ziele) return [];
    return !z.linie || reichAn(S.skipper[i]) ? z.ziele : [];
  }
  function fgTipp(i, el, r, c) {   // Tipp ohne Ziehen: wie in A nur auf gelben Feldern
    const z = S.zug, k = r * C + c;
    if (i !== S.aktiv || !['ziehen', 'gesetzt'].includes(z.phase) || z.sprung || !fgZiele(i).includes(k)) return;
    if (!z.linie) return handAktion(i, { typ: 'setzen', r, c });
    // „Reichweite zeigen“: direktester erlaubter Kurs dorthin, die Linie erscheint und die Yacht fährt (wie am iPad)
    const M = P.fahrtModell(S), w = M.direkt(z.lauf, k, l => P.fahrtEndeOk(S, M, l)); if (!w) return;
    const f = fgK(i); f.kurs = kursAus(w.map(l => [l.r, l.c])); fgSenden(i); fgKursZeichnen(i, el.querySelector('.fg'));
    const weg = JSON.stringify(kursWeg(f.kurs)); setTimeout(() => { if (!f.geste && fgLinie(i) && JSON.stringify(kursWeg(fgKursPruefen(i))) === weg) fgFahren(i); }, 300);
  }
  function fernglas(i, el, alt) {
    const sk = S.skipper[i], z = S.zug, kopf = el.querySelector('.lb-kopf');
    let fg = alt;
    if (!fg) {
      fg = document.createElement('div'); fg.className = 'fg';
      fg.innerHTML = `<div class="quer-plan"><div class="quer-welt"><img class="quer-karte" src="${PLANBILD}" alt=""><div class="quer-marken" style="display:contents"></div></div>
          <div class="quer-hinweis"></div>
          <div class="quer-knoepfe">
            <button type="button" class="rundknopf" data-aktion="fg-plus" aria-label="Vergrössern">+</button>
            <button type="button" class="rundknopf" data-aktion="fg-minus" aria-label="Verkleinern">−</button>
            <button type="button" class="rundknopf" data-aktion="fg-ich" aria-label="Zu meiner Yacht"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg></button>
          </div></div><div class="fg-ziel"></div>`;
    }
    kopf.after(fg);
    if (!fg._gebunden) { fg._gebunden = true; bindeFg(i, el, fg); }
    const m = fgMasse(fg), welt = fg.querySelector('.quer-welt');
    welt.style.width = m.PW + 'px'; welt.style.height = m.PH + 'px';
    const naechstes = naechstesZiel(sk);
    const haefen = sk.route.map((x, j) => {
      const h = G.hafenNach(x.n); if (!h || x.gestrichen) return '';
      const p = querMitte(m, h.r, h.c), cls = x.erreicht ? ' erreicht' : naechstes === x ? ' naechstes' : '';
      return `<span class="quer-hafen${cls}" style="left:${p.x}px;top:${p.y}px">${ROEM[j]}</span>`;
    }).join('');
    const yachten = S.skipper.map((o, j) => { const p = querMitte(m, o.pos.r, o.pos.c); return `<span class="quer-yacht${j === i ? ' eigen' : ''}${j === S.aktiv ? ' dran' : ''}" style="left:${p.x}px;top:${p.y}px;--farbe:${o.farbe};--kurs:${(o.kurs || 0) * 45}deg" title="${esc(o.name)}"></span>`; }).join('');
    // Kurslinie: am Zug die eigene (gezogen wie in A, gleicher Code), sonst die geplante des anderen (z.plan) wie in der Querkarte
    let linie = '';
    const plan = z && z.plan, pz = z && ['ziehen', 'gesetzt'].includes(z.phase);
    const fw = B.cell.w * m.PW, fh = B.cell.h * m.PH;
    if (fgLinie(i)) {
      fgKursPruefen(i);
      linie = `<svg class="fg-kurs" viewBox="0 0 ${m.PW} ${m.PH}" width="${m.PW}" height="${m.PH}" aria-hidden="true" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible"><g class="fg-kurs-ebene">${kursSvgFuer(fgK(i).kurs, (r, c) => querMitte(m, r, c), fw)}</g></svg>`;
    } else if (plan && plan.weg && plan.weg.length && pz) {
      const ak = S.skipper[S.aktiv], pts = [querMitte(m, ak.pos.r, ak.pos.c)].concat(plan.weg.map(([r, c]) => querMitte(m, r, c))).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const wp = (plan.wp || []).map(k => plan.weg[k]).filter(Boolean).map(([r, c]) => { const p = querMitte(m, r, c); return `<circle class="quer-wegpunkt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(fw * 0.22).toFixed(1)}" fill="#FFD42A" stroke="#0E2A47" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`; }).join('');
      linie = `<svg class="quer-kurs" viewBox="0 0 ${m.PW} ${m.PH}" width="${m.PW}" height="${m.PH}" aria-hidden="true" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible">
        <polyline points="${pts}" fill="none" stroke="#0E2A47" stroke-opacity=".5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        <polyline points="${pts}" fill="none" stroke="${ak.farbe}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${wp}</svg>`;
    }
    // tippbare Felder (wie die gelben Punkte in A)
    const feld = (r, c, cls) => `<span class="fg-feld${cls}" style="left:${((B.cell.x0 + c * B.cell.w) * m.PW).toFixed(1)}px;top:${((B.cell.y0 + r * B.cell.h) * m.PH).toFixed(1)}px;width:${fw.toFixed(1)}px;height:${fh.toFixed(1)}px"></span>`;
    const felder = fgZiele(i).map(k => feld((k / C) | 0, k % C, '')).join('');
    // Hafenwahl (Sturm, Karte 022) für diesen Skipper
    const wahl = hafenWahlListe().filter(w => w.wer === i || (w.wer == null && i === S.aktiv)).map(w => { const h = G.hafenNach(w.hafen), p = querMitte(m, h.r, h.c);
      return `<button type="button" class="hafen-wahl" style="left:${p.x}px;top:${p.y}px" data-name="${esc(w.hafen)}" data-aktion="hafen-waehlen" data-hafen="${esc(w.hafen)}"${w.wer != null ? ` data-wer="${w.wer}"` : ''}>${esc(w.hafen)}</button>`; }).join('');
    fg.querySelector('.quer-marken').innerHTML = linie + felder + haefen + yachten + wahl;
    const d = G.distanzen(posE(sk), !!S.streng), ziel = naechstesZiel(sk), zn = ziel ? ziel.n : ZIEL, weit = G.hafenDistanz(d, zn), j = ziel ? sk.route.indexOf(ziel) : -1;
    fg.querySelector('.fg-ziel').innerHTML = `${j >= 0 ? `<span class="nr">${ROEM[j]}</span>` : ''}${esc(zn)}${weit > 0 ? ' · ' + felderText(weit) : ''}`;
    const pkt = (z.phase === 'ziehen' || z.phase === 'gesetzt') && z.ziele && i === S.aktiv ? P.restPunkte(S) : null;
    const h = fg.querySelector('.quer-hinweis'); if (!h.classList.contains('blinkt')) h.innerHTML = i === S.aktiv && z.phase !== 'sieg' ? `Du bist dran${pkt != null ? ` · <b>${pkt === 1 ? '1 Punkt' : pkt + ' Punkte'}</b>` : ''}` : `${esc(aktiv().name)} ist dran`;
    const groesse = `${Math.round(m.W)}x${Math.round(m.H)}`;
    if (!fg._kam || fg._zug !== S.zugNr + ':' + S.aktiv || fg._groesse !== groesse) { fg._zug = S.zugNr + ':' + S.aktiv; fg._groesse = groesse; fgZeige(fg, i, sk.pos.r, sk.pos.c); } else fgKamera(fg, i, fg._kam);
    if (!fg._ro && window.ResizeObserver) { fg._ro = new ResizeObserver(() => { const mm = fgMasse(fg), g = `${Math.round(mm.W)}x${Math.round(mm.H)}`; if (fg._groesse !== g && S && S.skipper[i]) { fg._groesse = g; welt.style.width = mm.PW + 'px'; welt.style.height = mm.PH + 'px'; fgZeige(fg, i, S.skipper[i].pos.r, S.skipper[i].pos.c); } }); fg._ro.observe(fg.querySelector('.quer-plan')); }
    if (!fg._puls) fg._puls = setInterval(() => { if (fg.isConnected && el.dataset.ansicht === 'c' && fg._kam) { if (el.dataset.lb === 'voll') { const hs = handSitzung[i]; if (hs && hs.blick) hs.blick({ l: 0, t: 0, w: 0, h: 0, zu: true }); } else blickSenden(i, fg, true); } }, 5000);
  }
  function fgMasse(fg) {
    const plan = fg.querySelector('.quer-plan'), W = Math.max(1, plan.clientWidth), H = Math.max(1, plan.clientHeight);
    const PH = Math.max(H, 600), PW = PH * B.bild.w / B.bild.h;
    return { plan, W, H, PW, PH };
  }
  function fgKamera(fg, i, k) {
    const m = fgMasse(fg), welt = fg.querySelector('.quer-welt');
    k.s = Math.max(Math.min(1, m.W / m.PW, m.H / m.PH), Math.min(40, k.s));
    k.tx = m.PW * k.s <= m.W ? (m.W - m.PW * k.s) / 2 : Math.min(0, Math.max(m.W - m.PW * k.s, k.tx));
    k.ty = m.PH * k.s <= m.H ? (m.H - m.PH * k.s) / 2 : Math.min(0, Math.max(m.H - m.PH * k.s, k.ty));
    fg._kam = k;
    welt.style.transform = `translate(${k.tx}px, ${k.ty}px) scale(${k.s})`;
    welt.style.setProperty('--s', k.s.toFixed(3));
    blickSenden(i, fg);
  }
  function fgZeige(fg, i, r, c, s) {
    const m = fgMasse(fg), p = querMitte(m, r, c), sk = s || (FG_FELD / (B.cell.w * m.PW));
    fgKamera(fg, i, { s: sk, tx: m.W / 2 - p.x * sk, ty: m.H / 2 - p.y * sk });
  }
  const blickUhr = {};
  function blickSenden(i, fg, sofort) {
    const hs = handSitzung[i]; if (!hs || !hs.blick || !fg._kam) return;
    const los = () => { blickUhr[i] = null; const k = fg._kam, m = fgMasse(fg), ph = fg.closest('.phone');
      if (ph && ph.dataset.lb === 'voll') return;   // Logbuch offen: der Rahmen bleibt aus
      hs.blick({ l: (-k.tx / k.s) / m.PW, t: (-k.ty / k.s) / m.PH, w: (m.W / k.s) / m.PW, h: (m.H / k.s) / m.PH }); };
    if (sofort) return los();
    if (!blickUhr[i]) blickUhr[i] = setTimeout(los, 250);
  }
  function blickStopp(i) { clearTimeout(blickUhr[i]); blickUhr[i] = null; }
  function bindeFg(i, el, fg) {
    const plan = fg.querySelector('.quer-plan'), zeiger = new Map(), f = fgK(i);
    let geste = null, tipp = null, rand = null;
    const skala = () => { const r = plan.getBoundingClientRect(); return { r, sc: r.width / (plan.offsetWidth || r.width || 1) }; };
    const lage = () => { const { r, sc } = skala(), p = [...zeiger.values()];
      const x = (p.reduce((a, q) => a + q.x, 0) / p.length - r.left) / sc, y = (p.reduce((a, q) => a + q.y, 0) / p.length - r.top) / sc;
      const abst = p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; return { x, y, abst }; };
    const neu = () => { geste = zeiger.size ? { start: lage(), k: { ...fg._kam } } : null; };
    // Bildschirmpunkt → Feld in Bruchteilen, dazu die Feldgrösse am Bildschirm (für die Trefferzone wie am iPad)
    const zelle = (cx, cy) => { const { r, sc } = skala(), k = fg._kam, m = fgMasse(fg);
      const wx = ((cx - r.left) / sc - k.tx) / k.s, wy = ((cy - r.top) / sc - k.ty) / k.s;
      return { fr: (wy / m.PH - B.cell.y0) / B.cell.h, fc: (wx / m.PW - B.cell.x0) / B.cell.w, pw: B.cell.w * m.PW * k.s * sc, ph: B.cell.h * m.PH * k.s * sc }; };
    const haltenStopp = () => { if (f.halten) { f.halten.stopp(); f.halten = null; } };
    // FR-04/FR-10: Finger auf der Yacht: neue Linie. Auf einem Linienpunkt: lang tippen setzt einen Wegpunkt, am Ende verlängert Ziehen.
    const TOL = 14;
    const kursStart = e => {
      if (!fg._kam || !fgLinie(i) || S.zug.sprung) return false;
      const z = S.zug, k = fgKursPruefen(i), p = zelle(e.clientX, e.clientY);
      const R0 = Math.max(30, p.pw * 0.9), weit = (r, c) => Math.hypot((p.fc - (c + 0.5)) * p.pw, (p.fr - (r + 0.5)) * p.ph);
      let j = -1, dj = 1e9;
      if (k) k.pfad.forEach((q, n) => { const d = weit(q.r, q.c); if (d < R0 && d <= dj) { dj = d; j = n; } });   // bei Gleichstand der spätere Punkt
      const dy = weit(z.lauf.r, z.lauf.c), aufYacht = dy < R0 && dy < dj;
      if (!aufYacht && j < 0) return false;
      const amEnde = j >= 0 && j === k.pfad.length - 1, vor = f.kurs;
      if (aufYacht) { f.kurs = { basis: JSON.stringify(z.lauf) + S.zugNr, pfad: [], halt: '', wegpunkte: [], stand: planStand(z), vorher: planStand(z) }; fgKursZeichnen(i, fg); }
      f.geste = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, bewegt: false, zeichnen: aufYacht || amEnde, aufYacht, vor, t0: performance.now() };
      const eb = fg.querySelector('.fg-kurs-ebene'); if (j >= 0 && eb) { const m = fgMasse(fg), q = k.pfad[j]; f.halten = haltenRing(eb, querMitte(m, q.r, q.c), B.cell.w * m.PW, () => { f.halten = null; fgWegpunkt(i, fg, j); }); }
      return true;
    };
    const kursNachFinger = () => { const g = f.geste; if (!g || !g.bewegt || !g.zeichnen || !f.kurs) return; const p = zelle(g.cx, g.cy); kursNachZelle(f.kurs, p.fr, p.fc); fgKursZeichnen(i, fg); };
    // Am Rand des Fernglases läuft die Karte mit, solange der Finger dort liegt (das Fernglas zeigt nur wenige Felder).
    // FERNGLAS N1: nur, solange die Linie noch wachsen kann, und mit fester Geschwindigkeit pro Sekunde (nicht pro Frame).
    const kannWachsen = () => { const k = f.kurs, z = S.zug; if (!k || k.halt) return false; const e = k.pfad[k.pfad.length - 1]; return !e || e.l.d - e.l.L < z.punkte; };
    let randZeit = 0;
    const randLauf = t => {
      rand = null; const g = f.geste; if (!g || !g.bewegt || !g.zeichnen || !kannWachsen()) { randZeit = 0; return; }
      const dt = randZeit && t ? Math.min(0.05, (t - randZeit) / 1000) : 1 / 60; randZeit = t || 0;
      const { r } = skala(), RAND = 36, v = 420 * dt;   // 420 px/s
      const dx = g.cx < r.left + RAND ? v : g.cx > r.right - RAND ? -v : 0, dy = g.cy < r.top + RAND ? v : g.cy > r.bottom - RAND ? -v : 0;
      if (!dx && !dy) return;
      const k = fg._kam; fgKamera(fg, i, { s: k.s, tx: k.tx + dx, ty: k.ty + dy }); kursNachFinger();
      if (kannWachsen()) rand = requestAnimationFrame(randLauf); else randZeit = 0;
    };
    const kursAbbruch = () => {   // zweiter Finger: Linie bleibt, wie sie bis hier war
      const g = f.geste; if (!g) return; f.geste = null; haltenStopp(); cancelAnimationFrame(rand); rand = null; randZeit = 0;
      if (g.bewegt) fgSenden(i); else if (g.aufYacht) f.kurs = g.vor;
      fgKursZeichnen(i, fg);
    };
    plan.addEventListener('pointerdown', e => {
      if (e.target.closest('.quer-knoepfe, .hafen-wahl')) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { plan.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      if (zeiger.size === 1 && kursStart(e)) { tipp = null; geste = null; return; }
      if (f.geste) kursAbbruch();
      tipp = zeiger.size === 1 ? { x: e.clientX, y: e.clientY } : null; neu();
    });
    plan.addEventListener('pointermove', e => {
      if (!zeiger.has(e.pointerId)) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = f.geste;
      if (g && e.pointerId === g.id) {
        g.cx = e.clientX; g.cy = e.clientY;
        if (!g.bewegt && Math.hypot(e.clientX - g.x, e.clientY - g.y) > TOL) { g.bewegt = true; haltenStopp(); fgKursZeichnen(i, fg); }
        kursNachFinger(); if (!rand) rand = requestAnimationFrame(randLauf);
        return;
      }
      if (!geste) return;
      if (tipp && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) > 8) tipp = null;
      const jetzt = lage(), k0 = geste.k, s = geste.start.abst && jetzt.abst ? k0.s * jetzt.abst / geste.start.abst : k0.s;
      const wx = (geste.start.x - k0.tx) / k0.s, wy = (geste.start.y - k0.ty) / k0.s;
      fgKamera(fg, i, { s, tx: jetzt.x - wx * s, ty: jetzt.y - wy * s });
    });
    const los = e => {
      if (!zeiger.has(e.pointerId)) return;
      const g = f.geste;
      if (g && e.pointerId === g.id) {   // wie kursLos am iPad
        zeiger.delete(e.pointerId); f.geste = null; cancelAnimationFrame(rand); rand = null; randZeit = 0;
        if (e.type === 'pointerup' && !g.bewegt) haltenStopp();   // zu früh losgelassen: kein Wegpunkt
        if (!g.bewegt && g.aufYacht) f.kurs = g.vor;   // nur getippt: der Kurs bleibt
        if (g.bewegt && f.kurs && !f.kurs.pfad.length) { if (f.kurs.halt) fgHinweis(el, f.kurs.halt); f.kurs = null; }   // kein Schritt möglich: Grund als Hinweis
        if (g.bewegt) fgSenden(i);
        if (!f.halten) fgKursZeichnen(i, fg);
        neu(); return;
      }
      const war = zeiger.size === 1 && tipp && e.type === 'pointerup' ? lage() : null;
      zeiger.delete(e.pointerId); neu();
      if (war) { tipp = null; const k = fg._kam, m = fgMasse(fg), wx = (war.x - k.tx) / k.s, wy = (war.y - k.ty) / k.s;
        const c = Math.floor((wx / m.PW - B.cell.x0) / B.cell.w), r = Math.floor((wy / m.PH - B.cell.y0) / B.cell.h);
        if (r >= 0 && r < G.R && c >= 0 && c < C) fgTipp(i, el, r, c); }
    };
    plan.addEventListener('pointerup', los); plan.addEventListener('pointercancel', e => {
      // iOS schickt bei langem Druck ein pointercancel: das Halten läuft weiter (wie am iPad), Ziehen endet
      // FERNGLAS N2: Kommt das Cancel früh (unter 300 ms), war es kein langes Drücken: kein Wegpunkt
      const g = f.geste; if (g && e.pointerId === g.id && !g.bewegt) { zeiger.delete(e.pointerId); f.geste = null; if (performance.now() - g.t0 < 300) haltenStopp(); if (g.aufYacht && !f.halten) f.kurs = g.vor; if (!f.halten) fgKursZeichnen(i, fg); neu(); return; }
      los(e);
    });
    plan.addEventListener('contextmenu', e => { if (fgLinie(i)) e.preventDefault(); });
    fg.addEventListener('click', e => {
      const b = e.target.closest('[data-aktion^="fg-"]'); if (!b) return; e.stopPropagation();
      const k = fg._kam, m = fgMasse(fg), sk = S.skipper[i];
      if (b.dataset.aktion === 'fg-ich') return fgZeige(fg, i, sk.pos.r, sk.pos.c);   // (zeigt das Fernglas wieder, sendet den Ausschnitt)
      const fk = b.dataset.aktion === 'fg-plus' ? 1.4 : 1 / 1.4, cx = m.W / 2, cy = m.H / 2;
      fgKamera(fg, i, { s: k.s * fk, tx: cx - (cx - k.tx) * fk, ty: cy - (cy - k.ty) * fk });
    });
  }

  /* FR-10: In C öffnet ein Wisch nach oben über dem Logbuch-Streifen (Kopf, Ziel-Karte, Segelsack, Steuerstand) das Logbuch,
     ein Wisch nach unten über dem Kopf schliesst es wieder (zurück zum Fernglas). Auf dem Fernglas selbst verschiebt der Finger die Karte. */
  function bindeLbWisch(i, el) {
    if (el._lbWisch) return; el._lbWisch = true;
    let w = null;
    el.addEventListener('pointerdown', e => {
      if (el.dataset.ansicht !== 'c' || !S || !S.skipper[i] || e.target.closest('.fg, .lb-blatt, .lb-griff, .spi-token, .chip, input, select')) { w = null; return; }
      w = { id: e.pointerId, x: e.clientX, y: e.clientY, kopf: !!e.target.closest('.lb-kopf'), lb: el.dataset.lb };
    });
    const ende = e => {
      if (!w || e.pointerId !== w.id) return;
      const dx = e.clientX - w.x, dy = e.clientY - w.y, war = w; w = null;
      if (e.type !== 'pointerup' || Math.abs(dy) < 40 || Math.abs(dx) > Math.abs(dy)) return;
      if (dy < 0 && war.lb === 'kurz') logbuchAuf[i] = S.zugNr;
      else if (dy > 0 && war.lb === 'voll' && war.kopf) logbuchAuf[i] = null;
      else return;
      el._wischZeit = performance.now(); zeichneHand(i);
    };
    el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
  }

  function renderPhone(i, neu) {
    if (planFremd(neu)) return;   // FR-12: Stand für einen anderen Plan: Plan merken und neu laden
    const el = $('#phone-' + i); if (!el) return;
    bindeLbWisch(i, el);
    if (MODUS === 'hand' && finger.size) { wartet = i; fingerPruefen(); return; }
    if (!neu) { el.innerHTML = '<div class="lb-kopf"><span class="wer">Warte auf den Spielplan …</span></div>'; return; }
    S = neu;
    if (BECHER_OBEN && i === handNr) becherOben.pruefen();   // FR-14
    if (!S.skipper[i]) { el.innerHTML = '<div class="lb-kopf"><span class="wer">Dieser Skipper spielt in der Partie nicht mit.</span></div>'; return; }
    el.dataset.ansicht = S.ansicht === 'c' ? 'c' : 'a';   // FR-10 (quer bleibt FR-02, das Attribut setzen wir trotzdem)
    if (QUER && QUER.matches) return renderQuer(i, el);
    if (el.querySelector('.quer')) el.innerHTML = '';
    const C = S.ansicht === 'c';
    const fgAlt = el.querySelector(':scope > .fg'); if (fgAlt) fgAlt.remove();   // Fernglas behält Kamera und Bindung
    const sk = S.skipper[i];
    const d = G.distanzen(posE(sk), !!S.streng);
    const alleDa = sk.route.every(x => x.erreicht);
    const dk = G.hafenDistanz(d, ZIEL);
    const blattY = scrollMerken(el, '.lb-blatt'), st = el.querySelector(':scope > .steuerstand');
    const stY = st ? st.scrollTop : 0, stTitel = st && st.querySelector('h2') ? st.querySelector('h2').textContent : null;
    // FR-08: am Zug ein kurzes Logbuch (Ziel-Karte, Segelsack-Zeile, kurze Route); sonst oder nach „Logbuch ⌃“ das ganze
    const dran = i === S.aktiv && S.zug.phase !== 'sieg';
    const lb = C ? (logbuchAuf[i] === S.zugNr ? 'voll' : 'kurz') : dran && logbuchAuf[i] !== S.zugNr ? 'kurz' : 'voll';   // C: Fernglas, Logbuch nur auf Wunsch
    el.dataset.lb = lb;
    el.classList.add('lb2');   // aufgeräumtes Logbuch (Optik IMPECCABLE)
    el.innerHTML = `
      <div class="lb-kopf">
        <span class="wer"><b>${esc(sk.name)}</b> · Yacht ${esc(sk.farbname)} · Runde ${S.runde}</span>
        ${windHtml()}${C ? (lb === 'voll' ? `<button type="button" class="lb-auf" data-aktion="logbuch-zu" data-wer="${i}">Fernglas</button>` : `<button type="button" class="lb-auf" data-aktion="logbuch-auf" data-wer="${i}">Logbuch ⌃</button>`) : ''}
      </div>
      ${zielKarteHtml(i, d)}${sackZeileHtml(i)}
      <div class="lb-blatt">
        <svg class="lb-segel" viewBox="0 0 210 250" aria-hidden="true"><path d="M200 0 V240 H0 Z" fill="#fff"/></svg>
        <svg class="lb-rose" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#fff" stroke-width="1.2"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="14"/><path d="M50 2 L56 44 L98 50 L56 56 L50 98 L44 56 L2 50 L44 44 Z"/></svg>
        <div>
          ${mitOrdnen(routeHtml(i, d), i)}
          ${alleDa ? `<div class="lb-hinweis">Alle Häfen erreicht: zurück nach ${esc(ZIEL)} (${felderText(dk)}).</div>` : ordnenKnopf(i)}
        </div>
      </div>
      <div class="lb-faecher">${spiFach(i)}${kartenFach(sk, 'data-zeige')}</div>${ansichtWahl(S.ansicht) ? `<div class="lb-ansicht">${ansichtWahl(S.ansicht)}</div>` : ''}
      ${steuerstand(i, rolltJetzt(i), false)}
      ${kartenblatt(i)}`;
    scrollSetzen(el, '.lb-blatt', blattY);
    if (C) fernglas(i, el, fgAlt); else if (fgAlt) blickStopp(i);
    if (C && lb === 'voll' && handSitzung[i] && handSitzung[i].blick) handSitzung[i].blick({ l: 0, t: 0, w: 0, h: 0, zu: true });   // Logbuch offen: kein Ausschnitt (Rahmen aus)
    const st2 = el.querySelector(':scope > .steuerstand');
    if (st2 && stY && st2.querySelector('h2') && st2.querySelector('h2').textContent === stTitel) st2.scrollTop = stY;
    bindeRoute(i, el); bindeSpi(i, el);
  }

  function augenHtml(n) {
    const P6 = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]], 6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]] }[n] || [];
    return P6.map(([x, y]) => `<i style="left:${x}%;top:${y}%"></i>`).join('');
  }

  function kartenKnoepfe(w) {
    const k = (wahl, text, hell) => `<button type="button" class="knopf ${hell ? 'knopf-hell' : 'knopf-gelb'}" data-aktion="karte"${wahl ? ` data-wahl="${wahl}"` : ''}>${text}</button>`;
    switch (w.typ) {
      case 'spendieren': return k('aussetzen', 'Aussetzen', true) + k('', 'Runde spendiert');
      case 'sprungNaechster': { const n = G.naechsteHaefen(posE(S.skipper[S.aktiv]), !!S.streng); if (n && n.haefen.length > 1) return n.haefen.map(h => k(esc(h), esc(h))).join(''); return k('', 'Ausführen'); }
      case 'aussetzen': return k('', 'Aussetzen');
      case 'streichen': case 'sprungZiel': case 'sprungLetzter': return k('', 'Ausführen');
    }
    return k('', 'Weiter');
  }

  function angebotHtml(i) {
    const sk = S.skipper[i];
    if (!sk.angebot) return '';
    const offen = sk.route.map((x, j) => ({ x, j })).filter(o => !o.x.erreicht);
    return `<div class="angebot"><p class="zeile">Hilfe unter Seglern: neue Hafenkarten. Tauschen?</p>${sk.angebot.map(n => `<label class="angebot-zeile"><b>${esc(n)}</b> statt
      <select data-tausch="${esc(n)}" data-wer="${i}"><option value="">– behalten –</option>${offen.map(o => `<option value="${o.j}">${esc(o.x.n)}</option>`).join('')}</select></label>`).join('')}
      <div class="knoepfe"><button type="button" class="knopf knopf-hell" data-aktion="angebot-ende" data-wer="${i}">Nichts tauschen</button></div></div>`;
  }

  /* Sturm: offene Entscheide (gleich nahe Häfen, Kutterstag) für Skipper i, oder für alle (i = null). */
  function sturmWahlHtml(i) {
    if (!S.sturm || !S.sturm.wahl || !S.sturm.wahl.length) return '';
    return S.sturm.wahl.filter(w => i == null || w.i === i).map(w => {
      const sk = S.skipper[w.i];
      const knoepfe = w.haefen.map(h => `<button type="button" class="knopf knopf-hell" data-aktion="sturm-hafen" data-wer="${w.i}" data-hafen="${esc(h)}">${esc(h)}</button>`).join('');
      const text = w.art === 'kutterstag'
        ? `<b>${esc(sk.name)}</b>: Kutterstag. Auf dem Plan einen gelben Punkt antippen (3 Felder) oder doch in den Hafen (${felderText(w.felder)}):`
        : `<b>${esc(sk.name)}</b>: Gleich nah (${felderText(w.felder)}). Welcher Hafen?`;
      return `<div class="angebot"><p class="zeile">${text}</p><div class="knoepfe">${knoepfe}</div></div>`;
    }).join('');
  }
  function nyhavnHtml(i) {
    const sk = S.skipper[i];
    if (!ORTE.nyhavn || !sk.gehalten.includes('042') || sk.route.some(x => x.n === ORTE.nyhavn)) return '';   // FR-12: Ort aus dem Planpaket
    const offen = sk.route.map((x, j) => ({ x, j })).filter(o => !o.x.erreicht);
    if (!offen.length) return '';
    return `<div class="angebot"><label class="angebot-zeile">Nyhavn: <b>${esc(ORTE.nyhavn)}</b> statt
      <select data-nyhavn="${i}"><option value="">– noch nicht –</option>${offen.map(o => `<option value="${o.j}">${esc(o.x.n)}</option>`).join('')}</select></label></div>`;
  }

  function steuerstand(i, rollt, hot) {
    const sk = S.skipper[i], z = S.zug, dran = i === S.aktiv, a = aktiv();
    if (!dran) {
      const ziel = naechstesZiel(sk), zd = ziel ? G.hafenDistanz(G.distanzen(posE(sk), !!S.streng), ziel.n) : -1;
      const eigen = ziel ? `<p class="eigenes-ziel">Dein nächstes Ziel: <b>${esc(ziel.n)}</b>${zd > 0 ? ` · ${felderText(zd)}` : ''}</p>` : `<p class="eigenes-ziel">Alle Etappen gesegelt: <b>zurück nach ${esc(ZIEL)}</b>.</p>`;
      const zeilen = S.verlauf.slice(-4).map(v => `<li><span class="farbe" style="background:${(S.skipper[v.s] || a).farbe}"></span>${v.t}</li>`).join('');
      return `<section class="steuerstand" aria-live="polite"><h2>${esc(a.name)} ${z.phase === 'sieg' ? 'gewinnt' : 'ist am Zug'}</h2><ul class="verlauf">${zeilen}</ul>${sturmWahlHtml(i)}${angebotHtml(i)}${nyhavnHtml(i)}${eigen}</section>`;
    }
    const bergen = sk.spiMast ? `<button type="button" class="knopf knopf-hell" data-aktion="bergen" data-wer="${i}">Spi bergen</button>` : '';
    switch (z.phase) {
      case 'aussetzen':
        return `<section class="steuerstand"><h2>Du setzt aus</h2><p class="zeile">Diese Runde bleibt deine Yacht liegen.</p><div class="knoepfe"><button type="button" class="knopf knopf-gelb" data-aktion="fertig">Weiter</button></div></section>`;
      case 'start': {
        const spiZeile = sk.spiMast ? 'Spi ist gesetzt. Er geht nur mit Wind von hinten oder 45° von hinten.'
          : sk.spi.includes('sack') ? (hot ? 'Spi setzen? Plättchen aus dem Segelsack an den Mast ziehen, dann würfeln.' : S.ansicht === 'c' ? 'Spi setzen? Im Logbuch den Segelsack antippen, dann würfeln.' : 'Spi setzen? Oben im Segelsack antippen, dann würfeln.') : 'Kein Spi mehr im Segelsack.';
        const belt = P.kannBelt(S) ? `<p class="zeile">${esc(ORTE.beltTitel)}: vor dem Würfeln 3 Felder nach Nord oder Süd?</p><div class="knoepfe"><button type="button" class="knopf knopf-hell" data-aktion="belt" data-wert="nord">3 nach Nord</button><button type="button" class="knopf knopf-hell" data-aktion="belt" data-wert="sued">3 nach Süd</button></div>` : '';
        const ziel = naechstesZiel(sk);
        const kiel = !ziel ? `<p class="zeile">Alle Etappen gesegelt: zurück nach ${esc(ZIEL)}.</p>` : '';
        if (!hot && BECHER_OBEN) return `<section class="steuerstand"><h2>Du bist am Zug</h2><p class="zeile">${spiZeile}</p>${kiel}${angebotHtml(i)}${nyhavnHtml(i)}${belt}
          <div class="knoepfe">${bergen}<button type="button" class="knopf knopf-gelb" data-aktion="becher-zeigen">Zum Becher</button></div></section>`;   // FR-14
        if (!hot && becherMoeglich()) return becherHtml(spiZeile, kiel + angebotHtml(i) + nyhavnHtml(i) + belt, bergen);
        return `<section class="steuerstand"><h2>Du bist am Zug</h2><p class="zeile">${spiZeile}</p>${kiel}${angebotHtml(i)}${nyhavnHtml(i)}${belt}
          <div class="knoepfe">${bergen}
          <button type="button" class="knopf knopf-gelb" data-aktion="wuerfeln">Würfeln</button></div></section>`;
      }
      case 'kartenstapel':   // FR-05: Karte liegt noch auf dem Stapel (iPad)
        return `<section class="steuerstand"><div class="gross"><div class="wuerfel${rollt ? ' rollt' : ''}">${augenHtml(6)}</div><div class="felder">6<small>Ereigniskarte</small></div></div>
          <p class="zeile">${hot ? 'Zieh die oberste Karte vom Stapel auf dem Plan.' : 'Zieh die oberste Karte auf dem iPad vom Stapel.'}</p></section>`;
      case 'windstapel':
        return `<section class="steuerstand"><h2>Der Wind dreht</h2><p class="zeile">Eine 5: ${hot ? 'Zieh die Windkarte vom Stapel neben der Windrose.' : 'Zieh die Windkarte auf dem iPad vom Stapel.'}</p></section>`;
      case 'karte': {
        const w = z.wirkung, k = P.ereigniskarte(z.karte);
        const gross = `<div class="gross"><div class="wuerfel${rollt ? ' rollt' : ''}">${augenHtml(6)}</div><div class="felder">6<small>Ereigniskarte aufgedeckt</small></div></div>`;
        if (!hot && S.ansicht !== 'c') return `<section class="steuerstand">${gross}</section>`;   // FR-10: in C entscheidet das Handy (iPad-Dock ohne Knöpfe)
        // FR-08: Der Kartentext steht nur auf der Karte; hier nur die Folge und der Knopf
        return `<section class="steuerstand">${gross}<p class="wirkung">${esc(P.wirkungText(S, w))}</p><div class="knoepfe">${kartenKnoepfe(w)}</div></section>`;
      }
      case 'wartewahl': case 'warten': {
        const d = G.wartefeld(z.start.r, z.start.c), name = d ? esc(d.name) : 'die Durchfahrt';
        const text = z.phase === 'wartewahl'
          ? `Du liegst vor ${name}. Wegsegeln: normaler Zug mit ${z.augen}${z.augen === 5 ? ', danach dreht der Wind' : z.augen === 6 ? ', mit Ereigniskarte' : ''}. Nochmal würfeln: Du versuchst die Durchfahrt, dieser Wurf zählt als 1. von 3 und bleibt ohne Folgen.`
          : `Keine 1 (Wurf ${z.warten} von 3). Für ${name} braucht es eine 1.`;
        return `<section class="steuerstand"><div class="gross"><div class="wuerfel${rollt ? ' rollt' : ''}">${augenHtml(z.augen)}</div><div class="felder">Wartefeld<small>${z.phase === 'wartewahl' ? 'Wegsegeln oder Durchfahrt?' : 'nur mit einer 1'}</small></div></div>
          <p class="zeile">${text}</p><div class="knoepfe">${bergen}${warteKnoepfe(z)}</div></section>`;
      }
      case 'nichts':
        return `<section class="steuerstand"><h2>${z.karte ? esc(P.ereigniskarte(z.karte).titel) : 'Zug beenden'}</h2><p class="zeile">${esc(z.notiz || '')}</p>
          <div class="knoepfe">${bergen}<button type="button" class="knopf knopf-gelb" data-aktion="fertig">Zug fertig</button></div></section>`;
      case 'ziehen': case 'gesetzt': {
        const formel = z.nur ? 'Nur 1 Feld' : `${z.augen}${z.sauna ? ' × 2 Sauna' : ''}${z.bonus ? (z.bonus > 0 ? ' + ' + z.bonus : ' − ' + (-z.bonus)) : ''}${z.bonusAlt ? (z.bonusAlt > 0 ? ' + ' : ' − ') + Math.abs(z.bonusAlt) : ''}${z.basis !== z.augen * (z.sauna ? 2 : 1) + (z.bonus || 0) + (z.bonusAlt || 0) ? ' + 1 Shelter' : ''}${z.spi ? ', × 2 Spi' : ''}`;
        const leer = z.ziele && z.ziele.length === 0;
        const hinweis = z.warten && !z.gezogen ? 'Die 1 ist da: Setz die Yacht in die Durchfahrt.'
          : !z.gezogen && !z.plan && P.liegenVerboten(S) ? 'Strom: Liegen bleiben geht nicht, die Versetzung würde auf Land enden. Zieh so, dass sie auf Wasser endet.'
          : z.sprung ? 'Die Yacht ist versetzt. Zug fertig?'
          : !hot && S.ansicht === 'c' && !z.gezogen && !leer && !z.plan ? (z.linie ? 'Zieh im Fernglas von deiner Yacht eine Kurslinie. „Fahren“ segelt sie ab, ohne Kurs bleibst du liegen.' : 'Tippe im Fernglas auf ein gelbes Feld.')
          : z.linie && z.plan ? `Der Kurs steht. „Fahren“ segelt ihn ab und beendet den Zug.${!hot && S.ansicht === 'c' ? ' Vom Linienende aus verlängern, lang tippen setzt einen Wegpunkt.' : ''}`
          : z.gezogen && z.linie && z.ziele && P.restPunkte(S) > 0 ? 'Weiterfahren oder Zug beenden. Ein neuer Kurs kostet Punkte.'
          : z.gezogen ? 'Yacht gesetzt. Passt es? Dann Zug beenden.'
          : leer ? 'Kein Feld erreichbar. Die Yacht bleibt liegen.'
          : z.linie && !reichAn(sk) ? 'Zieh auf dem iPad von deiner Yacht eine Kurslinie. „Fahren“ segelt sie ab, ohne Kurs bleibst du liegen.'
          : hot ? 'Tippe auf dem Plan auf ein Feld. Gelbe Punkte zeigen, wohin du kommst.' : 'Zieh deine Yacht auf dem iPad. Gelbe Punkte zeigen, wohin du kommst.';
        return `<section class="steuerstand"><div class="gross"><div class="wuerfel${rollt ? ' rollt' : ''}">${augenHtml(z.augen)}</div>
          <div class="felder">${z.ziele ? (z.linie && ((z.fahrten && z.fahrten.length) || z.plan) ? P.restPunkte(S) + ' übrig' : felderText(z.punkte)) : z.sprung ? 'Versetzt' : 'Etappe!'}<small>${z.ziele ? (z.linie && ((z.fahrten && z.fahrten.length) || z.plan) ? `von ${z.punkte} Punkten` : formel === String(z.augen) ? 'gewürfelt' : formel) : z.sprung ? 'Ereigniskarte' : 'Restliche Punkte verfallen.'}</small></div></div>
          <p class="zeile">${hinweis}${z.augen === 5 ? ' Nach dem Zug dreht der Wind.' : ''}${z.nochmal ? ' Danach würfelst du noch einmal.' : ''}</p>
          <div class="knoepfe">${bergen}${z.linie && !z.sprung ? (!hot && S.ansicht === 'c' ? `<button type="button" class="knopf knopf-hell" data-aktion="kurs-zurueck" data-wer="${i}"${z.plan && z.plan.weg.length ? '' : ' disabled'}>Zurück</button>` : '') + segelnKnopf(z) : `${hot ? `<button type="button" class="knopf knopf-hell" data-aktion="zurueck" ${z.gezogen && !z.sprung ? '' : 'disabled'}>Zurück</button>` : ''}
          <button type="button" class="knopf knopf-gelb" data-aktion="fertig" ${kannFertig(z) ? '' : 'disabled'}>${fertigText(z)}</button>`}</div></section>`;
      }
      case 'ausweichen':
        return `<section class="steuerstand"><h2>Ausweichen</h2><p class="zeile">3 Felder um 90° zum Kurs (${RICHTUNG[sk.kurs]}), ohne Wind. Endet es auf Land oder Untiefe, setzt du im nächsten Zug aus.</p>
          <div class="knoepfe">${ausweichZiele().map(t => `<button type="button" class="knopf ${t.ok ? 'knopf-gelb' : 'knopf-hell'}" data-aktion="ausweichen" data-wert="${t.seite}">${t.seite === 'backbord' ? 'Backbord' : 'Steuerbord'}${t.ok ? '' : ' (aussetzen)'}</button>`).join('')}</div></section>`;
      case 'windkarte': {
        const k = P.windkarte(z.windkarte);
        const folgen = k.sturm && S.sturm && S.sturm.folgen.length ? `<p class="zeile">${S.sturm.folgen.map(f => esc(f.text)).join('<br>')}</p>` : '';
        const offen = S.sturm && S.sturm.wahl && S.sturm.wahl.length;
        return `<section class="steuerstand"><h2>${k.sturm ? 'Sturmwarnung' : 'Der Wind dreht'}</h2><p class="zeile">Jetzt aus <b>${RICHTUNG[S.wind]}</b>.</p>${folgen}${hot ? sturmWahlHtml(null) : sturmWahlHtml(i)}
          <div class="knoepfe"><button type="button" class="knopf knopf-gelb" data-aktion="fertig" ${offen ? 'disabled' : ''}>Weiter</button></div></section>`;
      }
      case 'sieg':
        return `<section class="steuerstand"><h2>Gewonnen!</h2><p class="zeile">Zurück in ${esc(ZIEL)}, alle Etappen gesegelt.</p>${hot ? '' : '<div class="knoepfe"><button type="button" class="knopf knopf-gelb" data-aktion="neu">Neue Partie</button></div>'}</section>`;
    }
    return '';
  }

  const zeigeKarte = {};   // pro Hand: welche gehaltene Karte gerade gross gezeigt wird (nur lokal)
  function kartenblatt(i) {
    const z = S.zug;
    if (i === S.aktiv && z.phase === 'karte') {
      const k = P.ereigniskarte(z.karte), w = z.wirkung;
      return `<div class="kartenblatt" role="dialog" aria-label="Ereigniskarte ${esc(k.titel)}"><div class="blatt">
        <img class="foto" src="${PLAN.karteBild(k.nr)}" alt="Ereigniskarte ${esc(k.titel)}: ${esc(k.text)}">
        <div class="inhalt"><p class="anweisung">${esc(k.anweisung)}</p><p class="wirkung">${esc(P.wirkungText(S, w))}</p></div>
        <div class="knoepfe">${kartenKnoepfe(w)}</div></div></div>`;
    }
    if (zeigeKarte[i] && S.skipper[i].gehalten.includes(zeigeKarte[i])) {
      const k = P.ereigniskarte(zeigeKarte[i]);
      return `<div class="kartenblatt" role="dialog" aria-label="Gehaltene Karte ${esc(k.titel)}"><div class="blatt">
        <img class="foto" src="${PLAN.karteBild(k.nr)}" alt="Ereigniskarte ${esc(k.titel)}: ${esc(k.text)}">
        <div class="inhalt"><p class="anweisung">${esc(k.anweisung)}</p></div>
        <div class="knoepfe"><button type="button" class="knopf knopf-hell" data-aktion="ablegen" data-wer="${i}" data-nr="${k.nr}">Karte ablegen</button><button type="button" class="knopf knopf-gelb" data-aktion="schliessen" data-wer="${i}">Zurück ins Fach</button></div></div></div>`;
    }
    return '';
  }

  /* Route per Ziehen umsortieren (nur offene Häfen). Während des Ziehens wird nur
     die Anzeige umgestellt; beim Loslassen geht eine Absicht an den Plan. */
  // Nächster Vorfahr (oder das Element selbst), der senkrecht scrollen kann
  function scrollBox(x) {
    for (; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowY; if ((o === 'auto' || o === 'scroll') && x.scrollHeight > x.clientHeight) return x; }
    return null;
  }
  function bindeRoute(i, el, opt) {   // opt (FR-11): { id, route, fertig(von, nach) } für den Planer (lokal, erst „Fertig“ speichert)
    const liste = $('#' + (opt && opt.id || 'route-' + i), el); if (!liste) return;
    liste.querySelectorAll('[data-griff]').forEach(g => g.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (liste.querySelector('li.zieht')) return;   // schon ein Finger am Ziehen (zweiter Finger zählt nicht)
      const id = e.pointerId; try { g.setPointerCapture(id); } catch (_) { /* */ }
      const route = (opt && opt.route || S.skipper[i].route).slice(), anfang = +g.dataset.griff; let von = anfang;
      const li = g.closest('li'); li.classList.add('zieht'); const y0 = e.clientY;
      // Zeilenhöhe auf dem Bildschirm und Massstab der Darstellung direkt messen (Hochkant, quer, Handkante, skaliert)
      const hoehe = li.getBoundingClientRect().height || 44, sc = hoehe / (li.offsetHeight || hoehe);
      // Scrollt die Liste (iPhone: .lb-blatt, quer: .route), zählt der Scrollweg mit; am Rand scrollt sie selbst weiter
      const box = scrollBox(liste), s0 = box ? box.scrollTop : 0;
      let versatz = 0, yJetzt = y0, uhr = 0;
      const lage = () => {
        const dy = yJetzt - y0 + (box ? box.scrollTop - s0 : 0) - versatz * hoehe;
        li.style.transform = `translateY(${dy / sc}px)`;
        const schritt = Math.round(dy / hoehe); let nach = von + schritt;
        if (schritt && liste.querySelector('li.erreicht') && getComputedStyle(liste.querySelector('li.erreicht')).display === 'none')   // aufgeräumt: erreichte Zeilen sind ausgeblendet
          while (nach >= 0 && nach < route.length && route[nach].erreicht) nach += Math.sign(schritt);
        if (schritt !== 0 && nach >= 0 && nach < route.length && !route[nach].erreicht) {
          const [x] = route.splice(von, 1); route.splice(nach, 0, x);
          const nb = liste.children[nach + (schritt > 0 ? 1 : 0)]; liste.insertBefore(li, schritt > 0 ? nb : liste.children[nach]);
          versatz += schritt; von = nach;
          li.style.transform = `translateY(${(dy - schritt * hoehe) / sc}px)`;
        }
      };
      const randScroll = () => {
        uhr = 0; if (!box || !li.isConnected || !li.classList.contains('zieht')) return;
        const r = box.getBoundingClientRect(), rand = Math.min(48, r.height / 4);
        const v = yJetzt < r.top + rand ? -Math.ceil((r.top + rand - yJetzt) / 6) : yJetzt > r.bottom - rand ? Math.ceil((yJetzt - r.bottom + rand) / 6) : 0;
        if (!v) return;
        const alt = box.scrollTop; box.scrollTop = alt + v;
        if (box.scrollTop !== alt) lage();
        uhr = requestAnimationFrame(randScroll);
      };
      const move = ev => {
        if (ev.pointerId !== id || !li.isConnected) return;
        yJetzt = ev.clientY; lage();
        if (!uhr) uhr = requestAnimationFrame(randScroll);
      };
      // Loslassen schickt die neue Reihenfolge; Abbruch (iOS übernimmt die Geste) stellt die Liste zurück
      const up = ev => {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        cancelAnimationFrame(uhr); uhr = 0;
        li.classList.remove('zieht'); li.style.transform = '';
        if (ev.type === 'pointerup' && von !== anfang && li.isConnected) { if (opt && opt.fertig) opt.fertig(anfang, von); else aktionFuer(i, { typ: 'route', skipper: i, von_zeile: anfang, nach_zeile: von }); }
        else zeichneAlles();
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }));
  }

  /* Spi-Plättchen an den Mast ziehen (Tippen geht auch) */
  function bindeSpi(i, el) {
    el.querySelectorAll('button.spi').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY, sc = (b.getBoundingClientRect().width / (b.offsetWidth || 44)) || 1;   // Massstab direkt am Plättchen (iPhone 16 Pro: 874 statt 844 hoch)
      let bewegt = false; b.classList.add('zieht');
      const move = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (Math.hypot(dx, dy) > 6) bewegt = true; b.style.transform = `translate(${dx / sc}px, ${dy / sc}px)`; };
      const up = ev => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (ev.type === 'pointercancel') { b.classList.remove('zieht'); b.style.transform = ''; return; }
        const ringEl = $('#ring-' + i, el), ring = ringEl && ringEl.getBoundingClientRect();
        const treffer = !ring || (ev.clientX > ring.left - 20 && ev.clientX < ring.right + 20 && ev.clientY > ring.top - 20 && ev.clientY < ring.bottom + 20);   // ohne Mast (Logbuch aufgeräumt): Antippen setzt
        if (!bewegt || treffer) aktionFuer(i, { typ: 'spi_setzen', skipper: i }); else { b.classList.remove('zieht'); b.style.transform = ''; }
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }));
  }

  /* Absicht von Skipper i: im Hot-Seat direkt am Plan, sonst über seine Hand. */
  function aktionFuer(i, a) { if (handSitzung[i]) handAktion(i, a); else planAktion(a); }

  /* ---------- Knöpfe: Absicht an die richtige Sitzung ---------- */
  document.addEventListener('click', e => {
    if (einstOffen && !e.target.closest('.hk-einst, .hk-zahnrad')) { einstOffen = false; const p = $('.hk-einst', ipad || document); if (p) p.removeAttribute('data-offen'); const z = $('.hk-zahnrad', ipad || document); if (z) z.setAttribute('aria-expanded', 'false'); }
    const b = e.target.closest('[data-aktion], [data-zeige], [data-fach]'); if (!b || b.disabled) return;
    const phone = b.closest('.phone'), wer = phone ? +phone.id.slice(-1) : null;
    if (phone && phone._wischZeit && performance.now() - phone._wischZeit < 400) return;   // FR-10: Wisch zum Logbuch ist kein Tipp
    const senden = a => wer === null ? planAktion(a) : handAktion(wer, a);
    if (b.dataset.zeige) { zeigeKarte[wer] = b.dataset.zeige; return zeichneHand(wer); }
    if (b.dataset.fach) { fachKarte = fachKarte === b.dataset.fach ? null : b.dataset.fach; return zeichneAlles(); }
    const a = b.dataset.aktion;
    if (a === 'wuerfeln') senden({ typ: 'wuerfeln', vorgabe: vorgabe() });
    else if (a === 'fertig') senden({ typ: 'fertig' });
    else if (a === 'zurueck') senden({ typ: 'zurueck' });
    else if (a === 'karte') senden({ typ: 'karte', wahl: b.dataset.wahl });
    else if (a === 'belt') senden({ typ: 'belt', richtung: b.dataset.wert });
    else if (a === 'ausweichen') senden({ typ: 'ausweichen', seite: b.dataset.wert });
    else if (a === 'warten' && wer !== null && BECHER_OBEN) becherOben.warten();   // FR-14: „Nochmal würfeln“ zeigt den Becher
    else if (a === 'becher-zeigen' && BECHER_OBEN) becherOben.zeigen();
    else if (a === 'warten') senden({ typ: 'warten', nach: b.dataset.nach ? +b.dataset.nach : undefined });   // nur ein Wurf, auch wenn iPad und iPhone gleichzeitig tippen
    else if (a === 'wegsegeln') senden({ typ: 'wegsegeln' });
    else if (a === 'bewegung') sensorErlauben();
    else if (a === 'sturm-hafen') senden({ typ: 'sturm_hafen', skipper: +b.dataset.wer, hafen: b.dataset.hafen });
    else if (a === 'bergen') senden({ typ: 'spi_bergen', skipper: +b.dataset.wer });
    else if (a === 'angebot-ende') senden({ typ: 'angebot_ende', skipper: +b.dataset.wer });
    else if (a === 'sitz') senden({ typ: 'sitz' });
    else if (a === 'wurf-zeigen') { wurfZeigen = b.checked; localStorage.setItem('ostsee-wurf', wurfZeigen ? 'an' : 'aus'); ipad.dataset.wurf = wurfZeigen ? 'zeigen' : 'aus'; zeichneAlles(); }
    else if (a === 'reich') { const sk = aktiv(); localStorage.setItem('ostsee-reich-' + sk.name + '-' + sk.farbe, b.checked ? 'an' : 'aus'); zeichneAlles(); }
    else if (a === 'zoom') { eigeneKamera = false; zoomZuletzt = null; senden({ typ: 'zoom' }); }
    else if (a === 'schliessen') { zeigeKarte[wer] = null; zeichneHand(wer); }
    else if (a === 'ablegen') { zeigeKarte[wer] = null; senden({ typ: 'ablegen', skipper: +b.dataset.wer, nr: b.dataset.nr }); }
    else if (a === 'neu') senden({ typ: 'neu' });
    // Hot-Seat
    else if (a === 'hand') { einstOffen = false; leisteSetzen(handEl.dataset.zustand === 'offen' ? 'versteckt' : 'offen'); }
    else if (a === 'einstellungen') { einstOffen = !einstOffen; zeichneAlles(); }
    else if (a === 'umplanen') { const w = +b.dataset.wer; if (P.darfOrdnen(S, w)) { umplan = { i: w, route: S.skipper[w].route.map(x => ({ ...x })) }; einstOffen = false; zeichneAlles(); } }
    else if (a === 'umplanen-verwerfen') { umplan = null; zeichneAlles(); }
    else if (a === 'umplanen-fertig') { const u = umplan; umplan = null; if (u) planAktion({ typ: 'route_setzen', skipper: u.i, reihe: u.route.map(x => x.n) }); zeichneAlles(); }
    else if (a === 'ordnen') { const w = +b.dataset.wer; ordnen[w] = !ordnen[w]; if (wer === null) zeichneAlles(); else zeichneHand(w); }
    else if (a === 'kurs-fahren') kursFahren();
    else if (a === 'hafen-waehlen') { if (b.dataset.wer != null) senden({ typ: 'sturm_hafen', skipper: +b.dataset.wer, hafen: b.dataset.hafen }); else senden({ typ: 'karte', wahl: b.dataset.hafen }); }
    else if (a === 'warten-wuerfeln') { senden({ typ: 'warten', nach: b.dataset.nach ? +b.dataset.nach : undefined }); senden({ typ: 'wuerfeln', vorgabe: vorgabe() }); }
    else if (a === 'logbuch-oeffnen') leisteSetzen('offen');
    else if (a === 'diagnose') diagnoseZeigen();
    else if (a === 'logbuch-auf') { logbuchAuf[+b.dataset.wer] = S.zugNr; zeichneHand(+b.dataset.wer); }
    else if (a === 'ansicht') {   // FR-10: im Startbildschirm lokal, sonst für die Partie (reine Darstellung)
      if (b.closest('.start')) { startWahl.ansicht = b.dataset.wert; zeichneAlles(); }
      else senden({ typ: 'ansicht', wert: b.dataset.wert });
    }
    else if (a === 'logbuch-zu') { logbuchAuf[+b.dataset.wer] = null; zeichneHand(+b.dataset.wer); }   // FR-10: zurück zum Fernglas
    else if (a === 'spi-setzen') senden({ typ: 'spi_setzen', skipper: +b.dataset.wer });
    else if (a === 'segeln') { if (wer === null) kursFahren(); else if (S.ansicht === 'c' && wer === S.aktiv) fgFahren(wer); else senden({ typ: 'segeln' }); }
    else if (a === 'kurs-zurueck') { if (wer === null) kursZurueck(); else fgZurueck(wer); }
    else if (a === 'leiste') { if (!b._wisch) leisteSetzen('offen'); }
    else if (a === 'los') planAktion({ typ: 'los' });
    else if (a === 'klack') { klackAn = !klackAn; localStorage.setItem('ostsee-klack', klackAn ? 'an' : 'aus'); if (klackAn) ton.aufschlag(1); zeichneAlles(); }
    else if (a === 'plan-ansehen') { siegVersteckt = true; zeichneAlles(); }
    else if (a === 'sieg-zeigen') { siegVersteckt = false; zeichneAlles(); }
    else if (a === 'neues-spiel') {   // FR-08: rot im Menü, mit Rückfrage
      if (S && S.zug && S.zug.phase !== 'sieg' && !window.confirm('Neues Spiel beginnen? Die laufende Partie wird beendet.')) return;
      startOffen = true; startWahl = null; zeichneAlles();
    }
    else if (a === 'start-abbrechen') { startOffen = false; startWahl = null; zeichneAlles(); }
    else if (a === 'planwahl') { if (planErlaubt(b.dataset.wert)) startWahl.plan = b.dataset.wert; zeichneAlles(); }
    else if (a === 'plan-weiter') { startWahl.schritt = 'skipper'; zeichneAlles(); }
    else if (a === 'plan-zurueck') { startWahl.schritt = 'plan'; zeichneAlles(); }
    else if (a === 'variante') { startWahl.variante = b.dataset.wert; zeichneAlles(); }
    else if (a === 'sitzwahl') { startWahl.sitz = b.dataset.wert; zeichneAlles(); }
    else if (a === 'farbe') { startWahl.farben[+b.dataset.wer] = b.dataset.farbe; zeichneAlles(); }
    else if (a === 'startwurf') { startwurf(+b.dataset.wer); zeichneAlles(); }
    else if (a === 'auslaufen') auslaufen();
    else if (a === 'koppeln' && kopplungPlan) kopplungPlan.oeffnen();
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.name != null && startWahl) {
      startWahl.namen[+t.dataset.name] = t.value;
      const hinweis = $('.start-fuss .hinweis b', ipad);
      const w = startWahl, beginnt = w.wuerfe[0] > w.wuerfe[1] ? 0 : 1;
      if (hinweis && +t.dataset.name === beginnt) hinweis.textContent = `${t.value || 'Skipper ' + (beginnt + 1)} beginnt.`;
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.tausch && t.value !== '') aktionFuer(+t.dataset.wer, { typ: 'tausch', skipper: +t.dataset.wer, neu: t.dataset.tausch, zeile: +t.value });
    if (t.dataset && t.dataset.nyhavn != null && t.value !== '') aktionFuer(+t.dataset.nyhavn, { typ: 'nyhavn', skipper: +t.dataset.nyhavn, zeile: +t.value });
    if (t.dataset && t.dataset.stapel && t.value !== '') { planAktion({ typ: 'stapel', art: t.dataset.stapel, id: t.value }); t.value = ''; }
  });
  const partieNeu = $('#partie-neu');
  if (partieNeu) partieNeu.addEventListener('click', () => planAktion({ typ: 'neu', demo: false }));

  /* ---------- Zeichnen, wenn ein neuer Stand kommt ---------- */
  function zeichneHand(i) {
    if (HAND_RTC && kopplungHand) return kopplungHand.zeichnen(true);
    if (handSitzung[i]) renderPhone(i, handSitzung[i].zustand());
  }

  /* ---------- Kopplung per QR (WebRTC) ---------- */
  let kopplungPlan = null, kopplungHand = null;
  if (rtcPlan && OS.kopplung) {
    kopplungPlan = OS.kopplung.plan(document.body, rtcPlan, () => { const Z = planSitzung.zustand(); return Z ? Z.skipper.map(s => s.name) : ['Skipper 1', 'Skipper 2']; });
  }
  if (rtcHand && OS.kopplung) {
    // Welcher Skipper diese Hand ist, steht im Kopplungs-Code (Platz). Das Handy-Element folgt.
    const sektion = document.querySelector('.geraet-phone'), bildschirm = sektion && sektion.querySelector('.phone');
    const zuordnen = () => {
      const k = rtcHand.skipper();
      if (k == null || k === handNr || !bildschirm) return;
      handSitzung[k] = handSitzung[handNr]; delete handSitzung[handNr];
      handNr = k; bildschirm.id = 'phone-' + k; sektion.dataset.skipper = String(k);
    };
    rtcHand.beiStatus(zuordnen);
    kopplungHand = OS.kopplung.hand(bildschirm, rtcHand, () => { zuordnen(); if (handSitzung[handNr]) renderPhone(handNr, handSitzung[handNr].zustand()); });
    rtcHand.bereit.then(() => { zuordnen(); kopplungHand.zeichnen(true); });
  }
  function zeichneAlles() {
    if (OS.nativ && OS.nativ.startseite) OS.nativ.startseite(startOffen);   // FR-13: iPad bleibt in der App wach, solange eine Partie läuft (nicht auf dem Startbildschirm)
    if (planSitzung && $('#ipad')) renderIpad(planSitzung.zustand());
    Object.keys(handSitzung).forEach(i => zeichneHand(+i));
  }
  if (planSitzung && $('#ipad')) planSitzung.beobachte(neu => renderIpad(neu));
  Object.keys(handSitzung).forEach(i => { handSitzung[i].beobachte(() => zeichneHand(+i)); zeichneHand(+i); });

  function skaliere() {
    const t = $('#tisch');
    if (einzel) { t.style.transform = 'none'; return; }   // iPad und iPhone füllen den Bildschirm (CSS, Safe Area)
    t.style.transform = 'none';
    const w = t.scrollWidth, h = t.scrollHeight + 20, oben = 44;
    const s = Math.min(innerWidth / (w + 40), (innerHeight - oben) / h, 1);
    t.style.transform = `translateX(-50%) scale(${s})`;
  }
  addEventListener('resize', () => { skaliere(); zoomZuletzt = null; if (planSitzung && $('#ipad')) renderIpad(planSitzung.zustand()); });

  if (planSitzung && $('#ipad')) renderIpad(planSitzung.zustand());
  skaliere();

  /* ---------- App-Stand: unauffällig anzeigen, laut warnen bei gemischten Dateien ----------
     version.sh schreibt denselben Stand in die ?v= der Tags in index.html und in app.js, kern/regeln.js,
     kern/spiel.js (OS_STAND). Weicht etwas ab, lief ein Teil aus einem alten Speicher. */
  (function stand() {
    const STAND = (window.OS_STAND || {})['app.js'];
    const tags = [...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')]
      .map(e => ((e.getAttribute('src') || e.getAttribute('href')).match(/[?&]v=(\d{14})\b/) || [])[1]).filter(Boolean);
    const teile = Object.assign({ 'kern/regeln.js': null, 'kern/spiel.js': null }, window.OS_STAND || {});
    const abweichend = tags.filter(v => v !== STAND).length + Object.values(teile).filter(v => v !== STAND).length;
    const t = String(STAND || ''), lesbar = t.length === 14 ? `${+t.slice(6, 8)}.${+t.slice(4, 6)}. ${t.slice(8, 10)}:${t.slice(10, 12)}` : '?';
    const el = document.createElement('div');
    el.className = 'app-stand' + (abweichend ? ' warnung' : '');
    el.setAttribute('role', abweichend ? 'alert' : 'note');
    if (abweichend) {   // Gestaltung: .app-stand / .app-stand.warnung in styles.css (IMPECCABLE)
      el.textContent = 'App unvollständig aktualisiert – bitte mit Netz neu öffnen';
      el.title = 'Stand ' + lesbar + '. Abweichende Dateien: ' + abweichend;
    } else {
      el.textContent = 'Stand ' + lesbar;
    }
    document.body.appendChild(el);
  })();

  /* Selbsttest ohne Bedienung (?selbsttest, siehe werkzeuge/selbsttest.js) */
  if (q.has('selbsttest')) { const st = document.createElement('script'); st.src = 'werkzeuge/selbsttest.js?v=' + Date.now(); document.body.appendChild(st); }

  /* Werkbank für die Abnahme (?werkbank): nächster Wurf, nächste Ereignis- und Windkarte.
     Nur ein Werkzeug zum Prüfen, kein Teil des Spiels; deshalb schlicht und mit Inline-Styles. */
  if (q.has('werkbank') && planSitzung) {
    const wb = document.createElement('div');
    wb.className = 'werkbank-hot';
    wb.style.cssText = 'position:fixed;right:8px;top:8px;z-index:60;display:flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:560px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.92);font:500 13px system-ui;color:#0E2A47;box-shadow:0 1px 3px rgba(0,0,0,.3)';
    const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
    wb.innerHTML = `<b>Werkbank</b>
      <label>Wurf <select id="wb-wurf">${opt('', 'zufällig')}${[1, 2, 3, 4, 5, 6].map(n => opt(n, n)).join('')}</select></label>
      <label>Ereigniskarte <select data-stapel="ereignis">${opt('', '–')}${P.KARTEN.map(k => opt(k.nr, k.nr + ' ' + k.titel)).join('')}</select></label>
      <label>Windkarte <select data-stapel="wind">${opt('', '–')}${P.WINDKARTEN.filter((k, j, a) => a.findIndex(x => x.text === k.text) === j).map(k => opt(k.id, k.sturm ? 'Sturm ' + k.sturm : k.text.replace('Der Wind dreht um ', ''))).join('')}</select></label>`;
    document.body.appendChild(wb);
  }

  /* Szenen zum Anschauen einzelner Zustände: ?szene=ziehen|gesetzt|karte|stapel|wind|windstapel|sturm|kutterstag|gegen|wechsel|sieg|start */
  if (szene && planSitzung) {
    const A = a => planSitzung.aktion(a), Z = () => planSitzung.zustand();
    const ersterZug = vorgabeWurf => { A({ typ: 'wuerfeln', vorgabe: vorgabeWurf }); const zz = Z().zug.ziele, z = zz[zz.length >> 1]; A({ typ: 'setzen', r: (z / C) | 0, c: z % C }); };
    if (szene === 'gegen') { A({ typ: 'sitz' }); ersterZug(1); A({ typ: 'fertig' }); A({ typ: 'los' }); }
    if (szene === 'karte' || szene === 'gegen') {
      // Karte 034 oben auf den Stapel legen (nur für die Szene)
      const S0 = Z(); S0.karteStapel = ['034'].concat(S0.karteStapel.filter(x => x !== '034'));
      A({ typ: 'spi_setzen', skipper: S0.aktiv }); A({ typ: 'wuerfeln', vorgabe: 6 }); A({ typ: 'karte_ziehen' });
    }
    if (szene === 'stapel') A({ typ: 'wuerfeln', vorgabe: 6 });   // FR-05: Ereignisstapel liegt bereit
    if (szene === 'windstapel') { ersterZug(5); A({ typ: 'fertig' }); }
    if (szene === 'ziehen') A({ typ: 'wuerfeln', vorgabe: 4 });
    if (szene === 'gesetzt') ersterZug(4);
    if (szene === 'wechsel') { ersterZug(3); A({ typ: 'fertig' }); }
    if (szene === 'wind' || szene === 'sturm' || szene === 'kutterstag') {
      const S0 = Z(), id = szene === 'sturm' ? P.WINDKARTEN.find(k => k.sturm === 'Fehmarnbelt').id : szene === 'kutterstag' ? P.WINDKARTEN.find(k => k.sturm === 'alle').id : 6;
      S0.windStapel = [id].concat(S0.windStapel.filter(x => x !== id));
      ersterZug(5); A({ typ: 'fertig' }); A({ typ: 'karte_ziehen' });
    }
    if (szene === 'sieg') {
      const S0 = Z(); S0.skipper[0].route.forEach(x => { x.erreicht = true; });
      const kiel = G.hafenNach(ZIEL); S0.skipper[0].pos = { r: kiel.r - 3, c: kiel.c + 1 };
      A({ typ: 'wuerfeln', vorgabe: 4 }); A({ typ: 'setzen', r: kiel.r, c: kiel.c }); A({ typ: 'fertig' });
    }
    if (szene === 'start') { startOffen = true; zeichneAlles(); }
  }
  /* FR-12: neue Partie auf einem anderen Plan, nach dem Neuladen (siehe auslaufen) */
  if (HOT && planSitzung && !szene && sessionStorage.getItem(NEUSTART)) {
    const optionen = JSON.parse(sessionStorage.getItem(NEUSTART)); sessionStorage.removeItem(NEUSTART);
    startOffen = false; startWahl = null; planAktion({ typ: 'neu', optionen });
  }
})();
