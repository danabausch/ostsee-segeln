# So spielt ihr Ostsee-Segeln

Stand 2026-12-20. Ein iPad ist der Spielplan. Beide Skipper spielen abwechselnd darauf (Hot-Seat). Wer will, nimmt sein iPhone als Logbuch dazu.

## Starten: GitHub Pages

1. **iPad:** In Safari **https://danabausch.github.io/ostsee-segeln/** öffnen und das iPad quer halten. Am besten gleich „Teilen → Zum Home-Bildschirm“ und das Spiel danach von dort öffnen.
2. **iPad wach halten:** Einstellungen → Anzeige & Helligkeit → Automatische Sperre → **Nie**. Nach dem Spielen wieder zurückstellen.
3. Spielen wie unten beschrieben. Der Spielstand bleibt auf dem iPad, auch wenn Safari geschlossen wird.

Der Mac ist nicht mehr nötig.

**Offline:** Nach dem ersten Laden mit Netz liegt alles auf dem Gerät. Im Zug oder auf dem Boot läuft das Spiel ohne Verbindung.

**Updates kommen von selbst:** Mit Netz holt die App beim Öffnen den neuesten Stand. Unten am Rand steht klein „Stand 20.12. 03:52“.
- **„App unvollständig aktualisiert“** heisst: Ein Teil kam aus dem alten Speicher. Mit Netz die Seite neu laden. Hilft das nicht, den Tab schliessen und neu öffnen.
- **Letzter Ausweg:** Einstellungen → Apps → Safari → Erweitert → Website-Daten → Eintrag „danabausch.github.io“ löschen. **Achtung:** Das löscht auch den gespeicherten Spielstand.

**Nur fürs Entwickeln:** Der lokale Server bleibt für die Arbeit am Mac. Mit `node app/werkzeuge/server.mjs --lan` (Startkonfiguration „spieltisch-lan“) ist das Spiel im WLAN erreichbar. Mit „spieltisch-test“ läuft es unter `http://127.0.0.1:8771/`.

## Neues Spiel

0. **Wo segelt ihr?** Gibt es mehrere Pläne, wählt ihr zuerst den Plan und tippt dann auf **Weiter: Skipper**. Mit nur einem wählbaren Plan entfällt dieser Schritt. Der Plan gehört zur Partie: Sie bleibt auch nach dem Neuladen auf ihrem Plan, und gekoppelte Handys bekommen ihn mit.
1. Namen eintragen, Yachtfarbe wählen.
2. Variante: **Normal** (10 Häfen, 2 Spi) oder **Schnell** (8 Häfen, 3 Spi). Für einen ersten Test ist Schnell gut.
3. Sitzordnung: **Nebeneinander** (das Logbuch steht immer unten) oder **Gegenüber** (das Logbuch dreht sich zum Skipper, der dran ist; Skipper 2 sitzt oben).
4. Beide tippen auf **Würfeln**. Der höhere Wurf beginnt, bei Gleichstand würfelt ihr noch einmal.
5. **Häfen ziehen und auslaufen**: Jeder bekommt seine Hafenkarten aus dem gemeinsamen Stapel (ohne Kiel). Die farbigen Würfel auf dem Plan zeigen die Häfen. Beide Yachten liegen in Kiel, der Wind kommt aus West.

## Ein Zug

Unten liegt das **Logbuch** des Skippers, der dran ist: Route (siehe „Route neu planen“), Mast und Segelsack, rechts der Steuerstand.

1. **Spi setzen** (wenn gewünscht): Plättchen aus dem Segelsack antippen oder an den Mast ziehen. Dann zählt der Wurf doppelt.
2. **Würfeln.**
3. Bei **6** liegt die Ereigniskarte auf dem Plan, die Anweisung steht im Steuerstand. Mit dem Knopf führt die App sie aus. Karten mit späterer Wirkung kommen ins Kartenfach (oben im Logbuch, antippen zeigt sie gross).
4. **Ziehen:** Das Logbuch klappt zu, der Plan zoomt auf die Yacht. Gelbe Punkte zeigen, wohin ihr kommt (mit Wind und Kursänderungen, aber ohne Sonderfelder). Feld antippen setzt die Yacht. Die App prüft nicht hart. Gezogen wird wie am Brett von Hand. Ein weisser Ring markiert einen eigenen Etappenhafen in Reichweite.
5. **Zug fertig.** Bei einer **5** dreht danach der Wind (Windkarte auf dem Plan). Bei einer **Sturmwarnung** färbt die App das Gebiet ein, und alle Yachten darin laufen den nächstgelegenen Hafen an. Liegen zwei Häfen gleich weit weg, wählt der Skipper. Wer das Kutterstag hat, tippt einen gelben Punkt an (bis 3 Felder) oder läuft doch in den Hafen.
6. Ein Schild sagt, wer jetzt dran ist. **Los** tippen und das iPad weitergeben (oder drehen).

