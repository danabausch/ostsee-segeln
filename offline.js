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
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service Worker:', e.message));
})();
