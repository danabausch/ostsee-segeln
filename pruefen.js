/* Ostsee-Segeln · Prüfansicht für Dan (nur mit ?pruefen)

   Legt das Raster mit Feldtypen, Hafenfeldern, Hafennamen und den
   vorgeschlagenen Sturm- und Ortsgebieten über das Planbild. Tippen auf ein
   Feld zeigt Zeile, Spalte und alles, was die App über das Feld weiss.
   Gedacht für das iPad: index.html?geraet=ipad&pruefen */
(function (OS) {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (!q.has('pruefen')) return;

  const G = OS.regeln, B = G.B, R = G.R, C = G.C;
  const TYP = {
    '.': 'Wasser', '~': 'Untiefe', '#': 'Land', H: 'Hafen', R: 'Rotes Wartefeld', F: 'Schwierige Durchfahrt', T: 'Verkehrstrennungsgebiet'
  };
  const GEBIET_FARBE = { 'kieler-bucht': '#F81B50', fehmarnbelt: '#FF8A00', kattegat: '#2C2CA0', 'mittlere-ostsee': '#0FB5AE', belte: '#9B5DE5', oeresund: '#F2B705' };
  const sturmListe = (r, c) => (window.sturmgebieteVon ? window.sturmgebieteVon(r, c) : []).filter(g => !nurSturm || g.id === nurSturm);
  let nurSturm = null;   // id eines einzelnen Sturmgebiets, oder null für alle
  // Dans Angaben „dieses Feld ist …“: lokal gemerkt und an den Mac geschickt (POST /feldtyp)
  const MERK = 'ostsee-pruefen-feldtypen';
  const angaben = (() => { try { return JSON.parse(localStorage.getItem(MERK)) || {}; } catch (_) { return {}; } })();
  const WAHL = [['#', 'Land'], ['.', 'Wasser'], ['~', 'Untiefe'], ['H', 'Hafen'], ['R', 'Wartefeld'], ['F', 'Durchfahrt'], ['T', 'Verkehrstrennung'], ['Z', 'Sperrzone'], ['S', 'Spezialfeld']];
  // Sperrzone (gelb umrandetes Wasser): aus sonderfelder.js oder von Dan so bestimmt
  const sperrzone = (r, c) => { const a = angaben[r + ',' + c], sf = G.SF && G.SF(); return (!!a && a.soll === 'Z') || !!(sf && sf.zone(r, c)); };
  // Spezialfeld: von Dan so markiert oder mit Kommentar versehen
  // Kommentar noch offen? Erledigt erst, wenn Grafik und Spiel umgesetzt sind (pruef-erledigt.js) und der Text gleich blieb
  const kommentarOffen = (r, c) => { const a = angaben[r + ',' + c]; if (!a || !a.kommentar) return false;
    const st = (window.KOMMENTARE_STAND || {})[r + ',' + c]; return !(st && st.grafik && st.spiel && st.text === a.kommentar); };
  const spezial = (r, c) => { const a = angaben[r + ',' + c]; return !!a && (a.soll === 'S' || kommentarOffen(r, c)); };
  function melde(r, c, soll, kommentar) {
    const ist = G.feld(r, c), k = r + ',' + c, alt = angaben[k] || {};
    if (soll == null) soll = alt.soll || null;
    if (kommentar == null) kommentar = alt.kommentar;
    angaben[k] = { soll, kommentar, gesendet: false }; localStorage.setItem(MERK, JSON.stringify(angaben));
    fetch('feldtyp', { method: 'POST', body: JSON.stringify({ r, c, ist, soll, kommentar }) })
      .then(a => { if (a.ok) { angaben[k].gesendet = true; localStorage.setItem(MERK, JSON.stringify(angaben)); } zeichneLeiste(); })
      .catch(() => zeichneLeiste());
    zeichneLeiste(); zeichneEbene();
  }
  // Zugrichtungen: Grundregel „weisse Linie zwischen zwei Feldern = darf gezogen werden“, auch über Ecken.
  // Standard: beide Felder befahrbar. Dan kann pro Feld einzelne Richtungen aus- oder einschalten.
  // Darf man das Feld in Richtung h verlassen? Weisse Linien, Sperrzone (X zu, sonst nur Pfeilachse),
  // Verkehrstrennung (nur längs NO/SW oder quer NW/SO), Dans Spezialfelder.
  // Feld im Verkehrstrennungsgebiet oder direkt daneben (8 Nachbarn)
  const nahVtg = (r, c) => { const sf = G.SF && G.SF(); if (!sf) return false;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (sf.vtg(r + dr, c + dc)) return true; return false; };
  function ausfahrt(r, c, h) {
    // Weisse Linien: im Verkehrstrennungsgebiet und daneben übermalt das Band die Linien → dort nicht anwenden
    if (!nahVtg(r, c) && !nahVtg(r + G.DR[h], c + G.DC[h]) && ((window.RICHTUNGEN_GESPERRT || {})[r + ',' + c] || []).includes(h)) return false;
    const sp = (window.RICHTUNGEN_SPEZIAL || {})[r + ',' + c]; if (sp && !sp.includes(h)) return false;
    const sf = G.SF && G.SF();
    if (sf) {
      const z = sf.zone(r, c); if (z && (z.gesperrt || !z.richtungen.includes(h))) return false;
      // Verkehrstrennung (Dans Logik aus der Kadetrinne, 2026-12-19): innerhalb des Gebiets nur diagonal
      // (längs NO/SW, quer NW/SO); senkrecht/waagrecht nur über den Rand hinaus (ein- und ausfahren).
      // Die angrenzenden Felder sind nach allen Seiten offen. Dazu gelten die Regeln der Anleitung.
      const v = sf.vtg(r, c); if (v && h % 2 === 0 && sf.vtg(r + G.DR[h], c + G.DC[h])) return false;
    }
    return true;
  }
  // Offen, wenn beide Felder befahrbar sind und die Regeln beider Felder den Schritt erlauben (Ein- und Ausfahrt)
  // Anleitung: In eine schwierige Durchfahrt (dunkelblau) läuft man nur über die roten Wartefelder ein;
  // ausgelaufen wird, indem man die Yacht auf ein rotes Feld setzt. Dunkelblau grenzt also nur an
  // Dunkelblau, Rot und Gelb (Hafen in der Durchfahrt), nie direkt an offenes Wasser.
  const durchfahrtOk = (a, b) => (a === 'F') === (b === 'F') || ['F', 'R', 'H'].includes(a === 'F' ? b : a);
  const offenStandard = (r, c, h) => {
    const nr = r + G.DR[h], nc = c + G.DC[h], D = window.RICHTUNGEN_DAN || {};
    if (!G.befahrbar(r, c) || !G.befahrbar(nr, nc)) return false;
    const da = D[r + ',' + c], db = D[nr + ',' + nc];
    if (da || db) return (!da || da.includes(h)) && (!db || db.includes((h + 4) % 8));   // Dans Angabe geht vor
    return durchfahrtOk(G.feld(r, c), G.feld(nr, nc)) && ausfahrt(r, c, h) && ausfahrt(nr, nc, (h + 4) % 8);
  };
  const offen = (r, c, h) => { const a = angaben[r + ',' + c]; return a && a.richtungen ? !!a.richtungen[h] : offenStandard(r, c, h); };
  function schalteRichtung(r, c, h) {
    const k = r + ',' + c, alt = angaben[k] || {}, neu = [0, 1, 2, 3, 4, 5, 6, 7].map(i => offen(r, c, i));
    neu[h] = !neu[h];
    angaben[k] = Object.assign({}, alt, { richtungen: neu, gesendet: false }); localStorage.setItem(MERK, JSON.stringify(angaben));
    fetch('feldtyp', { method: 'POST', body: JSON.stringify({ r, c, ist: G.feld(r, c), soll: alt.soll || null, kommentar: alt.kommentar, richtungen: neu }) })
      .then(x => { if (x.ok) { angaben[k].gesendet = true; localStorage.setItem(MERK, JSON.stringify(angaben)); } zeichneLeiste(); })
      .catch(() => zeichneLeiste());
    zeichneLeiste(); zeichneEbene();
  }
  function richtungsWahl(r, c) {
    if (!schicht.richtungen) return '';
    // 3 × 3: NW N NO / W · O / SW S SO  (Index in KURZ: N=0 NO=1 O=2 SO=3 S=4 SW=5 W=6 NW=7)
    const PFEIL = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'], ORDNUNG = [7, 0, 1, 6, -1, 2, 5, 4, 3];
    const a = angaben[r + ',' + c], eigen = !!(a && a.richtungen);
    return `<div class="pruef-richtungen"><span>Hier darf gezogen werden nach:${eigen ? ' <em>(von dir geändert)</em>' : ''}</span><div class="pruef-rose">${ORDNUNG.map(h => h < 0 ? '<i></i>' :
      `<button type="button" data-richtung="${h}" aria-pressed="${offen(r, c, h)}" aria-label="${G.RICHTUNG[h]}">${PFEIL[h]}</button>`).join('')}</div></div>`;
  }
  let nurTyp = null;     // Feldzeichen eines einzelnen Feldtyps ('#', '~', …), oder null für alle
  const TYP_KLASSE = { '#': 'typ-land', '~': 'typ-untiefe', H: 'typ-hafen', R: 'typ-rot', F: 'typ-f', T: 'typ-t' };
  // Sturmkarte zum Gebiet (Kartentext aus dem Spielkern)
  const sturmKarte = id => { const P = OS.spiel, M = G.STURM_VON_KARTE || {};
    return P && P.WINDKARTEN.find(k => k.sturm && M[k.sturm] === id); };
  const ort = (r, c) => (window.ortsgebietVon ? window.ortsgebietVon(r, c) : null);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  const schicht = { typen: true, haefen: true, sturm: false, orte: false, sonder: q.has('sonder'), raster: true, richtungen: false, kommentare: true, konflikte: false };
  // Orientierung für die Zusammenarbeit mit Dan: h1… von links nach rechts, v1… von unten nach oben.
  // Spalten 0–2 liegen links ausserhalb des Planbilds, darum beginnt h1 bei Spalte 3.
  const H0 = 3, hNr = c => c - H0 + 1, vNr = r => R - r;
  let ebene = null, leiste = null, api = null, gewaehlt = null, masse = null;

  function baue(planEl) {
    document.body.classList.add('pruefen');
    if (!window.RICHTUNGEN_KONFLIKTE) { const sk = document.createElement('script'); sk.src = 'pruef-konflikte.js?v=' + Date.now(); sk.onload = () => zeichneEbene(); document.head.appendChild(sk); }
    if (!window.KOMMENTARE_STAND) { const sk = document.createElement('script'); sk.src = 'pruef-erledigt.js?v=' + Date.now(); sk.onload = () => { zeichneLeiste(); zeichneEbene(); }; document.head.appendChild(sk); }
    if (!window.RICHTUNGEN_GESPERRT) {   // Zugrichtungen aus den weissen Linien nachladen
      const sk = document.createElement('script'); sk.src = 'richtungen.js?v=' + Date.now(); sk.onload = () => zeichneEbene(); document.head.appendChild(sk);
    }
    if (!document.querySelector('link[href="pruefen.css"]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'pruefen.css?v=' + Date.now(); document.head.appendChild(l);
    }
    ebene = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ebene.setAttribute('class', 'pruef-ebene'); ebene.setAttribute('aria-hidden', 'true');
    planEl.appendChild(ebene);
    leiste = document.createElement('div');
    leiste.className = 'pruef-leiste';
    planEl.parentElement.appendChild(leiste);
    leiste.addEventListener('click', klick);
    if (localStorage.getItem('ostsee-pruefen-unten') === '1') document.body.classList.add('pruef-unten');
    if (localStorage.getItem('ostsee-pruefen-plan') === 'neu') { const img = planEl.querySelector('.plan-bild') || document.querySelector('.plan-bild'); if (img) img.src = 'assets/spielplan.svg?v=' + Date.now(); }
    // Ein Knopf blendet die ganze Leiste aus und ein, damit die Karte frei liegt
    const schalter = document.createElement('button');
    schalter.type = 'button'; schalter.className = 'pruef-schalter';
    const setzeSchalter = () => { const zu = leiste.hidden; schalter.textContent = zu ? 'Steuerung einblenden' : 'Steuerung ausblenden'; schalter.setAttribute('aria-expanded', String(!zu)); };
    schalter.addEventListener('click', () => { leiste.hidden = !leiste.hidden; setzeSchalter(); });
    // Der Plan fängt Zeiger-Gesten ab (Verschieben/Zoomen); der Knopf darf sie nicht auslösen
    ['pointerdown', 'touchstart', 'mousedown'].forEach(t => schalter.addEventListener(t, e => e.stopPropagation()));
    planEl.parentElement.appendChild(schalter); setzeSchalter();
    // Felder antippen auch ohne laufende Partie (app.js meldet Tipps nur, wenn ein Spielstand da ist)
    let druck = null;
    planEl.parentElement.addEventListener('pointerdown', e => { druck = e.target.closest('.pruef-leiste, .pruef-schalter') ? null : { x: e.clientX, y: e.clientY }; });
    planEl.parentElement.addEventListener('pointerup', e => {
      const d = druck; druck = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
      const rect = planEl.getBoundingClientRect();
      const c = Math.floor(((e.clientX - rect.left) / rect.width - B.cell.x0) / B.cell.w);
      const r = Math.floor(((e.clientY - rect.top) / rect.height - B.cell.y0) / B.cell.h);
      tippe(r, c);
    });
    zeichneLeiste();
  }

  function klick(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.schicht) { schicht[b.dataset.schicht] = !schicht[b.dataset.schicht]; zeichneLeiste(); zeichneEbene(); }
    else if (b.dataset.zoom) api && api.zoom(+b.dataset.zoom);
    else if (b.dataset.plan) {   // Planbild: Original-Scan oder neu eingefärbter Vektorplan
      const img = document.querySelector('.plan-bild'), neu = !(img && img.src.includes('spielplan.svg'));
      if (img) img.src = 'assets/' + (neu ? 'spielplan.svg' : 'spielplan.jpg') + '?v=' + Date.now();
      localStorage.setItem('ostsee-pruefen-plan', neu ? 'neu' : 'original'); zeichneLeiste();
    }
    else if (b.dataset.lage) { const unten = document.body.classList.toggle('pruef-unten'); localStorage.setItem('ostsee-pruefen-unten', unten ? '1' : '0'); zeichneLeiste(); }
    else if (b.dataset.hafen) { const h = G.hafenNach(b.dataset.hafen); tippe(h.r, h.c); api && api.zeige(h.r, h.c, 3); }
    else if (b.dataset.richtung !== undefined) { if (gewaehlt) schalteRichtung(gewaehlt.r, gewaehlt.c, +b.dataset.richtung); }
    else if (b.dataset.soll !== undefined) { if (gewaehlt) melde(gewaehlt.r, gewaehlt.c, b.dataset.soll); }
    else if (b.dataset.kommentar) { const t = leiste.querySelector('.pruef-kommentar textarea'); if (gewaehlt && t && t.value.trim()) melde(gewaehlt.r, gewaehlt.c, null, t.value.trim()); }
    else if (b.dataset.typ !== undefined) { nurTyp = nurTyp === b.dataset.typ ? null : b.dataset.typ; schicht.typen = true; zeichneLeiste(); zeichneEbene(); }
    else if (b.dataset.nur !== undefined) { nurSturm = b.dataset.nur || null; schicht.sturm = true; zeichneLeiste(); zeichneEbene(); }
    else if (b.dataset.zu) { gewaehlt = null; zeichneLeiste(); zeichneEbene(); }
  }

  function tippe(r, c) {
    if (r < 0 || r >= R || c < 0 || c >= C) return;
    gewaehlt = { r, c };
    if (leiste.hidden) { leiste.hidden = false; const sch = document.querySelector('.pruef-schalter'); if (sch) { sch.textContent = 'Steuerung ausblenden'; sch.setAttribute('aria-expanded', 'true'); } }   // Feldinfo braucht die Leiste
    zeichneLeiste(); zeichneEbene();
  }

  function feldInfo(r, c) {
    const t = G.feld(r, c), h = G.hafenAuf(r, c), s = sturmListe(r, c), o = ort(r, c);
    const zeilen = [[`Feld`, `h${hNr(c)} v${vNr(r)} (r${r} c${c})`], ['Typ', `${TYP[t] || t} (${t})`]];
    if (h) {
      const felder = (G.FELDER_VON_HAFEN[h.n] || []).map(j => `r${(j / C) | 0} c${j % C}`);
      zeilen.push(['Hafen', `${h.n}${h.sicher ? '' : ' · unsicher'}`]);
      zeilen.push(['Region', h.reg]);
      zeilen.push(['Hafenfelder', felder.join(', ')]);
    } else if (t === 'H') zeilen.push(['Hafen', 'gelbes Feld ohne Hafen']);
    zeilen.push([s.length > 1 ? 'Sturmgebiete' : 'Sturmgebiet', s.length ? s.map(g => g.name).join(' + ') : (t === '#' ? '–' : 'keines (nur Nordwest-Sturm)')]);
    const sf = G.SF && G.SF();
    if (sf) {
      const w = sf.rot(r, c), d = sf.durch(r, c), z = sf.zone(r, c), v = sf.vtg(r, c);
      const RN = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
      if (w) zeilen.push(['Sonderfeld', 'Wartefeld ' + w.d.name + ' (Block ' + (w.block + 1) + ')']);
      if (d) zeilen.push(['Sonderfeld', 'Durchfahrt ' + d.name + ' (zählt als 1 Feld)']);
      if (z) zeilen.push(['Sonderfeld', z.zone.name + (z.gesperrt ? ': gesperrt (X)' : ': nur ' + z.richtungen.map(x => RN[x]).join('/'))]);
      if (v) zeilen.push(['Sonderfeld', v.v.name + ': längs ' + v.laengs.map(x => RN[x]).join('/') + ', quer ' + v.quer.map(x => RN[x]).join('/')]);
      const kanten = (sf.D.kanten || []).filter(e => (e.a[0] === r && e.a[1] === c) || (e.b[0] === r && e.b[1] === c));
      if (kanten.length) zeilen.push(['Sperrlinie', [...new Set(kanten.map(e => e.linie))].join(', ') + ' (' + kanten.length + ' Kanten, nur ungerade)']);
    }
    if (o) zeilen.push(['Ortsgebiet', o.name]);
    return zeilen;
  }

  function zeichneLeiste() {
    const unsicher = G.HAFEN.filter(h => !h.sicher);
    const knopf = (k, text) => `<button type="button" data-schicht="${k}" aria-pressed="${schicht[k]}">${text}</button>`;
    const info = gewaehlt ? `<div class="pruef-info"><button type="button" class="pruef-zu" data-zu="1" aria-label="Feldinfo schliessen">×</button>
      <dl>${feldInfo(gewaehlt.r, gewaehlt.c).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
      ${richtungsWahl(gewaehlt.r, gewaehlt.c)}${typWahl(gewaehlt.r, gewaehlt.c)}</div>` : '';
    leiste.innerHTML = `
      <div class="pruef-kopf">
        <strong>Prüfansicht</strong>
        <span class="pruef-gruppe">${knopf('raster', 'Raster h/v')}${knopf('richtungen', 'Richtungen')}${knopf('kommentare', 'Kommentare')}${knopf('konflikte', 'Widersprüche')}${knopf('typen', 'Feldtypen')}${knopf('haefen', 'Häfen')}${window.STURMGEBIETE ? knopf('sturm', 'Sturmgebiete') : ''}${window.ORTSGEBIETE ? knopf('orte', 'Ortsgebiete') : ''}${window.SONDERFELDER ? knopf('sonder', 'Sonderfelder') : ''}</span>
        <span class="pruef-gruppe"><button type="button" data-zoom="-1" aria-label="Verkleinern">−</button><button type="button" data-zoom="1" aria-label="Vergrössern">+</button></span>
        <span class="pruef-gruppe"><button type="button" data-plan="1" aria-pressed="${!!(document.querySelector('.plan-bild') || {}).src && document.querySelector('.plan-bild').src.includes('spielplan.svg')}">Neu eingefärbt</button></span>
        <span class="pruef-gruppe"><button type="button" data-lage="1">${document.body.classList.contains('pruef-unten') ? 'Steuerung nach oben' : 'Steuerung nach unten'}</button></span>
      </div>
      <div class="pruef-kopf pruef-unsicher">Unsicher: ${unsicher.map(h => `<button type="button" data-hafen="${esc(h.n)}">${esc(h.n)}</button>`).join('')}
        <span class="pruef-hinweis">Feld antippen für Details</span></div>
      ${sturmWahl()}
      ${legende()}
      ${info}`;
  }

  function typWahl(r, c) {
    const a = angaben[r + ',' + c], jetzt = G.feld(r, c);
    const typ = a && a.soll ? (WAHL.find(w => w[0] === a.soll) || [0, a.soll])[1] : 'kein Typ';
    const st = (window.KOMMENTARE_STAND || {})[r + ',' + c];
    const umsetzung = a && a.kommentar ? (st && st.text === a.kommentar ? ` · Umsetzung: Grafik ${st.grafik ? '✓' : 'offen'}, Spiel ${st.spiel ? '✓' : 'offen'}` : ' · Umsetzung: offen') : '';
    const stand = a ? `<span class="pruef-gemeldet">Deine Angabe: ${esc(typ)}${a.kommentar ? ' · mit Kommentar' : ''} ${a.gesendet ? '· beim Mac angekommen' : '· noch nicht gesendet'}${umsetzung}</span>` : '';
    return `<div class="pruef-typwahl"><span>Dieses Feld ist:</span>${WAHL.map(([z, n]) =>
      `<button type="button" data-soll="${esc(z)}" aria-pressed="${a ? a.soll === z : false}"${z === jetzt && !a ? ' class="jetzt"' : ''}>${n}</button>`).join('')}${stand}</div>
      <div class="pruef-kommentar"><textarea rows="2" placeholder="Kommentar zu diesem Feld (z. B. Spezialfeld, was gilt hier?)">${esc(a && a.kommentar || '')}</textarea>
      <button type="button" data-kommentar="1">Kommentar senden</button></div>`;
  }

  function sturmWahl() {
    if (!schicht.sturm || !window.STURMGEBIETE) return '';
    const k = nurSturm && sturmKarte(nurSturm);
    return `<div class="pruef-kopf pruef-sturmwahl">Sturmkarte: <button type="button" data-nur="" aria-pressed="${!nurSturm}">Alle</button>${window.STURMGEBIETE.map(g =>
      `<button type="button" data-nur="${g.id}" aria-pressed="${nurSturm === g.id}" style="border-color:${GEBIET_FARBE[g.id]}">${esc(g.name)}</button>`).join('')}</div>` +
      (k ? `<div class="pruef-info pruef-karte"><strong>${esc(k.titel)}</strong><p>${esc(k.text)}</p></div>` : '');
  }

  function legende() {
    const teile = [];
    if (schicht.typen) teile.push(['typ-land', 'Land', null, '#'], ['typ-untiefe', 'Untiefe', null, '~'], ['typ-hafen', 'Hafen', null, 'H'], ['typ-rot', 'Wartefeld', null, 'R'], ['typ-f', 'Durchfahrt', null, 'F'], ['typ-t', 'Verkehrstrennung', null, 'T'], ['typ-wasser-l', 'Wasser', '#1d5fa8', '.'], ['typ-sperr', 'Sperrzone', '#FFD42A', 'Z'], ['typ-spezial', 'Spezialfelder', '#FF00C8', 'S']);
    if (schicht.sturm && window.STURMGEBIETE) window.STURMGEBIETE.filter(g => !nurSturm || g.id === nurSturm).forEach(g => teile.push([null, g.name, GEBIET_FARBE[g.id]]));
    if (schicht.orte && window.ORTSGEBIETE) window.ORTSGEBIETE.forEach(g => teile.push(['ort', g.name]));
    if (schicht.konflikte) teile.push([null, 'Widerspruch (beide Felder von dir)', '#F81B50'], [null, 'Offen gegen Grundregel', '#FF8A00'], [null, 'Pfeil auf Land/Untiefe', '#7A2CA0']);
    if (schicht.sonder && window.SONDERFELDER) teile.push([null, 'Brücke/Fähre (nur ungerade)', '#F81B50'], [null, 'Wartefeld', '#F81B50'], [null, 'Durchfahrt (1 Feld)', '#2C2CA0'], [null, 'Sperrzone', '#FFD42A'], [null, 'Verkehrstrennung', '#7A2CA0']);
    // Doppelte Einträge (Feldtypen und Sonderfelder nennen beide Wartefeld und Verkehrstrennung) nur einmal
    const gesehen = new Set(); for (let j = teile.length - 1; j >= 0; j--) { const n = teile[j][1].split(' (')[0]; if (gesehen.has(n)) teile.splice(j, 1); else gesehen.add(n); }
    if (!teile.length) return '';
    return `<div class="pruef-legende">${schicht.typen ? '<span class="pruef-hinweis">Feldtyp antippen: nur diesen zeigen</span>' : ''}${teile.map(([k, t, f, z]) => { const inhalt = `<i class="${k || ''}"${f ? ` style="background:${f}"` : ''}></i>${esc(t)}`;
      return z ? `<button type="button" class="pruef-typ" data-typ="${z}" aria-pressed="${nurTyp === z}">${inhalt}</button>` : `<span>${inhalt}</span>`; }).join('')}</div>`;
  }

  function zeichne(BW, BH, CW, CH) {
    masse = { BW, BH, CW, CH };
    zeichneEbene();
  }

  function zeichneEbene() {
    if (!ebene || !masse) return;
    const { BW, BH, CW, CH } = masse;
    const x = c => (B.cell.x0 + c * B.cell.w) * BW, y = r => (B.cell.y0 + r * B.cell.h) * BH;
    ebene.setAttribute('viewBox', `0 0 ${BW} ${BH}`);
    let s = '<defs><marker id="pfeil" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#0E2A47"/></marker>' +
      '<marker id="rpfeil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0E2A47"/></marker>' +
      '<marker id="rpfeile" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5L0 10z" fill="#FF00C8"/></marker>' +
      Object.keys(GEBIET_FARBE).map(id => `<pattern id="schraffur-${id}" width="${CW / 2}" height="${CW / 2}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${CW / 4}" height="${CW / 2}" style="fill:${GEBIET_FARBE[id]}"/></pattern>`).join('') + '</defs>';
    // Feldtypen und Gebiete
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const t = G.feld(r, c), cls = [];
      if (schicht.typen && (!nurTyp || nurTyp === t)) cls.push(nurTyp === '.' ? 'typ-nur-wasser' : (TYP_KLASSE[t] || 'typ-wasser'));
      if (schicht.typen && nurTyp && nurTyp === t && !schicht.richtungen) cls.push('typ-markiert');
      if (schicht.typen && nurTyp === 'S' && spezial(r, c) && !schicht.richtungen) cls.push('typ-markiert');
      if (schicht.typen && nurTyp === 'Z' && sperrzone(r, c) && !schicht.richtungen) cls.push('typ-markiert');
      // Überlappung: erstes Gebiet flächig, jedes weitere als Schraffur darüber
      if (schicht.sturm) sturmListe(r, c).forEach((g, i) => {
        s += `<rect class="gebiet" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}" style="fill:${i ? `url(#schraffur-${g.id})` : GEBIET_FARBE[g.id] || '#000'}${i ? ';opacity:1' : ''}"/>`;
      });
      if (schicht.orte && ort(r, c)) s += `<rect class="ort" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}"/>`;
      if (cls.length) s += `<rect class="${cls.join(' ')}" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}"/>`;
    }
    // Sonderfelder (Stufe B): Durchfahrten, Wartefelder, Sperrzonen, VTG, Brücken/Fähren
    const sf = schicht.sonder && G.SF && G.SF();
    if (sf) {
      const RX = [0, 1, 1, 1, 0, -1, -1, -1], RY = [-1, -1, 0, 1, 1, 1, 0, -1];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const w = sf.rot(r, c), d = sf.durch(r, c), z = sf.zone(r, c), v = sf.vtg(r, c), X = x(c), Y = y(r);
        if (d) s += `<rect x="${X}" y="${Y}" width="${CW}" height="${CH}" style="fill:rgba(44,44,160,.55);stroke:#2C2CA0;stroke-width:2"/>`;
        if (w) s += `<rect x="${X}" y="${Y}" width="${CW}" height="${CH}" style="fill:rgba(248,27,80,.35);stroke:#F81B50;stroke-width:2.5"/>`;
        if (v) s += `<rect x="${X}" y="${Y}" width="${CW}" height="${CH}" style="fill:rgba(122,44,160,.3);stroke:#7A2CA0;stroke-width:1.5"/>`;
        if (z) {
          s += `<rect x="${X}" y="${Y}" width="${CW}" height="${CH}" style="fill:rgba(255,212,42,.45);stroke:#C9A200;stroke-width:2"/>`;
          if (z.gesperrt) s += `<path d="M${X + 3} ${Y + 3}L${X + CW - 3} ${Y + CH - 3}M${X + CW - 3} ${Y + 3}L${X + 3} ${Y + CH - 3}" style="stroke:#F81B50;stroke-width:2.5"/>`;
          else z.richtungen.forEach(h => { const mx = X + CW / 2, my = Y + CH / 2; s += `<path d="M${mx} ${my}l${RX[h] * CW * 0.4} ${RY[h] * CH * 0.4}" style="stroke:#0E2A47;stroke-width:2;marker-end:url(#pfeil)"/>`; });
        }
      }
      // gezeichnete Linien (Brücken/Fähren) und die gesperrten Kanten
      (sf.D.linien || []).forEach(L => {
        const pts = L.linie.map(([r, c]) => `${(B.cell.x0 + c * B.cell.w) * BW},${(B.cell.y0 + r * B.cell.h) * BH}`).join(' ');
        s += `<polyline points="${pts}" style="fill:none;stroke:#F81B50;stroke-width:3;stroke-dasharray:6 4"/>`;
      });
      (sf.D.kanten || []).forEach(e => {
        s += `<line x1="${x(e.a[1]) + CW / 2}" y1="${y(e.a[0]) + CH / 2}" x2="${x(e.b[1]) + CW / 2}" y2="${y(e.b[0]) + CH / 2}" style="stroke:rgba(248,27,80,.5);stroke-width:1.2"/>`;
      });
    }
    // Häfen: Umriss aller Hafenfelder, Name am Hafenfeld; gelbe Felder ohne Hafen markiert
    if (schicht.haefen) {
      for (let j = 0; j < R * C; j++) {
        const r = (j / C) | 0, c = j % C;
        if (G.feld(r, c) === 'H' && !G.HAFEN_VON_FELD[j]) s += `<rect class="hafen-ohne" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}"/>`;
      }
      const fs = Math.max(6, CH * 0.42);
      G.HAFEN.forEach(h => {
        (G.FELDER_VON_HAFEN[h.n] || []).forEach(j => {
          const r = (j / C) | 0, c = j % C;
          s += `<rect class="hafen-feld${h.sicher ? '' : ' unsicher'}" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}"/>`;
        });
        s += `<text class="hafen-name${h.sicher ? '' : ' unsicher'}" x="${x(h.c) + CW / 2}" y="${y(h.r) - fs * 0.35}" font-size="${fs}">${esc(h.n)}${h.sicher ? '' : ' ?'}</text>`;
      });
    }
    // Feines Raster über das Land und h/v-Nummern in der Gradskala
    if (schicht.raster) {
      for (let r = 0; r < R; r++) for (let c = H0; c < C; c++)
        if (G.feld(r, c) === '#') s += `<rect x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}" style="fill:none;stroke:rgba(14,42,71,.35);stroke-width:.6"/>`;
      const fn = Math.max(6, Math.min(CW * 0.5, CH * 0.42));
      const schild = (tx, ty, t, farbe) => `<text x="${tx}" y="${ty}" font-size="${fn}" text-anchor="middle" dominant-baseline="central" style="font-family:system-ui,sans-serif;font-weight:700;fill:${farbe};paint-order:stroke;stroke:#fff;stroke-width:${fn * 0.35}px">${t}</text>`;
      const oben = y(0) / 2, unten = (y(R) + BH) / 2, links = x(H0) / 2, rechts = (x(C) + BW) / 2;
      for (let c = H0; c < C; c++) { const mx = x(c) + CW / 2; s += schild(mx, oben, 'h' + hNr(c), '#1F4FD1') + schild(mx, unten, 'h' + hNr(c), '#1F4FD1'); }
      for (let r = 0; r < R; r++) { const my = y(r) + CH / 2; s += schild(links, my, 'v' + vNr(r), '#D01E3C') + schild(rechts, my, 'v' + vNr(r), '#D01E3C'); }
    }
    // Felder mit Dans Angabe: Magenta-Rahmen und Kürzel
    // Zugrichtungen als kleine Pfeile von der Feldmitte zum Nachbarn
    if (schicht.richtungen) {
      const L = Math.min(CW, CH) * 0.36;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        if (!G.befahrbar(r, c) && !(angaben[r + ',' + c] && angaben[r + ',' + c].richtungen)) continue;
        const eigen = !!(angaben[r + ',' + c] && angaben[r + ',' + c].richtungen), mx = x(c) + CW / 2, my = y(r) + CH / 2;
        for (let h = 0; h < 8; h++) if (offen(r, c, h)) {
          const dx = G.DC[h], dy = G.DR[h], f = (dx && dy) ? 0.75 : 1;
          s += `<line class="richtung${eigen ? ' eigen' : ''}" x1="${mx}" y1="${my}" x2="${mx + dx * L * f}" y2="${my + dy * L * f}" marker-end="url(#rpfeil${eigen ? 'e' : ''})"/>`;
        }
      }
    }
    // Widersprüche in den Richtungen: dicke Linie zwischen den Feldmitten, Kreise an beiden Feldern
    if (schicht.konflikte) {
      const FARBE = { widerspruch: '#F81B50', 'gegen-regel': '#FF8A00', 'ins-leere': '#7A2CA0' };
      (window.RICHTUNGEN_KONFLIKTE || []).forEach(k => {
        const ax = x(k.c) + CW / 2, ay = y(k.r) + CH / 2, bx = x(k.c + G.DC[k.h]) + CW / 2, by = y(k.r + G.DR[k.h]) + CH / 2, f = FARBE[k.art];
        s += `<circle cx="${(ax + bx) / 2}" cy="${(ay + by) / 2}" r="${CW * 1.6}" style="fill:${f};opacity:.18;stroke:${f};stroke-width:4"/>`;
        s += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" style="stroke:${f};stroke-width:${CW * 0.25};stroke-linecap:round"/>`;
        s += `<circle cx="${ax}" cy="${ay}" r="${CW * 0.45}" style="fill:none;stroke:${f};stroke-width:5"/><circle cx="${bx}" cy="${by}" r="${CW * 0.45}" style="fill:none;stroke:${f};stroke-width:5"/>`;
      });
    }
    // Felder ohne Durchqueren in einer Achse: roter Querbalken über der gesperrten Achse
    if (schicht.richtungen) Object.entries(window.RICHTUNGEN_KEIN_DURCHQUEREN || {}).forEach(([k, achsen]) => {
      const [r, c] = k.split(',').map(Number), mx = x(c) + CW / 2, my = y(r) + CH / 2, L = Math.min(CW, CH) * 0.42;
      achsen.forEach(([h]) => { const px = -G.DR[h], py = G.DC[h], n = Math.hypot(px, py);   // senkrecht zur Achse
        s += `<line class="kein-durch" x1="${mx - px / n * L}" y1="${my - py / n * L}" x2="${mx + px / n * L}" y2="${my + py / n * L}"/>`; });
    });
    // nur offene Angaben (noch nicht übernommen oder mit Kommentar), und beim Typfilter nur passende
    Object.entries(angaben).forEach(([k, a]) => { const [r, c] = k.split(',').map(Number);
      const kOffen = kommentarOffen(r, c) && schicht.kommentare;
      const offenA = kOffen || a.soll === 'S' || (a.soll && a.soll !== G.feld(r, c) && !a.kommentar);
      const passt = !nurTyp || (nurTyp === 'S' ? spezial(r, c) : nurTyp === 'Z' ? a.soll === 'Z' : a.soll === nurTyp && !a.kommentar);
      if (!offenA || !passt || schicht.richtungen) return;   // beim Bearbeiten der Richtungen ausgeblendet
      s += `<rect class="angabe" x="${x(c)}" y="${y(r)}" width="${CW}" height="${CH}"/><text class="angabe-text" x="${x(c) + CW / 2}" y="${y(r) + CH * 0.7}" font-size="${CH * 0.6}">${esc((a.soll || '') + (kOffen ? '✎' : ''))}</text>`; });
    if (gewaehlt) s += `<rect class="gewaehlt" x="${x(gewaehlt.c)}" y="${y(gewaehlt.r)}" width="${CW}" height="${CH}"/>`;
    ebene.innerHTML = s;
  }

  OS.pruefen = {
    an: () => true,
    baue, zeichne, tippe,
    verbinde(a) { api = a; }
  };
})(window.OS = window.OS || {});
