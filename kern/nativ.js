/* Ostsee-Segeln · Transport über die iOS-App (FR-13): Multipeer Connectivity statt WebRTC

   Nur aktiv, wenn die Seite in der eigenen iOS-App läuft (window.OS_NATIV und
   window.webkit.messageHandlers.ostsee, siehe ios/OstseeSegeln/Bruecke.swift) oder mit ?nativattrappe
   im Browser. In Safari und auf GitHub Pages tut diese Datei nichts: Dort bleibt WebRTC mit QR.

   In der App ersetzt sie OS.transport.webrtcPlan und webrtcHand durch Varianten mit derselben
   Schnittstelle (senden, empfangen, verbunden, zustand, trennen, skipper, beiStatus, bereit …). app.js
   bleibt unverändert. Die QR-Kopplung bleibt als Rückfall drin (für ein iPhone in Safari ohne App).

   Ablauf ohne QR:
     iPad wirbt („ostsee“, v1) und nimmt jede Einladung der eigenen App an.
     iPhone sucht. Findet es das iPad, mit dem es zuletzt gespielt hat, lädt es sich selbst ein; sonst
     tippt man auf „Verbinden“. Steht die Verbindung, holt es den Stand und zeigt „Wer bist du?“ mit
     den Skippern. Die Wahl geht ans iPad, das iPad bestätigt. Beide merken sich die Zuordnung.
   Sperren, App-Wechsel, Neuladen (auch des iPads): Das iPhone lädt sich wieder ein und meldet sich mit
   seiner Geräte-ID und seinem Skipper. Das iPad gibt ihm denselben Platz, wenn er noch ihm gehört.

   Nachrichten im Kanal (JSON):
     Hand → Plan  { t: 'wer', h, k }       nach jedem Verbinden: Geräte-ID, Skipper oder null
                  { t: 'platz', k }        Wahl „Wer bist du?“
                  { t: 'pong' }            Antwort auf ping; schweigt eine Hand 7 s, trennt der Plan sie
     Plan → Hand  { t: 'platz', k, weg }   Zuordnung (k = null: kein Skipper; weg: iPad hat getrennt)
                  { t: 'belegt', b }       Skipper, die schon ein anderes iPhone hat
                  { t: 'ping' }            Lebenszeichen alle 2 s
     beide        { t: 'app', n }          Nachricht der Sitzung (absicht, hallo, zustand, blick)
   Eine Hand spricht nur für ihren Skipper: Der Plan setzt aktion.von und wer selbst. */
