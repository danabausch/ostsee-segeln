/* Ostsee-Segeln · Plan als Spielleiter, Hände als Absender

   plan(transport, S0)  hält den verbindlichen Zustand, wendet Absichten an,
                        verschickt jeden neuen Stand und sichert ihn lokal.
   hand(transport, wer) schickt Absichten und erhält den Stand vom Plan.

   Beide liefern { zustand(), aktion(a), beobachte(fn) }: die Oberfläche
   arbeitet mit beiden gleich. */
(function (OS) {
  'use strict';

  const SPEICHER = 'ostsee-segeln.partie';

  function laden() {
    try { const S = JSON.parse(localStorage.getItem(SPEICHER)); return S && S.version === OS.spiel.VERSION ? OS.spiel.aufwerten(S) : null; } catch (e) { return null; }
  }
  function sichern(S) { try { if (S) localStorage.setItem(SPEICHER, JSON.stringify(S)); else localStorage.removeItem(SPEICHER); } catch (e) { /* voll oder privat: egal */ } }

  /* S0 darf null sein (noch keine Partie: Startbildschirm). speichern:false für Szenen. */
  function plan(t, S0, opt) {
    let S = S0 || null;
    const speichern = !opt || opt.speichern !== false;
    const beobachter = [], blickFn = [];
    const verteile = () => { t.senden({ art: 'zustand', S }); beobachter.forEach(fn => fn(S)); };
    function aktion(a) {
      const neu = OS.spiel.anwenden(S, a);
      if (neu === S) return;
      S = neu; if (speichern) sichern(S); verteile();
    }
    t.empfangen(n => {
      if (n.art === 'absicht') aktion(n.aktion);
      else if (n.art === 'hallo') t.senden({ art: 'zustand', S });
      else if (n.art === 'blick') blickFn.forEach(fn => fn(n));   // FR-10: Ausschnitt des Handys (keine Spielinformation)
    });
    if (speichern) sichern(S);
    t.senden({ art: 'zustand', S });
    return {
      rolle: 'plan',
      zustand: () => S,
      aktion: a => aktion(Object.assign({ von: 'plan' }, a)),
      beobachte(fn) { beobachter.push(fn); },
      beiBlick(fn) { blickFn.push(fn); }
    };
  }

  function hand(t, wer) {
    let S = null;
    const beobachter = [];
    t.empfangen(n => { if (n.art === 'zustand') { S = n.S; beobachter.forEach(fn => fn(S)); } });
    t.senden({ art: 'hallo', wer });
    // Wiederverbindung: Kommt die Hand zurück (Bildschirm an, Netz wieder da) oder meldet der
    // Transport eine neue Verbindung, holt sie den vollständigen Stand neu (Snapshot, keine Deltas).
    const nochmal = () => t.senden({ art: 'hallo', wer });
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nochmal(); });
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', nochmal);
    if (t.verbunden) t.verbunden(nochmal);
    return {
      rolle: 'hand', wer,
      zustand: () => S,
      aktion: a => t.senden({ art: 'absicht', aktion: Object.assign({}, a, { von: wer }) }),
      blick: b => t.senden(Object.assign({ art: 'blick', wer }, b)),   // FR-10: Ausschnitt ans iPad (Fernglas-Rahmen)
      beobachte(fn) { beobachter.push(fn); }
    };
  }

  OS.sitzung = { plan, hand, laden, sichern };
})(window.OS = window.OS || {});
