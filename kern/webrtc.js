/* Ostsee-Segeln · Transport über WebRTC-Datenkanal, gekoppelt per QR

   Übernommen aus dem Versuch der Session VERSUCH (versuch/versuch.js, BERICHT.md).

   Erstkopplung (zwei Scans pro Hand):
     Plan: Kamera an (mit Freigabe gibt Safari echte Host-IPs statt mDNS), Angebot erzeugen, QR zeigen.
     Hand: QR scannen, Antwort erzeugen, QR zeigen.  Plan: Antwort scannen → Datenkanal offen.
   Wiederverbinden ohne Scan („Reserve“):
     Steht der Kanal, schickt die Hand ihre nächsten ICE-Zugangsdaten und ihren Fingerabdruck. Der
     Plan baut damit eine zweite, wartende Verbindung und schickt deren Angebot zurück. Reisst die
     Hauptverbindung (oder lädt die Hand neu), baut die Hand mit demselben Zertifikat (IndexedDB)
     eine neue Verbindung zum gespeicherten Angebot. Der Plan lernt ihre Adresse aus den
     Prüfpaketen (peer-reflexive) und macht die Reserve zur Hauptverbindung.
   Bedingung: Das Plan-Fenster bleibt offen und wach. Lädt der Plan neu, müssen alle neu koppeln.

   Beide Seiten erfüllen die Transport-Schnittstelle (senden, empfangen, verbunden) aus transport.js
   und haben dazu Funktionen für den Kopplungsdialog. Im Kanal wandern
     { t: 'ping' | 'pong' }                      Lebenszeichen, jede Sekunde vom Plan
     { t: 'res-zugang' | 'res-angebot' }         Reserve aushandeln
     { t: 'app', n }                             Nachricht der Sitzung (absicht, hallo, zustand)
   Platz = Skipper + 1. Der Plan setzt bei jeder Absicht von = Platz − 1: Eine Hand spricht nur für
   ihren eigenen Skipper. */
