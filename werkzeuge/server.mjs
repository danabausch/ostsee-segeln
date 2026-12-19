/* Ostsee-Segeln · kleiner Dateiserver für app/ (ohne Abhängigkeiten)

   node app/werkzeuge/server.mjs              → http://127.0.0.1:8765 (nur dieser Mac)
   node app/werkzeuge/server.mjs --lan        → http://<Mac-IP>:8770 im Heim-WLAN (iPad, iPhones)
   node app/werkzeuge/server.mjs --port 8771  → anderer Port (auch PORT=…)

   Alle Antworten mit „Cache-Control: no-cache“: Safari fragt jedes Mal nach und bekommt nach
   einer Änderung sicher den neuen Stand (zusammen mit ?v=… und dem Service Worker).
   Selbsttest (?selbsttest): POST /protokoll?rolle=… schreibt das Protokoll der Testseite nach
   $PROTOKOLLE (Standard: app/werkzeuge/protokolle/), nur von diesem Rechner. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const WERKZEUGE = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(WERKZEUGE, '..');
const LAN = process.argv.includes('--lan');
const ARG_PORT = process.argv.indexOf('--port');
const PORT = Number(ARG_PORT > 0 ? process.argv[ARG_PORT + 1] : process.env.PORT) || (LAN ? 8770 : 8765);
const PROTOKOLLE = process.env.PROTOKOLLE || path.join(WERKZEUGE, 'protokolle');
const ARTEN = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};
const LOKAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function antwort(req, res) {
  if (req.method === 'POST' && req.url.startsWith('/protokoll')) {
    if (!LOKAL.has(req.socket.remoteAddress)) { res.writeHead(403); return res.end(); }
    let text = '';
    req.on('data', d => { text += d; if (text.length > 500000) req.destroy(); });
    req.on('end', () => {
      const wer = (new URL(req.url, 'http://x').searchParams.get('rolle') || 'x').replace(/[^a-z0-9-]/gi, '');
      fs.mkdirSync(PROTOKOLLE, { recursive: true });
      fs.writeFileSync(path.join(PROTOKOLLE, wer + '.txt'), text);
      res.writeHead(204); res.end();
    });
    return;
  }
  // Prüfansicht (?pruefen): Dan tippt ein Feld an und sagt, welcher Typ es ist. Eine Zeile JSON pro
  // Angabe nach pruefung/dan-feldtypen.jsonl (ausserhalb von app/, wird nicht ausgeliefert).
  if (req.method === 'POST' && req.url.startsWith('/feldtyp')) {
    let text = '';
    req.on('data', d => { text += d; if (text.length > 4000) req.destroy(); });
    req.on('end', () => {
      try {
        const a = JSON.parse(text), TYPEN = ['#', '.', '~', 'H', 'R', 'F', 'T', 'Z', 'S'];
        if (!Number.isInteger(a.r) || !Number.isInteger(a.c) || a.r < 0 || a.r > 40 || a.c < 0 || a.c > 59 || !(TYPEN.includes(a.soll) || typeof a.kommentar === 'string' || Array.isArray(a.richtungen))) throw 0;
        const richtungen = Array.isArray(a.richtungen) && a.richtungen.length === 8 ? a.richtungen.map(Boolean) : undefined;
        const kommentar = typeof a.kommentar === 'string' ? a.kommentar.slice(0, 1000) : undefined;
        const zeile = { zeit: new Date().toISOString(), r: a.r, c: a.c, h: a.c - 2, v: 41 - a.r, ist: TYPEN.includes(a.ist) ? a.ist : '?', soll: TYPEN.includes(a.soll) ? a.soll : null, kommentar, richtungen };
        fs.appendFileSync(path.join(WURZEL, '..', 'pruefung', 'dan-feldtypen.jsonl'), JSON.stringify(zeile) + '\n');
        res.writeHead(204); res.end();
      } catch (_) { res.writeHead(400); res.end(); }
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const datei = path.normalize(path.join(WURZEL, p));
  if (!datei.startsWith(WURZEL + path.sep) || datei.includes(path.sep + 'protokolle' + path.sep)) { res.writeHead(404); return res.end('nicht da'); }
  fs.readFile(datei, (fehler, inhalt) => {
    if (fehler) { res.writeHead(404); return res.end('nicht da'); }
    res.writeHead(200, { 'Content-Type': ARTEN[path.extname(datei).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : inhalt);
  });
}

http.createServer(antwort).listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Ostsee-Segeln: http://127.0.0.1:' + PORT + '/');
  if (LAN) for (const liste of Object.values(os.networkInterfaces()))
    for (const a of liste) if (a.family === 'IPv4' && !a.internal) console.log('Im WLAN: http://' + a.address + ':' + PORT + '/');
});
