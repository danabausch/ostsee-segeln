/* Ostsee-Segeln · Service Worker: alles für den Offline-Betrieb speichern.

   Strategie: zuerst das Netz (kurze Frist), sonst der Speicher. Zu Hause im WLAN kommt so immer der
   aktuelle Stand, im Zug ohne Verbindung zur Quelle alles aus dem Speicher. Jede erfolgreiche Antwort
   aktualisiert den Speicher. Die Dateiliste erzeugt werkzeuge/version.sh. */
const VERSION = '20261221014811';
const SPEICHER = 'ostsee-segeln-' + VERSION;
const DATEIEN = [
  './',
  'app.js',
  'assets/fonts/alfa-slab-one-400-latin-ext.woff2',
  'assets/fonts/alfa-slab-one-400-latin.woff2',
  'assets/fonts/barlow-condensed-600-latin-ext.woff2',
  'assets/fonts/barlow-condensed-600-latin.woff2',
  'assets/fonts/barlow-condensed-700-latin-ext.woff2',
  'assets/fonts/barlow-condensed-700-latin.woff2',
  'assets/fonts/barlow-semi-condensed-400-latin-ext.woff2',
  'assets/fonts/barlow-semi-condensed-400-latin.woff2',
  'assets/fonts/barlow-semi-condensed-500-latin-ext.woff2',
  'assets/fonts/barlow-semi-condensed-500-latin.woff2',
  'assets/fonts/barlow-semi-condensed-600-latin-ext.woff2',
  'assets/fonts/barlow-semi-condensed-600-latin.woff2',
  'assets/fonts/barlow-semi-condensed-700-latin-ext.woff2',
  'assets/fonts/barlow-semi-condensed-700-latin.woff2',
  'assets/fonts/young-serif-400-latin-ext.woff2',
  'assets/fonts/young-serif-400-latin.woff2',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon.png',
  'assets/karten/001.jpg',
  'assets/karten/002.jpg',
  'assets/karten/003.jpg',
  'assets/karten/004.jpg',
  'assets/karten/005.jpg',
  'assets/karten/006.jpg',
  'assets/karten/007.jpg',
  'assets/karten/008.jpg',
  'assets/karten/009.jpg',
  'assets/karten/010.jpg',
  'assets/karten/011.jpg',
  'assets/karten/012.jpg',
  'assets/karten/013.jpg',
  'assets/karten/014.jpg',
  'assets/karten/015.jpg',
  'assets/karten/016.jpg',
  'assets/karten/017.jpg',
  'assets/karten/018.jpg',
  'assets/karten/019.jpg',
  'assets/karten/020.jpg',
  'assets/karten/021.jpg',
  'assets/karten/022.jpg',
  'assets/karten/023.jpg',
  'assets/karten/024.jpg',
  'assets/karten/025.jpg',
  'assets/karten/026.jpg',
  'assets/karten/027.jpg',
  'assets/karten/028.jpg',
  'assets/karten/029.jpg',
  'assets/karten/030.jpg',
  'assets/karten/031.jpg',
  'assets/karten/032.jpg',
  'assets/karten/033.jpg',
  'assets/karten/034.jpg',
  'assets/karten/035.jpg',
  'assets/karten/036.jpg',
  'assets/karten/037.jpg',
  'assets/karten/038.jpg',
  'assets/karten/039.jpg',
  'assets/karten/040.jpg',
  'assets/karten/041.jpg',
  'assets/karten/042.jpg',
  'assets/karten/043.jpg',
  'assets/karten/044.jpg',
  'assets/schottland/karten/001.jpg',
  'assets/schottland/karten/002.jpg',
  'assets/schottland/karten/003.jpg',
  'assets/schottland/karten/004.jpg',
  'assets/schottland/karten/005.jpg',
  'assets/schottland/karten/006.jpg',
  'assets/schottland/karten/007.jpg',
  'assets/schottland/karten/008.jpg',
  'assets/schottland/karten/009.jpg',
  'assets/schottland/karten/010.jpg',
  'assets/schottland/karten/011.jpg',
  'assets/schottland/karten/012.jpg',
  'assets/schottland/karten/016.jpg',
  'assets/schottland/karten/018.jpg',
  'assets/schottland/karten/033.jpg',
  'assets/schottland/karten/platzhalter.jpg',
  'assets/schottland/spielplan.jpg',
  'assets/schottland/spielplan.svg',
  'assets/schottland/vorschau.jpg',
  'assets/spielplan.jpg',
  'assets/spielplan.svg',
  'assets/windrose-dunkel.svg',
  'assets/windrose-hell.svg',
  'assets/windrose-kompass.svg',
  'becher.css',
  'data.js',
  'fonts.css',
  'index.html',
  'kern/nativ.js',
  'kern/regeln.js',
  'kern/sdp.js',
  'kern/sitzung.js',
  'kern/spiel.js',
  'kern/transport.js',
  'kern/webrtc.js',
  'kopplung.css',
  'kopplung.js',
  'lib/jsQR.js',
  'lib/qrcode.js',
  'manifest.webmanifest',
  'offline.js',
  'plaene/ostsee.js',
  'plaene/plaene.js',
  'plaene/schottland-daten.js',
  'plaene/schottland.js',
  'pruef-erledigt.js',
  'pruef-konflikte.js',
  'pruefen.css',
  'pruefen.js',
  'richtungen.js',
  'sonderfelder.js',
  'sturmgebiete.js',
  'styles.css',
  'wuerfel.css'
];

