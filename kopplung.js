/* Ostsee-Segeln · Kopplungsdialog für die WebRTC-Verbindung (QR zeigen und scannen)

   Plan (iPad): Dialog „Handys koppeln“ über dem Plan. Pro Skipper: Angebot als QR zeigen, mit der
   Frontkamera die Antwort des iPhones scannen. Fallback: Code einfügen.
   Hand (iPhone): Ansicht „Mit dem iPad koppeln“: Angebot mit der Rückkamera scannen, Antwort als QR
   zeigen. Ist die Kopplung gespeichert, verbindet die Hand nach Abbruch oder Neuladen ohne Scan.

   Testschalter: ?pendel lässt die Codes zwischen Tabs desselben Browsers wandern (ohne Kamera),
   ?ohnekamera zeigt nur QR und Eingabefeld.
   Gestaltung: funktionale Rohfassung, Feinschliff durch IMPECCABLE (Klassen .kopplung*). */
(function (OS) {
  'use strict';

  const q = new URLSearchParams(location.search);
  const OHNE_KAMERA = q.has('ohnekamera') || q.has('pendel');
  const PENDEL = q.has('pendel') && 'BroadcastChannel' in window ? new BroadcastChannel('ostsee-pendel') : null;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  /* ---------- QR zeichnen ---------- */
  function qrCanvas(code) {
    const qr = window.qrcode(0, 'M');
    qr.addData(code); qr.make();
    const n = qr.getModuleCount(), zelle = 6, rand = 4;
    const c = document.createElement('canvas');
    c.width = c.height = (n + 2 * rand) * zelle;
    c.className = 'kopplung-qr';
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + rand) * zelle, (y + rand) * zelle, zelle, zelle);
    return c;
  }

  /* ---------- Kamera + QR-Leser ---------- */
  function kamera(video, richtung, beiCode) {
    const k = { strom: null, aus: false, zuletzt: '' };
    k.start = async () => {
      if (OHNE_KAMERA || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
      try {
        k.strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: richtung, width: { ideal: 1280 } }, audio: false });
      } catch (e) { return false; }
      video.srcObject = k.strom; video.hidden = false;
      await video.play().catch(() => {});
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      const lesen = () => {
        if (k.aus) return;
        if (video.videoWidth) {
          const b = Math.min(800, video.videoWidth), h = Math.round(video.videoHeight * b / video.videoWidth);
          c.width = b; c.height = h; g.drawImage(video, 0, 0, b, h);
          const r = window.jsQR(g.getImageData(0, 0, b, h).data, b, h, { inversionAttempts: 'dontInvert' });
          if (r && r.data && r.data !== k.zuletzt && r.data.startsWith('S1~')) { k.zuletzt = r.data; beiCode(r.data); }
        }
        setTimeout(lesen, 120);
      };
      lesen();
      return true;
    };
    k.stopp = () => { k.aus = true; if (k.strom) k.strom.getTracks().forEach(t => t.stop()); k.strom = null; video.srcObject = null; video.hidden = true; };
    return k;
  }

  /* Bildschirm wach halten (Plan muss offen und wach bleiben) */
  let wachSperre = null;
  async function wachHalten() {
    if (wachSperre || !('wakeLock' in navigator)) return;
    try { wachSperre = await navigator.wakeLock.request('screen'); wachSperre.addEventListener('release', () => { wachSperre = null; }); } catch (_) { /* nicht erlaubt */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && planAktiv) wachHalten(); });
  let planAktiv = false;

  /* =========================================================
     PLAN: Dialog „Handys koppeln“
     ========================================================= */
  function plan(behaelter, t, namen) {
    const el = document.createElement('section');
    el.className = 'kopplung';
    el.hidden = true;
    el.setAttribute('aria-label', 'Handys koppeln');
    behaelter.appendChild(el);
    let laeuft = null;        // { i, code, kamera }
    let fehler = '';

    const STATUS = { frei: 'nicht gekoppelt', koppelt: 'wartet auf Antwort', verbunden: 'verbunden', getrennt: 'getrennt (verbindet neu, sobald das Handy wieder da ist)' };
    function zeichnen() {
      if (el.hidden) return;
      const n = namen();
      const zeilen = n.map((name, i) => {
        const z = t.zustand(i);
        return `<li class="kopplung-zeile" data-zustand="${z}"><b>${esc(name)}</b><span>${STATUS[z] || z}</span>
          ${(z === 'frei' || z === 'getrennt') && !t.nativ ? `<button type="button" class="knopf knopf-gelb" data-koppeln="${i}">${z === 'frei' ? 'Koppeln' : 'Neu koppeln'}</button>` : ''}
          ${(z === 'frei' || z === 'getrennt') && t.nativ && t.qr ? `<button type="button" class="knopf knopf-hell" data-koppeln="${i}">Mit QR-Code</button>` : ''}
          ${z !== 'frei' ? `<button type="button" class="knopf knopf-hell" data-trennen="${i}">Trennen</button>` : ''}</li>`;
      }).join('');
      const bereich = el.querySelector('.kopplung-ablauf');
      const offen = bereich && laeuft;
      el.querySelector('.kopplung-liste').innerHTML = zeilen;
      if (!offen) el.querySelector('.kopplung-ablauf').innerHTML = '';
      el.querySelector('.kopplung-fehler').textContent = fehler;
    }
    el.innerHTML = `<div class="kopplung-blatt">
        <div class="kopplung-kopf"><h2>Handys koppeln</h2><button type="button" class="knopf knopf-hell" data-zu>Fertig</button></div>
        ${t.nativ ? `<p class="kopplung-hinweis">Die iPhones verbinden sich direkt mit diesem iPad, ohne WLAN-Netz und ohne Hotspot. Auf jedem iPhone die App <b>Ostsee-Segeln</b> öffnen, <b>Verbinden</b> tippen und den eigenen Namen wählen. Bluetooth und WLAN müssen eingeschaltet sein, Flugmodus ist erlaubt. Gesperrte iPhones verbinden sich von selbst wieder.</p>${t.qr ? '<p class="kopplung-hinweis">Ein iPhone ohne App koppelt ihr wie bisher mit <b>Mit QR-Code</b> (nur im gleichen WLAN).</p>' : ''}` : `<p class="kopplung-hinweis">Auf jedem iPhone die Spieladresse mit <b>?hand</b> am Ende öffnen (am besten vom Home-Bildschirm). Dann hier beim Namen <b>Koppeln</b> tippen und auf dem iPhone <b>Code scannen</b>. Das iPad muss danach wach und diese Seite offen bleiben.</p>`}
        <ul class="kopplung-liste"></ul>
        <div class="kopplung-ablauf"></div>
        <p class="kopplung-fehler" role="alert"></p>
      </div>`;

    async function koppeln(i) {
      abbrechen();
      fehler = '';
      const ablauf = el.querySelector('.kopplung-ablauf');
      ablauf.innerHTML = `<div class="kopplung-schritt"><p><b>1.</b> Zeig diesen Code dem iPhone von ${esc(namen()[i])}.</p><div class="kopplung-qr-platz">Code wird erzeugt …</div></div>
        <div class="kopplung-schritt"><p><b>2.</b> Halte dann den Code vom iPhone vor die Kamera dieses iPads.</p><video class="kopplung-video" playsinline muted hidden></video>
        <details class="kopplung-hand"><summary>Ohne Kamera: Code einfügen</summary><textarea rows="3" placeholder="S1~a~…"></textarea><button type="button" class="knopf knopf-hell" data-einfuegen>Übernehmen</button></details></div>`;
      const video = ablauf.querySelector('video');
      const k = kamera(video, 'user', code => antwort(code));
      laeuft = { i, kamera: k };
      // Kamera zuerst: mit Kamerafreigabe gibt Safari echte Host-IPs statt mDNS-Namen heraus.
      await k.start();
      let code;
      try { code = await t.angebot(i); } catch (e) { fehler = 'Angebot fehlgeschlagen: ' + e.message; zeichnen(); return; }
      if (!laeuft || laeuft.i !== i) return;
      laeuft.code = code;
      const platz = ablauf.querySelector('.kopplung-qr-platz');
      platz.innerHTML = ''; platz.appendChild(qrCanvas(code));
      const text = document.createElement('code'); text.className = 'kopplung-code'; text.textContent = code; platz.appendChild(text);
      if (PENDEL) PENDEL.postMessage(code);
      planAktiv = true; wachHalten();
      zeichnen();
    }
    async function antwort(code) {
      try { await t.antwort(code.trim()); fehler = ''; abbrechen(); }
      catch (e) { fehler = e.message; }
      zeichnen();
    }
    function abbrechen() { if (laeuft && laeuft.kamera) laeuft.kamera.stopp(); laeuft = null; const a = el.querySelector('.kopplung-ablauf'); if (a) a.innerHTML = ''; }

    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.koppeln != null) koppeln(+b.dataset.koppeln);
      else if (b.dataset.trennen != null) { t.trennen(+b.dataset.trennen); if (laeuft && laeuft.i === +b.dataset.trennen) abbrechen(); zeichnen(); }
      else if (b.hasAttribute('data-einfuegen')) antwort(el.querySelector('textarea').value);
      else if (b.hasAttribute('data-zu')) schliessen();
    });
    if (PENDEL) PENDEL.addEventListener('message', e => { if (laeuft && String(e.data).split('~')[1] === 'a') antwort(e.data); });
    t.beiStatus(() => { zeichnen(); if (laeuft && t.zustand(laeuft.i) === 'verbunden') { abbrechen(); zeichnen(); } });

    function oeffnen() { el.hidden = false; zeichnen(); }
    function schliessen() { abbrechen(); el.hidden = true; }
    return { oeffnen, schliessen, offen: () => !el.hidden };
  }

  /* =========================================================
     HAND: „Mit dem iPad koppeln“
     ========================================================= */
  function hand(el, t, zeichneSpiel) {
    let laeuft = null, antwortCode = null, fehler = '';
    // In der App erlaubt iOS den Bewegungssensor ohne Rückfrage beim ersten Tippen (SpielController), der Knopf entfällt
    const bewegungKnopf = () => !t.nativ && !!(OS.bewegungNoetig && OS.bewegungNoetig());
    const STATUS = { verbunden: '', verbindet: 'Verbindung unterbrochen, verbinde neu …', getrennt: 'Verbindung unterbrochen, warte auf das iPad …', 'neu koppeln': 'Verbindung verloren. Bitte neu koppeln.', koppelt: 'Kopplung läuft …', frei: '' };

    function ansicht() {
      return `<div class="kopplung-hand-ansicht">
        <div class="lb-kopf"><span class="wer"><b>Ostsee-Segeln</b> · Handy</span></div>
        <section class="steuerstand"><h2>Mit dem iPad koppeln</h2>
          <p class="zeile">${antwortCode ? '3. Zeig diesen Code jetzt der Kamera des iPads.' : '1. Auf dem iPad „Handys koppeln“ öffnen und bei deinem Namen „Koppeln“ tippen. 2. Hier „Code scannen“ tippen und das iPhone auf den Code des iPads richten.'}</p>
          <div class="kopplung-qr-platz"></div>
          <video class="kopplung-video" playsinline muted hidden></video>
          <details class="kopplung-hand"><summary>Ohne Kamera: Code einfügen</summary><textarea rows="3" placeholder="S1~o~…"></textarea><button type="button" class="knopf knopf-hell" data-einfuegen>Übernehmen</button></details>
          <p class="kopplung-fehler" role="alert">${esc(fehler)}</p>
          <div class="knoepfe">${antwortCode ? '<button type="button" class="knopf knopf-hell" data-neu>Nochmal scannen</button>' : '<button type="button" class="knopf knopf-gelb" data-scannen>Code scannen</button>'}${t.nativ ? '<button type="button" class="knopf knopf-hell" data-nativ>Zurück zur Direktverbindung</button>' : ''}${bewegungKnopf() ? '<button type="button" class="knopf knopf-gelb" data-aktion="bewegung">Bewegung erlauben</button>' : ''}</div>
        </section></div>`;
    }
    let letzterZ = null;
    /* immer = true: ein neuer Spielstand ist da. Sonst nur bei geändertem Verbindungszustand zeichnen. */
    /* Spiel zeigen; bei Unterbruch ein Hinweis oben */
    function spielZeigen(hinweis) {
      if (laeuft) { laeuft.stopp(); laeuft = null; }
      antwortCode = null;
      zeichneSpiel();
      let band = el.querySelector('.kopplung-band');
      if (hinweis) { if (!band) { band = document.createElement('div'); band.className = 'kopplung-band'; band.setAttribute('role', 'status'); el.prepend(band); } band.textContent = hinweis; }
      else if (band) band.remove();
    }
    function zeichnen(immer) {
      if (t.nativ && t.modus() === 'nativ') return zeichnenNativ(immer);
      const z = t.zustand();
      if (!immer && z === letzterZ) return;
      letzterZ = z;
      if (z === 'verbunden' || (t.gekoppelt() && z !== 'neu koppeln' && z !== 'frei' && !antwortCode && z !== 'koppelt')) {
        spielZeigen(STATUS[z]);
        return;
      }
      if (el.querySelector('.kopplung-hand-ansicht') && (laeuft || antwortCode)) {
        const f = el.querySelector('.kopplung-fehler'); if (f) f.textContent = fehler;
        return;   // Ansicht steht schon (Kamera läuft oder QR wird gezeigt)
      }
      el.innerHTML = ansicht();
      if (antwortCode) zeigeAntwort();
    }
    /* In der iOS-App: Direktverbindung ohne QR (kern/nativ.js). iPad suchen → verbinden → Namen wählen. */
    const STATUS_NATIV = { verbunden: '', verbindet: 'Verbindung unterbrochen, verbinde neu …', getrennt: 'Verbindung unterbrochen, suche das iPad …' };
    let letzteNativ = '';
    function ansichtNativ(z) {
      const knoepfe = [];
      let text = '', titel = 'Mit dem iPad verbinden';
      if (z === 'waehlen') {
        titel = 'Wer bist du?';
        const namen = t.namen(), belegt = t.belegt();
        text = namen.length ? 'Tippe auf deinen Namen. Das iPad merkt sich, welches iPhone zu wem gehört. Wählst du einen belegten Namen, gibt das andere iPhone ihn ab.' : 'Verbunden. Sobald auf dem iPad die Partie läuft, wählst du hier deinen Namen.';
        namen.forEach((n, i) => knoepfe.push(`<button type="button" class="knopf ${belegt.includes(i) ? 'knopf-hell' : 'knopf-gelb'}" data-waehle="${i}">${esc(n)}${belegt.includes(i) ? ' · belegt' : ''}</button>`));
      } else if (z === 'verbunden') {
        // Gemerkter Skipper, aber auf dem iPad läuft (noch) keine Partie
        const ipad = (t.ipads().find(p => p.bekannt) || {}).name;
        titel = 'Verbunden' + (ipad ? ' mit ' + esc(ipad) : '');
        text = 'Warte auf das iPad. Sobald dort die Partie läuft, erscheint hier dein Logbuch.';
      } else if (z === 'koppelt' || z === 'verbindet') {
        const ipad = (t.ipads().find(p => p.bekannt) || {}).name;
        text = 'Verbinde mit ' + (ipad ? esc(ipad) : 'dem iPad') + ' … Auf dem iPad muss die App offen sein.';
      } else {
        const ipads = t.ipads();
        text = ipads.length ? 'iPad gefunden. Tippe auf Verbinden.'
          : 'Suche das iPad … Auf dem iPad die App Ostsee-Segeln öffnen. Bluetooth und WLAN eingeschaltet lassen, ein Netz braucht es nicht.';
        ipads.forEach(p => knoepfe.push(`<button type="button" class="knopf knopf-gelb" data-verbinden="${esc(p.peer)}">Verbinden mit ${esc(p.name)}</button>`));
      }
      // Gemerkt ist ein iPad, das nicht antwortet? Hier kommt man raus, ohne die App zu löschen.
      if (z !== 'waehlen' && t.skipper() != null) knoepfe.push('<button type="button" class="knopf knopf-hell" data-vergessen>Anderes iPad wählen</button>');
      if (z !== 'waehlen' && t.qr) knoepfe.push('<button type="button" class="knopf knopf-hell" data-qr>iPad ohne App: mit QR-Code koppeln</button>');
      if (bewegungKnopf()) knoepfe.push('<button type="button" class="knopf knopf-gelb" data-aktion="bewegung">Bewegung erlauben</button>');
      return `<div class="kopplung-hand-ansicht" data-nativ-zustand="${z}">
        <div class="lb-kopf"><span class="wer"><b>Ostsee-Segeln</b> · Handy</span></div>
        <section class="steuerstand"><h2>${titel}</h2>
          <p class="zeile">${text}</p>
          <p class="kopplung-fehler" role="alert">${esc(fehler)}</p>
          <div class="knoepfe">${knoepfe.join('')}</div>
        </section></div>`;
    }
    function zeichnenNativ(immer) {
      const z = t.zustand();
      // Band über dem Logbuch nur, wenn es eins gibt. Nach dem Start ohne Spielstand: Verbinden-Ansicht statt leerem Bild.
      if (t.skipper() != null && STATUS_NATIV[z] != null && t.hatStand()) {
        letzteNativ = '';
        if (!immer && z === letzterZ && !el.querySelector('.kopplung-hand-ansicht')) return;
        letzterZ = z;
        spielZeigen(STATUS_NATIV[z]);
        return;
      }
      const schluessel = [z, JSON.stringify(t.ipads()), t.namen().join('|'), t.belegt().join(), t.skipper(), fehler].join('~');
      if (schluessel === letzteNativ && el.querySelector('.kopplung-hand-ansicht')) return;
      letzteNativ = schluessel; letzterZ = z;
      el.innerHTML = ansichtNativ(z);
    }
    function zeigeAntwort() {
      const platz = el.querySelector('.kopplung-qr-platz');
      platz.innerHTML = ''; platz.appendChild(qrCanvas(antwortCode));
      const text = document.createElement('code'); text.className = 'kopplung-code'; text.textContent = antwortCode; platz.appendChild(text);
    }
    async function angebot(code) {
      try {
        antwortCode = await t.angebot(code.trim()); fehler = '';
        if (laeuft) { laeuft.stopp(); laeuft = null; }
        el.innerHTML = ansicht(); zeigeAntwort();
        if (PENDEL) PENDEL.postMessage(antwortCode);
      } catch (e) { fehler = e.message; zeichnen(true); }
    }
    async function scannen() {
      fehler = '';
      el.innerHTML = ansicht();
      const video = el.querySelector('video');
      laeuft = kamera(video, 'environment', code => angebot(code));
      const ok = await laeuft.start();
      if (!ok) { laeuft = null; el.querySelector('.kopplung-hand').open = true; }
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !el.querySelector('.kopplung-hand-ansicht')) return;
      if (b.hasAttribute('data-scannen')) scannen();
      else if (b.hasAttribute('data-neu')) { antwortCode = null; scannen(); }
      else if (b.hasAttribute('data-einfuegen')) angebot(el.querySelector('textarea').value);
      else if (b.dataset.verbinden != null) t.verbindenMit(b.dataset.verbinden);
      else if (b.dataset.vergessen != null) t.vergessen();
      else if (b.dataset.waehle != null) t.waehle(+b.dataset.waehle);
      else if (b.hasAttribute('data-qr')) { t.modus('rtc'); letzterZ = null; zeichnen(true); }
      else if (b.hasAttribute('data-nativ')) { if (laeuft) { laeuft.stopp(); laeuft = null; } antwortCode = null; t.modus('nativ'); letzteNativ = ''; zeichnen(true); }
    });
    if (PENDEL) PENDEL.addEventListener('message', e => { if (!antwortCode && t.zustand() !== 'verbunden' && String(e.data).split('~')[1] === 'o') angebot(e.data); });
    t.beiStatus(() => zeichnen());
    return { zeichnen };
  }

  OS.kopplung = { plan, hand };
})(window.OS = window.OS || {});