Ein erreichter Etappenhafen wird im Logbuch abgehakt. Wer alle Etappen hat und zurück in Kiel ist, gewinnt.

**Zahnrad am Logbuch:** Hier stellt ihr die Sitzordnung und die Ansicht A/C ein. Hier sind auch „Zur Yacht“ und zurück, das Würfelgeräusch, **Handys koppeln**, die Diagnose **„i“** und **Neues Spiel**.

## Route neu planen

Im Logbuch (und unter dem Zahnrad) steht **„Route neu planen“**. Der Knopf geht nur **vor dem Würfeln**. Danach ist er grau mit dem Hinweis „Umplanen nur vor dem Würfeln“.
- Der Plan zeigt eure offenen Etappen, nummeriert und mit einer gestrichelten Linie von der Yacht bis Kiel.
- Rechts in der Liste ändert ihr am Griff die Reihenfolge. Die Karte zieht mit.
- **Fertig** übernimmt die neue Route, **Verwerfen** lässt alles, wie es war.

## Ansicht A oder C

Beim neuen Spiel und unter dem Zahnrad wählt ihr die Ansicht:
- **A · Kurs halten:** Alles läuft auf dem iPad, so wie bisher. Das ist der Standard.
- **C · Fernglas:** Das iPhone des Skippers, der dran ist, wird zum Fernglas. Den Kurs zieht ihr dort mit dem Finger, genau wie in A auf dem iPad: Finger auf die eigene Yacht (oder das Linienende) und ziehen, lang auf die Linie tippen setzt einen Wegpunkt, „Zurück“ und „Fahren“ wie in A. Ein Finger anderswo verschiebt die Karte, zwei Finger zoomen. Auf dem iPad zeigt ein gelber Rahmen, wohin das Handy schaut. Würfeln, Segeln und Karten gehen über das Handy. Das Logbuch auf dem Handy wischt ihr hoch zum Öffnen und am Kopf nach unten zum Schliessen.

Ohne gekoppeltes Handy bleibt das iPad in A. Unter dem Zahnrad steht dann ein Hinweis. Ihr könnt jederzeit umschalten, der Spielstand bleibt gleich. Während die Yacht segelt, wartet der Wechsel, bis sie angekommen ist.

## Diagnose „i“

Der Knopf **„i“** unter dem Zahnrad blendet oben links ein Feld ein. Es zeigt:
- den App-Stand,
- ob Ton und reduzierte Bewegung an sind,
- den letzten Würfelwurf und das letzte Absegeln,
- das Gerät.

Nochmal tippen blendet das Feld aus. Wenn etwas komisch aussieht, macht davon einen Screenshot für den COORDINATOR.

Der Spielstand wird bei jedem Schritt im Browser gespeichert. Neu laden oder Safari schliessen schadet nicht.

## Was die App (noch) nicht prüft

- Sonderfelder: rote Wartefelder, Brücken und Fähren (ungerade Zahl), gelbe Sperrzonen mit Pfeil, Verkehrstrennungsgebiete (+2 längs, quer nur rechtwinklig). Die gelben Punkte ignorieren sie. Bitte nach den Regeln selbst ziehen.
- Ob der Spi zum gewählten Kurs passt. Zu Beginn des eigenen Zuges birgt die App den Spi nur, wenn gar kein Kurs mit Wind von hinten mehr geht. Sonst gibt es „Spi bergen“ im Steuerstand.

## Strenge Regeln (Stufe B, Standard)

Jede **neue** Partie prüft auch die Sonderfelder (seit 2026-12-19 Standard; mit `index.html?locker` ohne diese Prüfung). Grundlage sind die Daten in `sonderfelder.js` und die Zugrichtungen in `richtungen.js`, nach Dans Entscheiden zu den Fragen 17–26:
- **Rotes Wartefeld:** Wer es erreicht, hält dort. Für die Durchfahrt dahinter braucht es eine 1. Bis zu 3 Würfe pro Zug („Nochmal würfeln“), diese lösen keine Karten aus. Mit der 1 geht es in die Durchfahrt (sie zählt als 1 Feld), dann endet der Zug. Danach startet die Yacht auf einem roten Feld derselben Durchfahrt und zieht normal weiter.
- **Brücken und Fähren:** nur mit ungeradem Wurf. Rødby, Fåborg und Helsingborg als Etappenziel auch mit gerader Zahl.
- **Sperrzonen:** nur in der Pfeilachse, das Feld mit dem X ist gesperrt, kein Zugende darin.
- **Verkehrstrennung:** im Gebiet nur diagonal, +2 (unter Spi +4) nur für Schritte längs im Gebiet (mindestens 2), kein Zugende darin.