// Bilder und Schriften ändern sich kaum: aus einem älteren Speicher übernehmen statt jedes Mal ~9 MB neu
// zu laden (über Mobilfunk dauerte die Installation sonst lange, und solange blieb der alte Stand aktiv).
// Code und Seiten kommen immer frisch vom Netz. Fehlt ein Bild, wird es beim ersten Gebrauch gespeichert.
const BLEIBT = /^assets\/(karten\/|fonts\/|icon|spielplan\.jpg)/;
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SPEICHER);
    await c.addAll(DATEIEN.filter(u => !BLEIBT.test(u)).map(u => new Request(u, { cache: 'reload' })));
    await Promise.allSettled(DATEIEN.filter(u => BLEIBT.test(u)).map(async u => {
      const alt = await caches.match(u);
      if (alt) return c.put(u, alt);
      return c.add(new Request(u, { cache: 'reload' }));
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('ostsee-segeln-') && n !== SPEICHER).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Das Speichern der frischen Antwort hängt am Ereignis (waitUntil): iOS beendet den Worker sonst,
  // bevor put() fertig ist, und beim nächsten Öffnen käme wieder der alte Stand.
  let gesichert; e.waitUntil(new Promise(ok => { gesichert = ok; }));
  e.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    const netz = fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) speicher.put(e.request, r.clone()).then(gesichert, gesichert); else gesichert();
      return r;
    }, f => { gesichert(); throw f; });
    // cache:'no-cache' / 'reload': GitHub Pages liefert max-age=600; ohne das kämen bis 10 Min. alte Dateien
    // aus dem HTTP-Cache des Browsers (Dans iPad blieb nach dem Veröffentlichen auf dem alten Stand).
    // Versionierte Dateien (?v=…): Gehört die Version zu diesem Speicher, passt der gespeicherte Stand.
    // Ist sie eine andere (neue Seite, alter Speicher), NICHT nach 1,5 s auf eine gespeicherte ältere Datei
    // ausweichen – sonst laufen neue und alte Dateien gemischt (Dans Gerätetest: neue app.js mit alter
    // Zugberechnung). Dann auf das Netz warten und nur ohne jedes Netz den Speicher nehmen.
    const v = new URL(e.request.url).searchParams.get('v');
    if (v && v !== VERSION) {
      try { return await netz; } catch (_) { return (await speicher.match(e.request, { ignoreSearch: true })) || Response.error(); }
    }
    // Die Seite selbst (index.html) entscheidet über den Stand: ihr länger Zeit geben (4 s), sonst bleibt
    // über ein langsames Netz der alte Stand hängen. Übrige Dateien: 1,5 s, dann der Speicher.
    const frist = new Promise(ok => setTimeout(ok, e.request.mode === 'navigate' ? 4000 : 1500));
    try {
      const r = await Promise.race([netz, frist]);
      if (r) return r;
    } catch (_) { /* kein Netz */ }
    const gespeichert = await speicher.match(e.request, { ignoreSearch: true });
    if (gespeichert) return gespeichert;
    return netz;   // nichts gespeichert: auf das Netz warten
  })());
});
