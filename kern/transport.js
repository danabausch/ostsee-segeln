/* Ostsee-Segeln · Transport zwischen Plan und Händen

   Ein Transport ist ein Objekt mit zwei Methoden:
     senden(nachricht)       Nachricht an alle anderen Teilnehmer
     empfangen(rueckruf)     rueckruf(nachricht) für jede fremde Nachricht
   Nachrichten sind reines JSON:
     { art: 'absicht', aktion }   Hand → Plan: Bitte um eine Aktion
     { art: 'hallo', wer }        neuer Teilnehmer bittet um den Stand
     { art: 'zustand', S }        Plan → alle: verbindlicher Spielzustand

   Optional: verbunden(rueckruf) ruft rueckruf bei jeder (Wieder-)Verbindung auf.
   Die Hand fragt dann mit 'hallo' den vollständigen Stand neu ab; der Plan
   schickt immer den ganzen Zustand (Snapshot), nie nur Änderungen.

   Geplant (Entscheid Dan): PWA mit WebRTC-DataChannel und QR-Kopplung. Ein
   solcher Transport braucht nur senden, empfangen und verbunden. */
(function (OS) {
  'use strict';

  /* Alle Teilnehmer in derselben Seite (Prototyp mit drei Geräten nebeneinander). */
  function lokal() {
    const hoerer = new Set();
    return {
      name: 'lokal',
      teilnehmer() {
        const eigene = [];
        return {
          senden(n) { const kopie = JSON.parse(JSON.stringify(n)); hoerer.forEach(h => { if (h.von !== eigene) queueMicrotask(() => h.fn(kopie)); }); },
          empfangen(fn) { hoerer.add({ von: eigene, fn }); }
        };
      }
    };
  }

  /* Mehrere Tabs oder Fenster desselben Browsers auf einem Rechner. */
  function broadcast(kanal) {
    const bc = new BroadcastChannel(kanal || 'ostsee-segeln');
    return {
      name: 'broadcast',
      senden(n) { bc.postMessage(n); },
      empfangen(fn) { bc.addEventListener('message', e => fn(e.data)); }
    };
  }

  OS.transport = { lokal, broadcast };
})(window.OS = window.OS || {});
