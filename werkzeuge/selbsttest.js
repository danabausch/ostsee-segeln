/* Ostsee-Segeln · Selbsttest ohne Bedienung (z. B. in Safari auf dem Mac)

   Wird nur mit ?selbsttest geladen (app.js). Schickt alle 2 s ein Protokoll an den Testserver
   (POST /protokoll, app/werkzeuge/server.mjs).

   Plan:  /?selbsttest&pendel&frisch    neues Spiel (Schnell) über den Startbildschirm, wartet auf eine
                                        Hand (?pendel koppelt ohne Kamera), dann eine ganze Partie bis
                                        zum Sieg. Felder werden mit echten Pointer-Ereignissen angetippt.
   Hand:  /?hand&pendel&selbsttest      wartet auf Kopplung, simuliert einen Abbruch, lädt einmal neu,
                                        prüft danach, ob ihr Spielstand mit dem Plan Schritt hält. */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const ROLLE = q.has('hand') ? 'hand' : 'plan';
  const LOG = []; window.SELBSTTEST_LOG = LOG;
  /* ?seed=N (FR-12-Vergleich): fester Zufall für Startwurf (Math.random) und Partie (app.js gibt den Samen an neuePartie) */
  if (q.has('seed')) { let a = (+q.get('seed') >>> 0) || 1; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const fnv = t => { let x = 2166136261; for (let i = 0; i < t.length; i++) x = Math.imul(x ^ t.charCodeAt(i), 16777619) >>> 0; return x.toString(16); };
  const T0 = performance.now();
  const log = t => { LOG.push((performance.now() - T0 | 0).toString().padStart(7) + ' ms  ' + t); };
  const schlaf = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const fehler = [];
  window.addEventListener('error', e => { fehler.push(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno); log('FEHLER ' + e.message); });
  window.addEventListener('unhandledrejection', e => { fehler.push('Promise: ' + (e.reason && e.reason.message || e.reason)); log('FEHLER Promise ' + (e.reason && e.reason.message || e.reason)); });
  const senden = () => fetch('protokoll?rolle=' + ROLLE + (q.get('id') || ''), { method: 'POST', body:
    navigator.userAgent + '\nFenster ' + innerWidth + '×' + innerHeight + '\nFehler: ' + (fehler.length ? fehler.join(' | ') : 'keine') + '\n\n' + LOG.join('\n') +
    '\n\n--- Protokoll Transport ---\n' + (((window.OSTSEE.rtcPlan || window.OSTSEE.rtcHand) || {}).protokoll || []).join('\n') }).catch(() => {});
  setInterval(senden, 2000);

  function klick(sel) { const b = $(sel); if (b && !b.disabled) { b.click(); return true; } return false; }
  /* Echter Tipp: pointerdown/pointerup an der Bildschirmstelle */
  function tippe(x, y) {
    const ziel = document.elementFromPoint(x, y) || $('#ipad');
    const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true };
    ziel.dispatchEvent(new PointerEvent('pointerdown', o));
    ziel.dispatchEvent(new PointerEvent('pointerup', o));
  }

  async function plan() {
    const P = window.OS.spiel, G = window.OS.regeln, sitzung = window.OSTSEE.plan;
    if (q.has('frisch') && !sessionStorage.getItem('selbsttest-frisch')) { sessionStorage.setItem('selbsttest-frisch', '1'); localStorage.clear(); location.reload(); return; }
    log('Plan, Fenster ' + innerWidth + '×' + innerHeight);
    await schlaf(500);
    window.confirm = () => true;   // FR-08: „Neues Spiel“ fragt nach; der Selbsttest bestätigt
    if (!$('.start')) klick('[data-aktion=neues-spiel]');
    await schlaf(200);
    // FR-12: erster Schritt. Gewählt wird ?plan=… oder der Plan dieser Seite (gemerkte Wahl), wie bisher.
    if ($('[data-aktion=plan-weiter]')) { const id = q.get('plan') || window.OS.plaene.aktiv.id; klick(`[data-aktion=planwahl][data-wert="${id}"]`); await schlaf(50);
      klick('[data-aktion=plan-weiter]'); log('Planwahl: ' + ((window.OS.plaene.von(id) || {}).name)); await schlaf(100); }
    klick('[data-aktion=variante][data-wert=schnell]');
    if (q.get('ansicht') === 'c') klick('.start [data-aktion=ansicht][data-wert=c]');   // FR-10: Partie in Ansicht C (ohne Handy: Rückfall auf A am iPad)
    for (let n = 0; n < 10; n++) { [0, 1].forEach(i => klick(`[data-aktion=startwurf][data-wer="${i}"]`)); if (!$('[data-aktion=auslaufen]').disabled) break; await schlaf(50); }
    log('Startwurf: ' + $('.start-fuss .hinweis').textContent);
    klick('[data-aktion=auslaufen]');
    await schlaf(500);
    log('Ansicht ' + sitzung.zustand().ansicht + ', iPad ' + ($('#ipad') || { dataset: {} }).dataset.ansicht);
    log('Partie läuft, Runde ' + sitzung.zustand().runde + ', Skipper ' + sitzung.zustand().skipper.map(s => s.name + ' ' + s.route.length + ' Häfen').join(', '));

    // Kopplung mit Skipper 1 (Nicole), falls eine Hand im anderen Fenster wartet
    if (q.has('pendel') && window.OSTSEE.rtcPlan) {
      klick('[data-aktion=koppeln]'); await schlaf(300);
      klick('[data-koppeln="1"]');
      const t = performance.now();
      while (performance.now() - t < 20000 && window.OSTSEE.rtcPlan.zustand(1) !== 'verbunden') await schlaf(200);
      log('Kopplung Nicole: ' + window.OSTSEE.rtcPlan.zustand(1) + ' nach ' + Math.round(performance.now() - t) + ' ms');
      klick('.kopplung [data-zu]'); await schlaf(300);
    }

    // FR-09: Entscheide stehen im Kantendock; die Leiste (aufgeräumtes Logbuch) hat nur noch Angebote und Route
    const knopf = sel => klick('#kantendock ' + sel) || klick('#handkante ' + sel);
    let n = 0, tipps = 0, tippFehl = 0;
    const folge = window.SELBSTTEST_FOLGE = [];   // Zugfolge für den Vergleich: Runde/Skipper/Phase/Augen/Position bei jeder Änderung
    while (n++ < 4000) {
      const S = sitzung.zustand(), z = S.zug;
      { const sk = S.skipper[S.aktiv], f = `${S.runde}/${S.aktiv}/${z.phase}/${z.augen}/${sk.pos.r},${sk.pos.c}`; if (folge[folge.length - 1] !== f) folge.push(f); }
      if ($('.sieg')) break;
      if (window.OSTSEE.segelt && window.OSTSEE.segelt()) { n--; await schlaf(100); continue; }   // FR-04: Absegeln abwarten (zählt nicht als Schritt)
      if ($('.wechsel')) { klick('.wechsel [data-aktion=los]'); await schlaf(20); continue; }
      if (z.phase === 'start') { if (klick('#handkante [data-aktion=angebot-ende]')) continue; if (!knopf('[data-aktion=wuerfeln]')) { log('kein Würfeln-Knopf'); break; } await schlaf(20); continue; }
      if (z.phase === 'kartenstapel' || z.phase === 'windstapel') {   // FR-05: oberste Karte antippen (Zeigerereignisse wie ein Finger)
        await schlaf(30); const k = $('.kartenstapel .stapel-oben'); if (!k) { log('kein Kartenstapel'); break; }
        const r = k.getBoundingClientRect(), o = { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
        k.dispatchEvent(new PointerEvent('pointerdown', o)); k.dispatchEvent(new PointerEvent('pointerup', o)); continue;
      }
      if (z.phase === 'karte') { const bs = [...document.querySelectorAll('#kantendock [data-aktion=karte]')].concat([...document.querySelectorAll('#handkante .steuerstand [data-aktion=karte]')]).filter(b => !b.disabled); if (!bs.length) { if (klick('#ipad .hafen-wahl[data-aktion=hafen-waehlen]')) { await schlaf(20); continue; } log('kein Kartenknopf'); break; } bs[bs.length - 1].click(); continue; }
      if (z.phase === 'ausweichen') { knopf('[data-aktion=ausweichen]'); continue; }
      if (z.phase === 'wartewahl') { if (!knopf(`[data-aktion=${n % 2 ? 'wegsegeln' : 'warten'}]`) && !knopf('[data-aktion=warten-wuerfeln]')) { log('keine Wartefeld-Wahl'); break; } continue; }
      if (z.phase === 'warten') { if (!knopf('[data-aktion=warten-wuerfeln]') && !knopf('[data-aktion=warten]')) { log('kein Nochmal-Knopf'); break; } continue; }
      if (z.phase === 'windkarte') { if (S.sturm && S.sturm.wahl.length) { if (!klick('#hafenwahl [data-aktion=hafen-waehlen]') && !klick('#handkante [data-aktion=sturm-hafen]')) { const w = S.sturm.wahl[0]; sitzung.aktion(w.art === 'kutterstag' ? { typ: 'sturm_hafen', skipper: w.i, hafen: w.haefen[0] } : { typ: 'sturm_hafen', skipper: w.i, hafen: w.haefen[0] }); } await schlaf(20); continue; } if (!knopf('[data-aktion=fertig]')) { log('kein Weiter'); break; } continue; }
      if (z.phase === 'ziehen' && !z.gezogen && z.ziele && z.ziele.length) {
        await schlaf(30);
        // gelben Punkt antippen, der dem nächsten Ziel am nächsten liegt und sichtbar ist
        const sk = S.skipper[S.aktiv], zn = (P.naechstesZiel(sk) || { n: G.PLAN.ziel }).n;
        const punkte = [...document.querySelectorAll('#ebene .reich-punkt')];
        const hk = $('#handkante').getBoundingClientRect();
        let best = null, bd = 1e9;
        // ?seed (Vergleich): Wahl unabhängig von Kamera und Timing. Gewählt wird der beste Punkt überhaupt; angetippt wird er
        // erst, wenn die Kamera steht, und nur, wenn er sichtbar ist (sonst direkt gesetzt, siehe unten).
        if (q.has('seed')) { let vor = ''; for (let n = 0; n < 40; n++) { const pe = $('#plan'), t = pe ? getComputedStyle(pe).transform : ''; if (t === vor) break; vor = t; await schlaf(60); } }
        punkte.forEach((el, j) => {
          const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const sichtbar = !(x < 70 || x > innerWidth - 10 || y < 10 || y > Math.min(innerHeight, hk.top) - 10);
          if (!sichtbar && !q.has('seed')) return;
          const k = z.ziele[j], d = G.hafenDistanz(G.distanzen({ r: (k / G.C) | 0, c: k % G.C }), zn);
          if (d >= 0 && d < bd) { bd = d; best = sichtbar ? { x, y } : null; }
        });
        tipps++;
        if (best) { tippe(best.x, best.y); await schlaf(20); }
        if (!sitzung.zustand().zug.gezogen) {   // nichts sichtbar oder daneben: direkt setzen
          tippFehl++;
          let k2 = null, d2 = 1e9;
          for (const k of z.ziele) { const d = G.hafenDistanz(G.distanzen({ r: (k / G.C) | 0, c: k % G.C }), zn); if (d >= 0 && d < d2) { d2 = d; k2 = k; } }
          if (k2 == null) k2 = z.ziele[0];   // kein Ziel mit bekannter Distanz: irgendein erreichbares Feld
          sitzung.aktion({ typ: 'setzen', r: (k2 / G.C) | 0, c: k2 % G.C });
          for (const k of z.ziele) { if (sitzung.zustand().zug.gezogen) break; sitzung.aktion({ typ: 'setzen', r: (k / G.C) | 0, c: k % G.C }); }   // abgelehnt: die übrigen Punkte versuchen
          if (!sitzung.zustand().zug.gezogen) { log('kein setzbarer gelber Punkt (' + z.ziele.length + ' Ziele)'); break; }
        }
        continue;
      }
      if (!knopf('[data-aktion=fertig]') && !knopf('[data-aktion=kurs-fahren]') && !knopf('[data-aktion=segeln]')) { log('kein Fertig in Phase ' + z.phase); break; }
      await schlaf(20);   // FR-04: „Fahren“ segelt auf dem iPad erst ab (ohne Kurs sofort)
    }
    const S = sitzung.zustand();
    log('ENDE: Phase ' + S.zug.phase + ', Runde ' + S.runde + ', Sieger ' + ($('.sieg h1') || {}).textContent + ', Tipps ' + tipps + ', davon direkt gesetzt ' + tippFehl + ', Schritte ' + n);
    { const T = JSON.parse(JSON.stringify(S)); delete T.plan; log('VERGLEICH: Zugfolge ' + folge.length + ' Einträge, ' + fnv(folge.join(';')) + ' · Endstand ' + fnv(JSON.stringify(T)) + ' · Plan ' + (S.plan || '–')); }
    log('Spielstand gespeichert: ' + !!localStorage.getItem('ostsee-segeln.partie'));
    senden();
  }

  async function hand() {
    const h = window.OSTSEE.rtcHand;
    const schritt = sessionStorage.getItem('selbsttest-schritt') || 'koppeln';
    log('Hand, Schritt ' + schritt + ', Fenster ' + innerWidth + '×' + innerHeight);
    const warte = async (ms) => { const t = performance.now(); while (performance.now() - t < ms && h.zustand() !== 'verbunden') await schlaf(100); return Math.round(performance.now() - t); };
    if (schritt === 'koppeln') {
      const d = await warte(60000);
      log('gekoppelt: ' + h.zustand() + ' nach ' + d + ' ms, Skipper ' + h.skipper());
      await schlaf(3000);
      h.abbruch();
      await schlaf(50);
      const d2 = await warte(15000);
      log('nach Abbruch: ' + h.zustand() + ' nach ' + d2 + ' ms');
      await schlaf(3000);
      sessionStorage.setItem('selbsttest-schritt', 'neu geladen');
      senden(); await schlaf(300);
      location.reload();
      return;
    }
    const d = await warte(15000);
    log('nach Neuladen: ' + h.zustand() + ' nach ' + d + ' ms (ohne Scan)');
    sessionStorage.removeItem('selbsttest-schritt');
    setInterval(() => {
      const S = window.OSTSEE.hand[h.skipper()] && window.OSTSEE.hand[h.skipper()].zustand();
      if (S) log('Stand: Runde ' + S.runde + ', Phase ' + S.zug.phase + ', Verbindung ' + h.zustand());
    }, 5000);
  }

  window.addEventListener('load', () => setTimeout(() => (ROLLE === 'hand' ? hand : plan)().catch(e => { fehler.push(e.message); log('ABBRUCH ' + e.stack); senden(); }), 300));
})();