(function (OS) {
  'use strict';

  const q = new URLSearchParams(location.search);
  // Wanduhr statt performance.now(): Diese steht still, solange das iPhone schläft. Sonst gälte eine Einladung
  // von vor dem Sperren nach dem Aufwecken noch als frisch und blockierte den nächsten Versuch.
  const jetzt = () => Date.now();
  const lesen = s => { try { return JSON.parse(s); } catch (_) { return null; } };
  const KONTEXT = { app: 'ostsee', v: 1 };

  /* ---------- Brücke: echte App oder Attrappe ---------- */
  function bruecke() {
    const wk = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ostsee;
    if (window.OS_NATIV && wk) return { geraet: window.OS_NATIV.geraet, an: m => wk.postMessage(m) };
    if (q.has('nativattrappe')) return attrappe();
    return null;
  }

  /* Attrappe für den Browser: Tabs desselben Browsers spielen Geräte (BroadcastChannel).
     ?nativattrappe im Plan-Tab, ?hand&nativattrappe&id=a im iPhone-Tab (id trennt mehrere iPhones).
     OS.nativ.attrappe.funkloch() simuliert Sperren (Verbindung weg, Suche kurz aus). */
  function attrappe() {
    const bc = new BroadcastChannel('ostsee-nativattrappe');
    const ich = (q.has('hand') ? 'iPhone ' : 'iPad ') + (q.get('id') || 'X');
    const st = { werben: null, suchen: false, verb: new Set(), anfragen: new Map(), nr: 0, aus: false };
    const zurueck = m => setTimeout(() => window.OS_NATIV_EMPFANG && window.OS_NATIV_EMPFANG(m), 5);
    const post = m => { if (!st.aus) bc.postMessage(Object.assign({ von: ich }, m)); };
    bc.onmessage = e => {
      const m = e.data; if (st.aus || (m.an && m.an !== ich)) return;
      if (m.typ === 'da?' && st.werben) post({ typ: 'hier', an: m.von, info: st.werben });
      else if (m.typ === 'hier' && st.suchen) zurueck({ typ: 'gefunden', peer: m.von, name: m.von, info: m.info });
      else if (m.typ === 'weg' && st.suchen) zurueck({ typ: 'verloren', peer: m.von });
      else if (m.typ === 'einladung' && st.werben) { const id = 'a' + (++st.nr); st.anfragen.set(id, m.von); zurueck({ typ: 'anfrage', anfrage: id, peer: m.von, name: m.von, kontext: m.kontext }); }
      else if (m.typ === 'antwort') { if (m.ja) { st.verb.add(m.von); zurueck({ typ: 'zustand', peer: m.von, zustand: 'verbunden' }); } else zurueck({ typ: 'zustand', peer: m.von, zustand: 'getrennt' }); }
      else if (m.typ === 'daten' && st.verb.has(m.von)) zurueck({ typ: 'daten', peer: m.von, daten: m.daten });
      else if (m.typ === 'trennen' && st.verb.delete(m.von)) zurueck({ typ: 'zustand', peer: m.von, zustand: 'getrennt' });
    };
    function trennenAlle() { st.verb.forEach(p => { post({ typ: 'trennen', an: p }); zurueck({ typ: 'zustand', peer: p, zustand: 'getrennt' }); }); st.verb.clear(); }
    const an = m => {
      if (m.typ === 'neustart') { trennenAlle(); st.werben = null; st.suchen = false; }
      else if (m.typ === 'werben') { st.werben = m.info; post({ typ: 'hier', info: m.info }); }
      else if (m.typ === 'werbenStopp') { st.werben = null; post({ typ: 'weg' }); }
      else if (m.typ === 'suchen') { st.suchen = true; post({ typ: 'da?' }); }
      else if (m.typ === 'suchenStopp') st.suchen = false;
      else if (m.typ === 'einladen') { zurueck({ typ: 'zustand', peer: m.peer, zustand: 'verbindet' }); post({ typ: 'einladung', an: m.peer, kontext: m.kontext }); }
      else if (m.typ === 'annehmen') { const p = st.anfragen.get(m.anfrage); st.anfragen.delete(m.anfrage); if (!p) return; post({ typ: 'antwort', an: p, ja: !!m.ja }); if (m.ja) { st.verb.add(p); zurueck({ typ: 'zustand', peer: p, zustand: 'verbunden' }); } }
      else if (m.typ === 'senden' && st.verb.has(m.peer)) post({ typ: 'daten', an: m.peer, daten: m.daten });
      else if (m.typ === 'trennen' && st.verb.delete(m.peer)) { post({ typ: 'trennen', an: m.peer }); zurueck({ typ: 'zustand', peer: m.peer, zustand: 'getrennt' }); }
    };
    addEventListener('pagehide', () => { trennenAlle(); post({ typ: 'weg' }); });
    const a = { geraet: q.has('hand') ? 'iphone' : 'ipad', an, attrappe: true };
    a.funkloch = (ms) => {
      trennenAlle(); const w = st.werben, s = st.suchen; st.aus = true;
      setTimeout(() => { st.aus = false; if (w) an({ typ: 'werben', info: w }); if (s) an({ typ: 'suchen' }); }, ms || 1500);
    };
    return a;
  }

  const B = bruecke();
  if (!B) return;                       // Safari, GitHub Pages: alles bleibt wie heute
  const rtcPlan = OS.transport && OS.transport.webrtcPlan;
  const rtcHand = OS.transport && OS.transport.webrtcHand;
  const RTC_DA = 'RTCPeerConnection' in window;
  // app.js baut die Kopplung nur, wenn es RTCPeerConnection gibt. In der App braucht es WebRTC nicht:
  // Fehlt es (ältere WebView), genügt ein Platzhalter, damit app.js unverändert den Transport holt.
  if (!RTC_DA) window.RTCPeerConnection = function () { throw new Error('WebRTC fehlt'); };
  const empfaenger = [];
  window.OS_NATIV_EMPFANG = m => empfaenger.forEach(fn => { try { fn(m); } catch (e) { console.error(e); } });
  const protokoll = [];
  let planStartseite = null;   // vom Plan gesetzt, siehe spielMelden
  // Protokoll mit Millisekunden. Es bleibt in localStorage (ostsee-segeln.nativ.protokoll) und ist so nach einer
  // Probe noch da: in Safari → Entwickler, oder am Mac mit devicectl aus dem App-Speicher kopiert.
  const PROT_KEY = 'ostsee-segeln.nativ.protokoll';
  let protUhr = null;
  try { (JSON.parse(localStorage.getItem(PROT_KEY) || '[]') || []).slice(-150).forEach(z => protokoll.push(z)); protokoll.push('— Seite neu geladen —'); } catch (_) { /* leer */ }
  const log = text => {
    const d = new Date();
    protokoll.push(d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0') + '  ' + text);
    if (protokoll.length > 300) protokoll.shift();
    if (!protUhr) protUhr = setTimeout(() => { protUhr = null; try { localStorage.setItem(PROT_KEY, JSON.stringify(protokoll.slice(-300))); } catch (_) { /* voll */ } }, 1000);
  };
  const schick = (peer, m) => B.an({ typ: 'senden', peer, daten: JSON.stringify(m) });

  /* =========================================================
     PLAN (iPad)
     ========================================================= */
  function plan() {
    const KEY = 'ostsee-segeln.nativ.plan';
    const rtc = rtcPlan && RTC_DA ? rtcPlan() : null;     // QR-Rückfall für ein iPhone ohne App
    const peers = new Map();            // peer → { peer, name, h, k, offen, letzte }
    let zuordnung = {};                 // Skipper → Geräte-ID der Hand
    try { zuordnung = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { /* kaputt */ }
    const hoerer = [], statusHoerer = [];
    const melde = () => statusHoerer.forEach(fn => fn());
    const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(zuordnung)); } catch (_) { /* privat */ } };
    const offene = () => [...peers.values()].filter(p => p.offen);
    const halter = k => offene().find(p => p.k === k);

    function belegtMelden() {
      const perQr = rtc ? [0, 1, 2, 3, 4, 5].filter(i => rtc.zustand(i) !== 'frei') : [];   // Skipper mit iPhone in Safari
      offene().forEach(p => schick(p.peer, { t: 'belegt', b: offene().filter(o => o !== p && o.k != null).map(o => o.k).concat(perQr) }));
    }
    function geben(p, k) {
      if (k != null) {
        const alt = halter(k);
        if (alt && alt !== p) { alt.k = null; schick(alt.peer, { t: 'platz', k: null }); log(alt.name + ': Skipper ' + (k + 1) + ' an ' + p.name + ' abgegeben'); }
        Object.keys(zuordnung).forEach(s => { if (zuordnung[s] === p.h) delete zuordnung[s]; });
        zuordnung[k] = p.h; speichern();
      }
      p.k = k;
      schick(p.peer, { t: 'platz', k });
      log(p.name + ': Skipper ' + (k == null ? '–' : k + 1));
      belegtMelden(); melde();
    }

    empfaenger.push(m => {
      if (m.typ === 'anfrage') {
        const k = lesen(m.kontext) || {};
        const ja = k.app === KONTEXT.app;
        B.an({ typ: 'annehmen', anfrage: m.anfrage, ja });
        log('Anfrage von ' + m.name + (ja ? ', angenommen' : ', abgelehnt'));
        // Dasselbe iPhone kommt nach dem Aufwachen mit frischer Peer-ID: alten Eintrag sofort verwerfen
        if (ja && k.h) peers.forEach((q, schl) => {
          if (schl === m.peer || q.h !== k.h) return;
          if (q.offen) { log(q.name + ': ersetzt durch neue Verbindung'); B.an({ typ: 'trennen', peer: q.peer }); }
          peers.delete(schl);
        });
        if (ja) peers.set(m.peer, Object.assign(peers.get(m.peer) || {}, { peer: m.peer, name: m.name, h: k.h || null, k: null, offen: false, letzte: jetzt() }));
      } else if (m.typ === 'zustand') {
        const p = peers.get(m.peer); if (!p) return;
        const offen = m.zustand === 'verbunden';
        if (offen !== p.offen) log(p.name + ': ' + m.zustand);
        p.offen = offen; p.letzte = jetzt();
        if (!offen) { p.k = null; belegtMelden(); }
        melde();
      } else if (m.typ === 'daten') {
        const p = peers.get(m.peer), d = lesen(m.daten); if (!p || !d) return;
        p.letzte = jetzt();
        if (d.t === 'wer') {
          p.h = d.h || p.h;
          const k = d.k;
          // Gehört der Skipper noch diesem Gerät (oder niemandem)? Dann zurück auf den Platz.
          const frei = k != null && (zuordnung[k] == null || zuordnung[k] === p.h) && !(halter(k) && halter(k) !== p);
          geben(p, frei ? k : null);
        } else if (d.t === 'platz') geben(p, typeof d.k === 'number' ? d.k : null);
        else if (d.t === 'app' && d.n) {
          const n = d.n;
          if (n.art === 'absicht' || n.art === 'blick') {
            if (p.k == null) return;              // erst wählen, dann mitspielen
            if (n.art === 'absicht' && n.aktion) n.aktion.von = p.k;
            if (n.art === 'blick') n.wer = p.k;
          }
          hoerer.forEach(fn => fn(n));
        }
      } else if (m.typ === 'fehler') log('Brücke: ' + m.text);
    });

    // Läuft eine Partie? Dann hält die App das iPad wach (Bruecke.wachPruefen), auch ohne Handys.
    // Startbildschirm und Planwahl: S fehlt oder hat noch keine Skipper. Nach dem Sieg gilt die Partie als beendet.
    // Den Startbildschirm über einer laufenden Partie („Neues Spiel …“) sieht man am Zustand nicht: Das meldet
    // app.js mit OS.nativ.startseite(offen). Ohne diesen Aufruf bleibt das iPad dort wach, bis die neue Partie läuft.
    let spielLaeuft = null, letzterS = null, startOffen = false;
    planStartseite = offen => { startOffen = !!offen; spielMelden(letzterS); };
    function spielMelden(S) {
      letzterS = S;
      const l = !startOffen && !!(S && Array.isArray(S.skipper) && S.zug && S.zug.phase !== 'sieg');
      if (l === spielLaeuft) return;
      spielLaeuft = l;
      log(l ? 'Partie läuft' : 'keine Partie');
      B.an({ typ: 'spiel', laeuft: l });
    }

    if (rtc) { let alt = ''; rtc.beiStatus(() => { const neu = [0, 1, 2, 3, 4, 5].map(i => rtc.zustand(i)).join(); if (neu !== alt) { alt = neu; belegtMelden(); } }); }
    B.an({ typ: 'neustart' });
    B.an({ typ: 'werben', info: { app: KONTEXT.app, v: String(KONTEXT.v) } });
    log('Plan wirbt (' + (B.attrappe ? 'Attrappe' : 'Multipeer') + ')');
    // Lebenszeichen hin (ping) und zurück (pong). Ein iPhone, das 7 s schweigt, schläft oder ist weg: Das iPad trennt
    // selbst. Sonst hält Multipeer die alte Sitzung minutenlang offen und nimmt keine neue Einladung desselben iPhones an.
    setInterval(() => {
      offene().forEach(p => {
        if (jetzt() - p.letzte > 7000) { log(p.name + ': stumm, trenne'); B.an({ typ: 'trennen', peer: p.peer }); }
        else schick(p.peer, { t: 'ping' });
      });
      melde();
    }, 2000);

    function zustand(i) {
      if (halter(i)) return 'verbunden';
      const r = rtc ? rtc.zustand(i) : 'frei';
      if (r !== 'frei') return r;
      return zuordnung[i] != null ? 'getrennt' : 'frei';
    }
    return {
      name: 'nativ-plan', nativ: true, qr: !!rtc,
      senden(n) {
        const d = { t: 'app', n }; offene().forEach(p => schick(p.peer, d)); if (rtc) rtc.senden(n);
        if (n.art === 'zustand') spielMelden(n.S);
      },
      empfangen(fn) { hoerer.push(fn); if (rtc) rtc.empfangen(fn); },
      angebot(i) { if (!rtc) return Promise.reject(new Error('QR-Kopplung ist hier nicht verfügbar.')); return rtc.angebot(i); },
      antwort(code) { if (!rtc) return Promise.reject(new Error('QR-Kopplung ist hier nicht verfügbar.')); return rtc.antwort(code); },
      zustand,
      trennen(i) {
        const p = halter(i);
        if (p) { p.k = null; schick(p.peer, { t: 'platz', k: null, weg: true }); const peer = p.peer; setTimeout(() => B.an({ typ: 'trennen', peer }), 300); }
        delete zuordnung[i]; speichern();
        if (rtc) rtc.trennen(i);
        belegtMelden(); melde();
      },
      irgendwer: () => offene().some(p => p.k != null) || !!(rtc && rtc.irgendwer()),
      beiStatus(fn) { statusHoerer.push(fn); if (rtc) rtc.beiStatus(fn); },
      protokoll, bruecke: B
    };
  }

  /* =========================================================
     HAND (iPhone)
     ========================================================= */
  function hand(opt) {
    opt = opt || {};
    const KEY = 'ostsee-segeln.nativ.hand' + (opt.id || '');
    let mem = {};
    try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { /* kaputt */ }
    if (!mem.h) mem.h = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    // mem: { h: Geräte-ID, ipad: Name des iPads, k: Skipper, modus: 'nativ' | 'rtc' }
    const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (_) { /* privat */ } };
    speichern();
    // vorne: Die App ist im Vordergrund. Die App meldet das selbst (hintergrund/vordergrund), denn
    // document.visibilityState steht nach dem Entsperren noch kurz auf hidden. Attrappe: visibilityState.
    const h = { vorne: true, ipads: new Map(), peer: null, offen: false, verbindetSeit: 0, letzte: 0, namen: [], belegt: [], getrenntSeit: null, stand: false, fehlversuche: 0, sucheSeit: 0 };
    const hoerer = [], verbundenHoerer = [], statusHoerer = [];
    const warteschlange = [];
    const melde = () => statusHoerer.forEach(fn => fn());

    // QR-Rückfall: WebRTC-Hand erst bauen, wenn sie gebraucht wird (Zertifikat, IndexedDB)
    let rtc = null;
    function rtcBauen() {
      if (rtc || !rtcHand || !RTC_DA) return rtc;
      rtc = rtcHand(opt);
      hoerer.forEach(fn => rtc.empfangen(fn));
      verbundenHoerer.forEach(fn => rtc.verbunden(fn));
      statusHoerer.forEach(fn => rtc.beiStatus(fn));
      return rtc;
    }
    if (mem.modus === 'rtc') rtcBauen();
    const imRtc = () => mem.modus === 'rtc' && rtc;

    // Eine Einladung läuft höchstens 8 s (Brücke: 6 s). Taucht das iPad neu auf, darf nach 1,5 s nochmal.
    function einladen(peer, nochmal) {
      if (h.offen || (h.verbindetSeit && jetzt() - h.verbindetSeit < (nochmal ? 1500 : 8000))) return;
      h.peer = peer; h.verbindetSeit = jetzt();
      log('Lade ' + (h.ipads.get(peer) || {}).name + ' ein');
      B.an({ typ: 'einladen', peer, kontext: JSON.stringify(Object.assign({ h: mem.h }, KONTEXT)) });
      melde();
    }
    // Das bekannte iPad in Reichweite? Dann ohne Tippen verbinden.
    const vorne = () => (B.attrappe ? document.visibilityState !== 'hidden' : h.vorne);
    function selbstVerbinden(nochmal) {
      if (mem.modus === 'rtc' || h.offen || !mem.ipad) return;
      if (!vorne()) { log('nicht eingeladen: App im Hintergrund'); return; }   // nicht aus dem Hintergrund einladen
      for (const [peer, i] of h.ipads) if (i.name === mem.ipad) return einladen(peer, nochmal);
    }
    // Antwortet das gemerkte iPad zweimal nicht (App zu, gesperrt, weg), ist der Fund veraltet:
    // vergessen und frisch suchen. Ist das iPad wirklich da, meldet die neue Suche es gleich wieder.
    function fehlversuch() {
      if (++h.fehlversuche < 2) return;
      h.fehlversuche = 0;
      log('iPad antwortet nicht, suche neu');
      h.ipads.delete(h.peer);
      B.an({ typ: 'suchen' });
    }
    function weg(grund) {
      if (!h.offen && !h.verbindetSeit) return;
      if (!h.offen) fehlversuch();
      log('Getrennt (' + grund + ')');
      if (h.offen && !h.getrenntSeit) h.getrenntSeit = jetzt();
      h.offen = false; h.verbindetSeit = 0;
      melde();
      setTimeout(selbstVerbinden, 800);
    }

    empfaenger.push(m => {
      if (m.typ === 'gefunden') {
        if (!m.info || m.info.app !== KONTEXT.app) return;
        h.ipads.set(m.peer, { name: m.name });
        log('gefunden: ' + m.name + (m.name === mem.ipad ? ' (bekannt)' : ''));
        melde(); selbstVerbinden(true);
      } else if (m.typ === 'frisch') {
        // Die App hat nach einem gescheiterten Aufbau die Kennung erneuert und sucht frisch: alte Funde gelten nicht
        log('frische Kennung, suche neu');
        h.ipads.clear(); h.verbindetSeit = 0; h.sucheSeit = jetzt(); h.fehlversuche = 0;
        melde();
      } else if (m.typ === 'hintergrund') {
        h.vorne = false; log('Hintergrund');
      } else if (m.typ === 'vordergrund') {
        h.vorne = true;
        // Die App hat beim Sperren alle Sitzungen geschlossen und sucht jetzt frisch. Alte Funde gelten nicht mehr:
        // Das iPad wird eingeladen, sobald die neue Suche es meldet (meist in 1–2 s).
        log('Zurück im Vordergrund, suche neu');
        if (h.offen) weg('Hintergrund');
        h.ipads.clear(); h.verbindetSeit = 0; h.sucheSeit = jetzt();
        melde();
      } else if (m.typ === 'verloren') {
        if (m.peer !== h.peer || !h.offen) h.ipads.delete(m.peer);
        // Verschwindet das iPad mitten in einer Einladung, ist sie tot: Der nächste Fund darf sofort einladen
        // (Geräteprotokoll: sonst 13 s Wartezeit bis zur nächsten Suche)
        if (m.peer === h.peer && !h.offen && h.verbindetSeit) { h.verbindetSeit = 0; log('iPad während der Einladung verloren'); }
        melde();
      }
      else if (m.typ === 'zustand') {
        if (m.peer !== h.peer) return;
        if (m.zustand === 'verbunden') {
          h.offen = true; h.verbindetSeit = 0; h.letzte = jetzt(); h.fehlversuche = 0;
          mem.ipad = (h.ipads.get(m.peer) || {}).name || mem.ipad; speichern();
          log('Verbunden' + (h.getrenntSeit ? ', Unterbruch ' + Math.round(jetzt() - h.getrenntSeit) + ' ms' : ''));
          h.getrenntSeit = null;
          schick(h.peer, { t: 'wer', h: mem.h, k: mem.k == null ? null : mem.k });
          while (warteschlange.length) schick(h.peer, { t: 'app', n: warteschlange.shift() });
          verbundenHoerer.forEach(fn => fn());
          melde();
        } else if (m.zustand === 'getrennt') weg('Brücke');
      } else if (m.typ === 'daten') {
        if (m.peer !== h.peer) return;
        const d = lesen(m.daten); if (!d) return;
        h.letzte = jetzt();
        if (d.t === 'ping') schick(h.peer, { t: 'pong' });
        else if (d.t === 'platz') {
          mem.k = typeof d.k === 'number' ? d.k : null;
          if (d.weg) { mem.ipad = null; log('Vom iPad getrennt'); }
          speichern(); melde();
          if (d.weg) setTimeout(() => B.an({ typ: 'trennen', peer: h.peer }), 100);
        } else if (d.t === 'belegt') { h.belegt = d.b || []; melde(); }
        else if (d.t === 'app' && d.n) {
          const n = d.n;
          // Stand einer laufenden Partie da? Erst dann zeigt das iPhone das Logbuch (vorher die Warte-Ansicht)
          if (n.art === 'zustand' && !h.stand && n.S && Array.isArray(n.S.skipper)) { h.stand = true; setTimeout(melde, 0); }
          if (n.art === 'zustand' && n.S && Array.isArray(n.S.skipper)) h.namen = n.S.skipper.map(s => s.name);
          hoerer.forEach(fn => fn(n));
        }
      } else if (m.typ === 'fehler') log('Brücke: ' + m.text);
    });

    // Lebenszeichen: 6 s nichts vom iPad → Verbindung gilt als weg, neu einladen
    setInterval(() => {
      if (h.offen && document.visibilityState === 'visible' && jetzt() - h.letzte > 6000) { B.an({ typ: 'trennen', peer: h.peer }); weg('stumm'); }
      if (h.verbindetSeit && jetzt() - h.verbindetSeit > 8000) { h.verbindetSeit = 0; fehlversuch(); melde(); selbstVerbinden(); }
      // Bekanntes iPad nicht in Sicht: alle 8 s die Suche neu starten (eine hängende Suche meldet sonst nichts mehr)
      if (!h.offen && !h.verbindetSeit && mem.ipad && mem.modus !== 'rtc' && vorne()
          && jetzt() - h.sucheSeit > 8000) { h.sucheSeit = jetzt(); B.an({ typ: 'suchen' }); }
      melde();
    }, 1000);
    // Nach Sperren oder App-Wechsel: kommt 2,5 s nichts, sofort neu
    document.addEventListener('visibilitychange', () => {
      log('Seite ' + document.visibilityState);
      if (document.visibilityState !== 'visible') return;
      const seit = jetzt(); h.letzte = Math.max(h.letzte, seit);   // Suche startet die App selbst neu (Bruecke.vordergrund)
      setTimeout(() => { if (h.offen && h.letzte <= seit) { B.an({ typ: 'trennen', peer: h.peer }); weg('nach Aufwachen stumm'); } else selbstVerbinden(); }, 2500);
    });

    B.an({ typ: 'neustart' });
    B.an({ typ: 'suchen' }); h.sucheSeit = jetzt();
    log('Hand sucht (' + (B.attrappe ? 'Attrappe' : 'Multipeer') + ')');

    function zustand() {
      if (imRtc()) return rtc.zustand();
      if (h.offen) return mem.k != null ? 'verbunden' : 'waehlen';
      if (mem.k != null && mem.ipad) return h.verbindetSeit ? 'verbindet' : 'getrennt';
      if (h.verbindetSeit) return 'koppelt';
      return 'frei';
    }
    return {
      name: 'nativ-hand', nativ: true, qr: !!(rtcHand && RTC_DA),
      senden(n) {
        if (imRtc()) return rtc.senden(n);
        if (h.offen) schick(h.peer, { t: 'app', n });
        else if (n.art === 'absicht') { warteschlange.push(n); if (warteschlange.length > 20) warteschlange.shift(); }
      },
      empfangen(fn) { hoerer.push(fn); if (rtc) rtc.empfangen(fn); },
      verbunden(fn) { verbundenHoerer.push(fn); if (rtc) rtc.verbunden(fn); },
      beiStatus(fn) { statusHoerer.push(fn); if (rtc) rtc.beiStatus(fn); },
      zustand,
      skipper: () => (imRtc() ? rtc.skipper() : mem.k == null ? null : mem.k),
      gekoppelt: () => (imRtc() ? rtc.gekoppelt() : mem.k != null),
      hatStand: () => (imRtc() ? true : h.stand),
      // nur in der App
      ipads: () => [...h.ipads].map(([peer, i]) => ({ peer, name: i.name, bekannt: i.name === mem.ipad })),
      verbindenMit(peer) { h.verbindetSeit = 0; einladen(peer); },
      waehle(k) { if (h.offen) schick(h.peer, { t: 'platz', k }); },
      namen: () => h.namen.slice(),
      belegt: () => h.belegt.slice(),
      modus(neu) {
        if (neu && neu !== mem.modus) {
          mem.modus = neu; speichern();
          if (neu === 'rtc') { rtcBauen(); if (h.offen) B.an({ typ: 'trennen', peer: h.peer }); }
          else selbstVerbinden();
          melde();
        }
        return mem.modus === 'rtc' && rtcHand && RTC_DA ? 'rtc' : 'nativ';
      },
      // Fragen der QR-Ansicht an den Rückfall weiterreichen
      angebot(code) { const r = rtcBauen(); if (!r) return Promise.reject(new Error('QR-Kopplung ist hier nicht verfügbar.')); return r.angebot(code); },
      vergessen() { mem = { h: mem.h }; speichern(); if (h.offen) B.an({ typ: 'trennen', peer: h.peer }); if (rtc) rtc.vergessen(); melde(); },
      get bereit() { return rtc ? rtc.bereit : Promise.resolve(); },
      protokoll, bruecke: B
    };
  }

  OS.transport = Object.assign(OS.transport || {}, { webrtcPlan: plan, webrtcHand: hand });
  // Haptik beim Würfelbecher (app.js ruft es beim Schütteln und beim Wurf). Nur die echte App spürt etwas.
  // iPad: app.js meldet, ob der Startbildschirm (Planwahl) offen ist. Mehrfach aufrufen schadet nicht.
  const startseite = offen => { if (planStartseite) planStartseite(offen); };
  const haptik = (art, staerke) => { if (!B.attrappe) B.an({ typ: 'haptik', art, staerke: staerke == null ? 1 : staerke }); };
  OS.nativ = { aktiv: true, attrappe: B.attrappe ? B : null, protokoll, haptik, startseite };
})(window.OS = window.OS || {});
