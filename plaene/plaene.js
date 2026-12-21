/* Ostsee-Segeln · Planpakete (FR-12)

   Ein Planpaket ist ein Spielbrett mit allem, was zum Ort gehört: Bild, Raster, Häfen, Sonderfelder,
   Richtungen, Sturm- und Ortsgebiete, Windrose, Start, Windkarten und Ortsbezüge der Ereigniskarten.
   Regeln, Würfel, Wind und Spi stehen im Kern (kern/regeln.js, kern/spiel.js) und gelten für jeden Plan.
   Format: app/LIESMICH.md, Abschnitt „Planpakete“.

   Ablauf: Die Paketdateien rufen OS.plaene.registriere() auf. kern/regeln.js holt beim Laden mit
   OS.plaene.bereitstellen() den Plan der Partie. Der Kern rechnet immer nur mit einem Plan. Wechselt
   eine neue Partie oder ein gekoppeltes Handy den Plan, merkt sich die App die Wahl und lädt neu. */
(function (OS) {
  'use strict';
  const MERKER = 'ostsee-segeln.plan', PARTIE = 'ostsee-segeln.partie', STANDARD = 'ostsee';
  const liste = [];
  let aktiv = null;
  const speicher = () => { try { return window.localStorage || null; } catch (_) { return null; } };
  const von = id => liste.find(p => p.id === id) || null;
  const spielbar = id => { const p = von(id); return !!(p && p.bereit); };
  // Versteckte Pakete (versteckt: true) fehlen in der Planwahl, laufen aber mit ?plan=…, gemerkter Wahl oder gespeicherter Partie.
  const versteckt = id => { const p = von(id); return !!(p && p.versteckt); };

  /* Welcher Plan soll laufen? ?plan=… vor der gemerkten Wahl, vor dem Plan der gespeicherten Partie. */
  function wunsch() {
    const q = typeof location !== 'undefined' && typeof URLSearchParams !== 'undefined' ? new URLSearchParams(location.search) : null, ls = speicher();
    const kandidaten = [q && q.get('plan'), ls && ls.getItem(MERKER)];
    try { const t = ls && ls.getItem(PARTIE); if (t) kandidaten.push((JSON.parse(t) || {}).plan); } catch (_) { /* kaputter Stand: egal */ }
    return kandidaten.find(id => id && spielbar(id)) || STANDARD;
  }

  OS.plaene = {
    STANDARD, liste, von, spielbar, versteckt,
    registriere(p) { if (!von(p.id)) liste.push(p); return p; },
    get aktiv() { return aktiv; },
    /* Einmal pro Seite: Plan wählen, seine Daten als window.BOARD usw. setzen, Handkorrekturen anwenden. */
    bereitstellen() {
      if (aktiv) return aktiv;
      const p = von(wunsch()) || von(STANDARD);
      if (!p) throw new Error('Kein Planpaket geladen');
      if (p.daten) Object.assign(window, typeof p.daten === 'function' ? p.daten() : p.daten);
      if (p.vorbereiten) p.vorbereiten(window.BOARD);
      aktiv = p;
      return p;
    },
    /* Plan für das nächste Laden merken (neue Partie, Handy bekommt einen anderen Plan). */
    merken(id) { const ls = speicher(); if (ls && spielbar(id)) ls.setItem(MERKER, id); }
  };
})(window.OS = window.OS || {});
