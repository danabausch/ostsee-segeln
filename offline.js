/* Ostsee-Segeln · Service Worker anmelden (Offline-Betrieb).
   Nur in einem sicheren Kontext (HTTPS). Auf dem Mac unter localhost/127.0.0.1 nur mit ?sw,
   damit die Entwicklung nicht mit gespeicherten alten Dateien kämpft. */
(function () {
  'use strict';
  const lokal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  if (lokal && !/[?&]sw\b/.test(location.search)) {
    // Entwicklung: einen früher (mit ?sw) angemeldeten Service Worker wieder abmelden
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    return;
  }
  const sw = navigator.serviceWorker;
  // Lief die Seite schon unter einem Service Worker, heisst ein Wechsel: neuer Stand ist installiert.
  const hatteAlten = !!sw.controller;
  let neuLaden = false;
  const jetztLaden = () => { if (neuLaden && document.visibilityState === 'visible') { neuLaden = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (!hatteAlten) return; neuLaden = true; ruhigLaden(); });
  // Nicht mitten in einer Berührung neu laden: warten, bis 1,5 s kein Finger mehr auf dem Bildschirm war.
  let zuletzt = 0, finger = 0;
  addEventListener('pointerdown', () => { finger++; zuletzt = Date.now(); }, true);
  const hoch = () => { finger = Math.max(0, finger - 1); zuletzt = Date.now(); };
  addEventListener('pointerup', hoch, true); addEventListener('pointercancel', hoch, true);
  function ruhigLaden() {
    if (!neuLaden) return;
    if (finger || Date.now() - zuletzt < 1500) { setTimeout(ruhigLaden, 500); return; }
    jetztLaden();
  }
  sw.register('sw.js').then(reg => {
    // Home-Bildschirm-App und Safari holen eine geschlossene Seite oft nur aus dem Speicher zurück, ohne
    // neu zu laden. Darum beim Zurückkehren und alle 10 Minuten nach einem neuen Stand fragen.
    const pruefen = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pruefen(); ruhigLaden(); } });
    addEventListener('online', pruefen);
    setInterval(pruefen, 10 * 60 * 1000);
  }).catch(e => console.warn('Service Worker:', e.message));
})();