Eine laufende Partie behält ihre Einstellung. Die Zugrichtungen (weisse Linien) gelten in beiden Fällen.

## Entscheide für diese Version (noch von Dan zu bestätigen)

- Strömung (009, 014, 023, 032) und Fischerruten (017): erst 6 Felder ziehen, dann 2 Felder versetzen bzw. 3 Felder ausweichen (Backbord oder Steuerbord, ohne Wind).
- **Strömung, wenn die Versetzung auf Land enden würde:** Dann geht „Liegen bleiben“ nicht, ihr müsst so ziehen, dass die Versetzung auf Wasser endet.
- **Strömung ohne Fahrziel:** Findet die Yacht kein Fahrziel, bleibt sie liegen und wird versetzt. Im Hafen bleibt sie einfach liegen. Aussetzen müsst ihr nur, wenn auch das nicht geht.
- Karten, die erst später wirken (003, 035, 036, 039, 043, 044), Hafen streichen (020, 029), Nyhavn (042) und die Sprung-Karten (008, 016, 022, 031): Die 6 verfällt. 005 „Setzen …“: 6 Felder ziehen.
- Nyhavn bleibt im Kartenfach. Wann der Skipper will, wählt er im Steuerstand, welche Etappe København ersetzt. Ist København schon Etappe, verfällt die Karte.
- Ist nach dem Wurf kein Feld erreichbar, bleibt die Yacht liegen („Zug fertig“ geht dann ohne Ziehen).
- Im Hafen dürfen mehrere Yachten liegen (Frage 15 an Dan).

## iPhones als Logbuch koppeln

Das Spiel auf dem iPad allein funktioniert immer. Die iPhones sind eine Zugabe. Auf echten Geräten ist das noch nicht ganz durchgetestet, besonders das Schütteln zum Würfeln und Ansicht C.

1. **Auf jedem iPhone einmal mit Netz** **https://danabausch.github.io/ostsee-segeln/?hand** in Safari öffnen. Dann „Teilen → Zum Home-Bildschirm“ und die App von dort öffnen.
2. **Unterwegs ohne WLAN:** Ein drittes Gerät macht den Hotspot, iPad und iPhones sind dort alle Gäste. Mit dem iPad oder einem iPhone als Hotspot klappt die Kopplung in Safari nicht: Der Hotspot-Geber meldet nur seine Mobilfunk-Adresse (Messung 20.12.). Ohne Kopplung spielt ihr immer mit dem iPad allein (Hot-Seat).
3. **iPad:** Zahnrad → **Handys koppeln**. Beim Skipper **Koppeln** tippen und die Kamera erlauben. Ein QR-Code erscheint.
4. **iPhone:** **Code scannen** tippen, die Kamera erlauben und den QR auf dem iPad scannen. Das iPhone zeigt dann seinen eigenen Code. Diesen vor die Kamera des iPads halten.
5. Auf dem iPad steht beim Skipper **verbunden**, und das iPhone zeigt sein Logbuch. Danach das Gleiche für den zweiten Skipper.

Sperrt ihr ein iPhone oder wechselt die App, verbindet es sich von selbst wieder. Dabei erscheint kurz ein gelbes Band „verbinde neu …“. Das iPad muss wach bleiben, und die Spielseite muss offen bleiben. Lädt das iPad neu oder schläft es ein, koppelt ihr beide iPhones neu.

Was nicht klappt, notiert ihr bitte für den COORDINATOR. Der ausführliche Testablauf steht in `versuch/BERICHT.md`.

## Offline und Versionen

- `sw.js` speichert alle Dateien. Zuerst fragt er das Netz, mit kurzer Frist. Ohne Netz kommt alles aus dem Speicher. Auf dem Mac (localhost) ist er nur mit `?sw` aktiv.
- Veröffentlicht wird mit `sh app/werkzeuge/veroeffentlichen.sh` (macht der COORDINATOR). Nach 1–2 Minuten ist der Stand auf GitHub Pages.
- Nach jeder Änderung an Dateien in `app/`: `sh app/werkzeuge/version.sh`. Das setzt die Versionsnummer an alle Einbindungen in `index.html` und erneuert die Dateiliste des Service Workers, sonst zeigt Safari einen alten Stand.