(function (OS) {
  'use strict';

  const SDP = window.SDP;
  const KONFIG = { iceServers: [], bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' };
  const jetzt = () => performance.now();

  function sammeln(pc, ms) {
    return new Promise(fertig => {
      if (pc.iceGatheringState === 'complete') return fertig('complete');
      const t = setTimeout(() => fertig('timeout'), ms || 3000);
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') { clearTimeout(t); fertig('complete'); }
      });
    });
  }
  function lesenSicher(e) { try { return JSON.parse(e.data); } catch (_) { return null; } }
  function schick(dc, m) { if (dc && dc.readyState === 'open') { try { dc.send(JSON.stringify(m)); return true; } catch (_) { /* Kanal gerade zu */ } } return false; }
  const protokoll = [];
  function log(text) { protokoll.push(new Date().toTimeString().slice(0, 8) + '  ' + text); if (protokoll.length > 300) protokoll.shift(); }

  /* =========================================================
     PLAN (iPad)
     ========================================================= */
  function plan() {
    const sitzung = SDP.zufall(4);
    const plaetze = new Map();          // nr → { nr, haupt, reserve, zugang, letzte, getrenntSeit }
    const hoerer = [], statusHoerer = [];
    const melde = () => statusHoerer.forEach(fn => fn());
    log('Plan gestartet, Sitzung ' + sitzung);

    function verbindung(p, istReserve) {
      const pc = new RTCPeerConnection(KONFIG);
      const dc = pc.createDataChannel('os', { negotiated: true, id: 0 });
      const v = { pc, dc, reserve: !!istReserve };
      const name = () => 'Platz ' + p.nr + (v === p.haupt ? ' Haupt' : v === p.reserve ? ' Reserve' : ' alt');
      pc.onconnectionstatechange = () => {
        log(name() + ': ' + pc.connectionState);
        if (v === p.haupt && (pc.connectionState === 'failed' || pc.connectionState === 'disconnected')) getrennt(p);
        if (v === p.reserve && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) { p.reserve = null; if (p.zugang) reserveBauen(p); }
        melde();
      };
      dc.onopen = () => {
        log(name() + ': Kanal offen');
        if (v === p.reserve) befoerdern(p, v); else p.getrenntSeit = null;
        p.letzte = jetzt(); melde();
      };
      dc.onclose = () => { if (v === p.haupt) { getrennt(p); melde(); } };
      dc.onmessage = e => {
        const m = lesenSicher(e); if (!m) return;
        p.letzte = jetzt();
        if (m.t === 'ping') schick(dc, { t: 'pong' });
        else if (m.t === 'res-zugang') { p.zugang = { ufrag: m.ufrag, pwd: m.pwd, fp: m.fp }; if (p.reserve) { try { p.reserve.pc.close(); } catch (_) { /* schon zu */ } p.reserve = null; } reserveBauen(p); }
        else if (m.t === 'app' && m.n) {
          const n = m.n;
          if (n.art === 'absicht' && n.aktion) n.aktion.von = p.nr - 1;   // eine Hand spricht nur für ihren Skipper
          hoerer.forEach(fn => fn(n));
        }
      };
      return v;
    }
    function getrennt(p) { if (!p.getrenntSeit) { p.getrenntSeit = jetzt(); log('Platz ' + p.nr + ': getrennt, Reserve ' + (p.reserve ? 'wartet' : 'fehlt')); } }
    function befoerdern(p, v) {
      const alt = p.haupt;
      p.haupt = v; p.reserve = null; p.getrenntSeit = null;
      if (alt) { try { alt.pc.close(); } catch (_) { /* schon zu */ } }
      log('Platz ' + p.nr + ': über Reserve wieder verbunden');
    }
    async function reserveBauen(p) {
      const v = verbindung(p, true);
      p.reserve = v;
      await v.pc.setLocalDescription(await v.pc.createOffer());
      await sammeln(v.pc);
      // Antwort der Hand selbst bauen: ihre angekündigten Zugangsdaten, keine Kandidaten.
      await v.pc.setRemoteDescription({ type: 'answer', sdp: SDP.bauen({ ufrag: p.zugang.ufrag, pwd: p.zugang.pwd, fp: p.zugang.fp, kand: [] }, 'active') });
      const code = SDP.packen(v.pc.localDescription.sdp, 'r', sitzung, p.nr);
      if (schick(p.haupt && p.haupt.dc, { t: 'res-angebot', code })) log('Platz ' + p.nr + ': Reserve wartet');
    }

    /* Kopplung: Angebot für Skipper i (Platz i + 1). Liefert den Code für den QR. */
    async function angebot(i) {
      const nr = i + 1, alt = plaetze.get(nr);
      if (alt) [alt.haupt, alt.reserve].forEach(v => { if (v) { try { v.pc.close(); } catch (_) { /* schon zu */ } } });
      const p = { nr, haupt: null, reserve: null, zugang: null, letzte: 0, getrenntSeit: null };
      plaetze.set(nr, p);
      const v = verbindung(p);
      await v.pc.setLocalDescription(await v.pc.createOffer());
      await sammeln(v.pc);
      p.haupt = v;
      melde();
      return SDP.packen(v.pc.localDescription.sdp, 'o', sitzung, nr);
    }
    /* Kopplung: Antwort-Code der Hand übernehmen. Liefert den Skipper-Index oder wirft. */
    async function antwort(code) {
      const f = SDP.lesen(code);
      if (f.art !== 'a') throw new Error('Das ist kein Antwort-Code.');
      if (f.sitzung !== sitzung) throw new Error('Der Code gehört zu einer anderen Kopplung.');
      const p = plaetze.get(f.platz);
      if (!p || !p.haupt) throw new Error('Unbekannter Platz ' + f.platz + '.');
      if (p.haupt.pc.remoteDescription) return f.platz - 1;
      await p.haupt.pc.setRemoteDescription({ type: 'answer', sdp: SDP.bauen(f, 'active') });
      melde();
      return f.platz - 1;
    }
    function zustand(i) {
      const p = plaetze.get(i + 1);
      if (!p || !p.haupt) return 'frei';
      const offen = p.haupt.dc.readyState === 'open';
      if (offen && jetzt() - p.letzte < 4000) return 'verbunden';
      if (!p.haupt.pc.remoteDescription) return 'koppelt';
      return 'getrennt';
    }
    function trennen(i) {
      const p = plaetze.get(i + 1); if (!p) return;
      [p.haupt, p.reserve].forEach(v => { if (v) { try { v.pc.close(); } catch (_) { /* schon zu */ } } });
      plaetze.delete(i + 1); melde();
    }

    setInterval(() => { plaetze.forEach(p => schick(p.haupt && p.haupt.dc, { t: 'ping' })); melde(); }, 1000);

    return {
      name: 'webrtc-plan', sitzung,
      senden(n) { plaetze.forEach(p => schick(p.haupt && p.haupt.dc, { t: 'app', n })); },
      empfangen(fn) { hoerer.push(fn); },
      angebot, antwort, zustand, trennen,
      irgendwer: () => [...plaetze.keys()].some(nr => zustand(nr - 1) !== 'frei'),
      beiStatus(fn) { statusHoerer.push(fn); },
      protokoll
    };
  }

  /* =========================================================
     HAND (iPhone)
     ========================================================= */
  function hand(opt) {
    opt = opt || {};
    const KEY = 'ostsee-segeln.hand' + (opt.id || '');
    const h = { sitzung: null, platz: null, haupt: null, reserve: null, naechsterZugang: null, zertifikat: null, zertGeladen: false, verbindet: false, getrenntSeit: null, letzte: 0 };
    const hoerer = [], verbundenHoerer = [], statusHoerer = [];
    const warteschlange = [];
    const melde = () => statusHoerer.forEach(fn => fn());

    function idb(art, wert) {
      return new Promise((ok, nein) => {
        const r = indexedDB.open('ostsee-segeln', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('k');
        r.onerror = () => nein(r.error);
        r.onsuccess = () => {
          const tx = r.result.transaction('k', art === 'lesen' ? 'readonly' : 'readwrite'), s = tx.objectStore('k');
          let q;
          try { q = art === 'lesen' ? s.get('zertifikat' + (opt.id || '')) : s.put(wert, 'zertifikat' + (opt.id || '')); } catch (e) { return nein(e); }
          q.onsuccess = () => ok(q.result); q.onerror = () => nein(q.error);
        };
      });
    }
    async function zertifikatLaden() {
      let c = null;
      try { c = await idb('lesen'); } catch (e) { log('IndexedDB: ' + e.message); }
      if (c && c.expires > Date.now() + 86400000) { h.zertGeladen = true; return c; }
      c = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' });
      try { await idb('schreiben', c); } catch (e) { log('Zertifikat nicht speicherbar: ' + e.name); }
      return c;
    }
    function speichern() { try { localStorage.setItem(KEY, JSON.stringify({ sitzung: h.sitzung, platz: h.platz, reserve: h.reserve })); } catch (_) { /* privat */ } }

    function verbindung() {
      const pc = new RTCPeerConnection(Object.assign({ certificates: [h.zertifikat] }, KONFIG));
      const dc = pc.createDataChannel('os', { negotiated: true, id: 0 });
      const v = { pc, dc, start: jetzt() };
      pc.onconnectionstatechange = () => {
        if (v !== h.haupt) return;
        log('Verbindung ' + pc.connectionState);
        if (pc.connectionState === 'failed') wiederverbinden('failed');
        if (pc.connectionState === 'disconnected') setTimeout(() => { if (v === h.haupt && pc.connectionState === 'disconnected') wiederverbinden('3 s disconnected'); }, 3000);
        melde();
      };
      dc.onopen = () => {
        if (v !== h.haupt) return;
        log('Kanal offen nach ' + Math.round(jetzt() - v.start) + ' ms' + (h.getrenntSeit ? ', Unterbruch ' + Math.round(jetzt() - h.getrenntSeit) + ' ms' : ''));
        h.letzte = jetzt(); h.getrenntSeit = null; h.verbindet = false;
        // Zugangsdaten für die nächste Reserve ankündigen
        const fp = SDP.zeile(pc.localDescription.sdp, 'fingerprint').split(' ')[1];
        h.naechsterZugang = { ufrag: SDP.zufall(8), pwd: SDP.zufall(24) };
        schick(dc, { t: 'res-zugang', ufrag: h.naechsterZugang.ufrag, pwd: h.naechsterZugang.pwd, fp });
        while (warteschlange.length) schick(dc, { t: 'app', n: warteschlange.shift() });
        verbundenHoerer.forEach(fn => fn());
        melde();
      };
      dc.onclose = () => { if (v === h.haupt) wiederverbinden('Kanal zu'); };
      dc.onmessage = e => {
        const m = lesenSicher(e); if (!m) return;
        h.letzte = jetzt();
        if (m.t === 'ping') schick(dc, { t: 'pong' });
        else if (m.t === 'res-angebot') { h.reserve = Object.assign({}, h.naechsterZugang, { code: m.code }); speichern(); }
        else if (m.t === 'app' && m.n) hoerer.forEach(fn => fn(m.n));
      };
      return v;
    }

    async function wiederverbinden(grund) {
      if (h.verbindet) return;
      if (!h.getrenntSeit) h.getrenntSeit = jetzt();
      if (!h.reserve) { log('Getrennt (' + grund + '), keine Reserve: neu koppeln'); melde(); return; }
      h.verbindet = true; melde();
      log('Verbinde über Reserve neu (' + grund + ')');
      const r = h.reserve;
      h.reserve = null; speichern();      // jede Reserve nur einmal
      const alt = h.haupt, v = verbindung();
      h.haupt = v;
      if (alt) { try { alt.pc.close(); } catch (_) { /* schon zu */ } }
      try {
        const f = SDP.lesen(r.code);
        await v.pc.setRemoteDescription({ type: 'offer', sdp: SDP.bauen(f, 'actpass') });
        const a = await v.pc.createAnswer();
        await v.pc.setLocalDescription({ type: 'answer', sdp: SDP.zugangErsetzen(a.sdp, r.ufrag, r.pwd) });
      } catch (e) { log('Reserve fehlgeschlagen: ' + e.name + ' ' + e.message); h.verbindet = false; melde(); return; }
      setTimeout(() => { if (v === h.haupt && v.dc.readyState !== 'open') { log('Reserve greift nach 10 s nicht'); h.verbindet = false; melde(); } }, 10000);
    }

    /* Kopplung: Angebots-Code des Plans übernehmen. Liefert den Antwort-Code für den QR. */
    async function angebot(code) {
      await bereit;
      const f = SDP.lesen(code);
      if (f.art !== 'o') throw new Error('Das ist kein Angebots-Code vom iPad.');
      if (h.haupt) { try { h.haupt.pc.close(); } catch (_) { /* schon zu */ } }
      h.sitzung = f.sitzung; h.platz = f.platz; h.reserve = null; h.getrenntSeit = null; h.verbindet = false; speichern();
      const v = verbindung();
      h.haupt = v;
      await v.pc.setRemoteDescription({ type: 'offer', sdp: SDP.bauen(f, 'actpass') });
      await v.pc.setLocalDescription(await v.pc.createAnswer());
      await sammeln(v.pc);
      melde();
      return SDP.packen(v.pc.localDescription.sdp, 'a', h.sitzung, h.platz);
    }
    function zustand() {
      const offen = h.haupt && h.haupt.dc.readyState === 'open';
      if (offen && jetzt() - h.letzte < 4000) return 'verbunden';
      if (h.verbindet) return 'verbindet';
      if (h.getrenntSeit) return h.reserve ? 'getrennt' : 'neu koppeln';
      if (h.haupt) return 'koppelt';
      return 'frei';
    }
    function vergessen() {
      try { localStorage.removeItem(KEY); } catch (_) { /* privat */ }
      if (h.haupt) { try { h.haupt.pc.close(); } catch (_) { /* schon zu */ } }
      Object.assign(h, { sitzung: null, platz: null, haupt: null, reserve: null, getrenntSeit: null, verbindet: false });
      melde();
    }

    // Lebenszeichen überwachen: 4 s still → über die Reserve neu verbinden
    setInterval(() => {
      if (h.haupt && h.haupt.dc.readyState === 'open' && document.visibilityState === 'visible' && h.letzte && jetzt() - h.letzte > 4000) wiederverbinden('stumm');
      melde();
    }, 1000);
    // Nach dem Aufwachen: kommt 1,5 s kein Ping vom Plan, sofort über die Reserve
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      const seit = jetzt(); h.letzte = Math.max(h.letzte, seit);
      setTimeout(() => { if (document.visibilityState === 'visible' && !h.verbindet && h.letzte <= seit && h.reserve) wiederverbinden('nach Aufwachen stumm'); }, 1500);
    });

    const bereit = zertifikatLaden().then(c => {
      h.zertifikat = c;
      // Gespeicherte Kopplung? Dann ohne Scan über die Reserve verbinden.
      let alt = null; try { alt = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { /* kaputt */ }
      if (alt) { h.sitzung = alt.sitzung; h.platz = alt.platz; }
      if (alt && alt.reserve && h.zertGeladen) { h.reserve = alt.reserve; wiederverbinden('nach Neuladen'); }
      melde();
    });

    return {
      name: 'webrtc-hand',
      senden(n) {
        if (!schick(h.haupt && h.haupt.dc, { t: 'app', n })) { if (n.art === 'absicht') { warteschlange.push(n); if (warteschlange.length > 20) warteschlange.shift(); } }
      },
      empfangen(fn) { hoerer.push(fn); },
      verbunden(fn) { verbundenHoerer.push(fn); },
      angebot, zustand, vergessen,
      // Test: Abbruch simulieren (Verbindung hart schliessen, dann über die Reserve neu)
      abbruch() { if (h.haupt) { try { h.haupt.pc.close(); } catch (_) { /* schon zu */ } } wiederverbinden('simuliert'); },
      skipper: () => (h.platz ? h.platz - 1 : null),
      gekoppelt: () => !!h.sitzung,
      beiStatus(fn) { statusHoerer.push(fn); },
      bereit, protokoll
    };
  }

  /* Mehrere Transporte gleichzeitig (Plan: Tabs per BroadcastChannel und Handys per WebRTC). */
  function mehrere(liste) {
    return {
      name: liste.map(t => t.name).join('+'),
      senden(n) { liste.forEach(t => t.senden(n)); },
      empfangen(fn) { liste.forEach(t => t.empfangen(fn)); },
      verbunden(fn) { liste.forEach(t => { if (t.verbunden) t.verbunden(fn); }); }
    };
  }

  OS.transport = Object.assign(OS.transport || {}, { webrtcPlan: plan, webrtcHand: hand, mehrere });
})(window.OS = window.OS || {});
