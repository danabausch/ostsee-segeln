/* Ostsee-Segeln · Service Worker: alles für den Offline-Betrieb speichern.

   Strategie: zuerst das Netz (kurze Frist), sonst der Speicher. Zu Hause im WLAN kommt so immer der
   aktuelle Stand, im Zug ohne Verbindung zur Quelle alles aus dem Speicher. Jede erfolgreiche Antwort
   aktualisiert den Speicher. Die Dateiliste erzeugt werkzeuge/version.sh. */
const VERSION = '20261219200651';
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
  'assets/spielplan.jpg',
  'assets/spielplan.svg',
  'data.js',
  'fonts.css',
  'index.html',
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

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('ostsee-segeln-') && n !== SPEICHER).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    const netz = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) speicher.put(e.request, r.clone()); return r; });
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
    const frist = new Promise(ok => setTimeout(ok, 1500));
    try {
      const r = await Promise.race([netz, frist]);
      if (r) return r;
    } catch (_) { /* kein Netz */ }
    const gespeichert = await speicher.match(e.request, { ignoreSearch: true });
    if (gespeichert) return gespeichert;
    return netz;   // nichts gespeichert: auf das Netz warten
  })());
});