## Planpakete (FR-12)

Ein Planpaket ist ein Spielbrett mit allem, was zum Ort gehört. Regeln, Würfel, Wind und Spi stehen im Kern (`kern/regeln.js`, `kern/spiel.js`) und gelten für jeden Plan. Die Ostsee ist das erste Paket, inhaltlich unverändert („Die Ostsee fassen wir nicht an“, Dan).

**So läuft es:**
- `plaene/plaene.js` ist das Verzeichnis. Jede Paketdatei ruft `OS.plaene.registriere({...})` auf.
- Beim Laden holt `kern/regeln.js` mit `OS.plaene.bereitstellen()` den Plan. Massgebend ist zuerst `?plan=…`, dann die gemerkte Wahl (`localStorage` „ostsee-segeln.plan“), dann der Plan der gespeicherten Partie, sonst die Ostsee. Nur Pakete mit `bereit: true` zählen.
- Der Kern rechnet je Seite mit genau einem Plan. Jede Partie trägt `S.plan`, alte Spielstände bekommen beim Laden `'ostsee'`.
- Kommt ein Stand für einen anderen Plan an, etwa auf einem gekoppelten Handy, oder startet eine neue Partie auf einem anderen Plan, merkt sich das Gerät die Wahl und lädt neu.

**Felder eines Pakets** (Vorbild `plaene/ostsee.js`):

| Feld | Inhalt |
|---|---|
| `id`, `name`, `bereit` | Kennung (in `S.plan`), Anzeigename, spielbar ja/nein |
| `versteckt` | `true`: fehlt in der Planwahl, läuft aber mit `?plan=…`, gemerkter Wahl oder gespeicherter Partie |
| `meta`, `untertitel` | Text auf der Planwahl und im Startbildschirm |
| `sonderfelder` | Aufzählung der geprüften Sonderfelder im Startbildschirm („Mit Sonderfeldern: … werden geprüft.“); fehlt sie: „Wartefelder und Durchfahrten“ |
| `bild` | `{ vektor, scan, alt, vorschau }`: Planbild (SVG als Standard, `?original` zeigt den Scan), Alt-Text, Bild für die Planwahl |
| `karteBild(nr)` | Pfad zum Bild der Ereigniskarte `nr` |
| `daten` | Objekt oder Funktion mit den Globalen des Plans: `BOARD`, `EREIGNISKARTEN`, `SONDERFELDER`, `RICHTUNGEN_GESPERRT`, `RICHTUNGEN_DAN`, `RICHTUNGEN_SPEZIAL`, `RICHTUNGEN_KEIN_DURCHQUEREN`, `STURMGEBIETE`, `ORTSGEBIETE` und die Abfragen `sturmgebietVon`, `sturmgebieteVon`, `ortsgebietVon`. Die Ostsee braucht das Feld nicht, weil ihre Dateien (`data.js`, `sonderfelder.js`, `richtungen.js`, `sturmgebiete.js`) die Globalen seit Stufe A selbst setzen. |
| `vorbereiten(B)` | Läuft vor dem Kern: Lage des Rasters auf dem Bild (`B.bild`, `B.cell`, `B.kompass` für die Windrose, `B.original`) und Handkorrekturen am Raster |
| `start` | `{ hafen, felder: [[r, c], …], wind, windText }`: Starthafen, bevorzugte Startfelder, Startwind (0 = N … 6 = W) |
| `ziel` | Zielhafen (Sieg: alle Etappen und zurück dorthin) |
| `windkarten` | Windkarten in fester Reihenfolge (die Spielstände speichern die Nummer): Winddrehungen `{ dreh }`, Sturmwarnungen `{ setze, sturm }` |
| `sturmVonKarte` | Sturmkarte (Wert `sturm`) → Gebiet in `STURMGEBIETE`, `alle: 'alle'` für den Sturm überall |
| `orte` | Ortsbezüge der Ereigniskarten: `nyhavn` (042, Hafen als Etappe), `shelter` (039), `belt` und `beltTitel` (035, Ortsgebiet) |
| `kartenHinweise` | Hinweistexte der Kartenfach-Karten mit Ortsbezug (039, 035) |
| `umbenannt` | Alte Hafennamen → neue, für alte Spielstände |
| `demo` | Routen, Positionen und letzter Hafen für die Szenen (`?szene=…`) |
| `ohneOrt` | Kartennummern mit Ortsbezug, deren Ort das Paket noch nicht kennt: Sie kommen ins Kartenfach und wirken nicht |
| `hv` | `{ h0 }` für die Feldnamen in der Prüfansicht (`?pruefen`): h = c − h0 + 1. Ostsee h0 = 3 (Standard), Schottland 0 |

