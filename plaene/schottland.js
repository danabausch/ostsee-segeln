/* Ostsee-Segeln · Planpaket „Schottland“ (FR-12, in Vorbereitung)

   Noch nicht spielbar (bereit: false): Die Planwahl zeigt es ausgegraut mit „in Vorbereitung“.
   Den Entwurf zeichnet IMPECCABLE unter plan/schottland/. Wenn Raster, Häfen und Karten da sind,
   kommen hier die Felder wie im Paket „Ostsee“ dazu (Format: app/LIESMICH.md, „Planpakete“). */
(function (OS) {
  'use strict';
  OS.plaene.registriere({
    id: 'schottland', name: 'Schottland', bereit: false,
    meta: 'Start und Ziel Oban · in Vorbereitung',
    untertitel: 'ab Oban, alle Etappen, zurück nach Oban'
  });
})(window.OS = window.OS || {});