Das Raster hat dieselben Zeichen wie die Ostsee: `.` Wasser, `#` Land, `~` Untiefe, `H` Hafen, `R` Wartefeld, `F` Durchfahrt, `T` Verkehrstrennung. Die Wirkung der Ereigniskarten (Kartennummer → Aktion, `WIRKUNG` in `kern/spiel.js`) gilt für jeden Plan. Ein neues Paket braucht deshalb Karten mit denselben Nummern und Wirkungen.

**Paket Schottland (FR-12 Stufe 3):** datengetrieben. `python3 app/werkzeuge/schottland-paket.py` erzeugt aus `plan/schottland/raster.json`, dem Planbild, den von Dan freigegebenen Kartentexten (`plan/schottland/karten/ereigniskarten-zusammenstellung.md`) und den Bildern `CHAT-GPT/Graphics/S-NNN.png` die Datei `plaene/schottland-daten.js` und die Bilder unter `assets/schottland/`. Es gilt die gestreckte Fassung, die Dan gewählt hat (Vorschau aus `schottland-vorschau-gestreckt.png`). Danach `sh app/werkzeuge/version.sh`. Die Durchfahrten (Kanal) leitet es aus dem Raster ab: zusammenhängende `F`-Felder mit den angrenzenden `R`-Feldern als Wartefeldern. Fehlt ein Kartenbild, zeigt die App `assets/schottland/karten/platzhalter.jpg`. Vorerst aus, bis Dan entscheidet: Gefahren und Sturmgebiete (Sturmwarnungen für ein Gebiet treffen niemanden, „alle“ gilt), Orte der Karten 035, 039 und 042.

**Neues Paket anlegen:**
1. Daten als eigene Datei laden, ohne die Ostsee-Globalen zu überschreiben (Vorbild `plaene/schottland-daten.js` mit `window.OS_PLANDATEN.<id>`). Das Paket gibt sie als `daten` weiter.
2. `plaene/<id>.js` ausfüllen und `bereit: true` setzen.
3. Die Skripte in `index.html` nach `plaene/ostsee.js` und vor `kern/regeln.js` einbinden, dann `sh app/werkzeuge/version.sh`. Der Service Worker nimmt neue Dateien unter `app/` von selbst in seine Liste.
4. Bild und Karten unter `assets/<id>/`.
5. Probe: `node app/kern/tests/kern.test.js`, Selbsttest mit `?plan=<id>`.

## Für Entwicklung und Design

- `?tisch`: alter Prototyp mit iPad und zwei iPhones auf einer Seite (Demo).
- `?werkbank`: im Hot-Seat oben rechts nächster Wurf, nächste Ereigniskarte und nächste Windkarte wählen (für die Abnahme).
- `?hotseat&szene=karte|ziehen|gesetzt|wind|sturm|kutterstag|gegen|wechsel|sieg|start`: Hot-Seat-Zustände zum Anschauen (wird nicht gespeichert).
- `?geraet=iphone&skipper=0` in einem zweiten Tab: Handy, das mit dem Plan-Tab verbunden ist (BroadcastChannel, nur derselbe Browser).
- `?hand&pendel` / `?pendel`: WebRTC-Kopplung zwischen zwei Fenstern ohne Kamera (in Safari zwei Fenster, nicht zwei Tabs: Safari hält Tabs im Hintergrund an). `?ohnekamera`: Codes von Hand einfügen. In der Konsole simuliert `OSTSEE.rtcHand.abbruch()` einen Verbindungsabbruch.
- `?geraet=ipad&pruefen`: Prüfansicht für Raster, Häfen, Sturm- und Ortsgebiete.
- Tests für den Spielkern: `node app/kern/tests/kern.test.js`.
- `?seed=N`: Selbsttest und neue Partie mit festem Zufall (zum Vergleichen).
- Selbsttest im Browser (z. B. Safari): Server „spieltisch-test“, dann `http://127.0.0.1:8771/?selbsttest&frisch` spielt eine ganze Partie ohne Bedienung. Mit `&pendel` und einem zweiten Fenster `?hand&pendel&selbsttest` auch Kopplung, Abbruch und Neuladen. Die Protokolle landen in `app/werkzeuge/protokolle/`.
