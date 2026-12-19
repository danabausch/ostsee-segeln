# So spielt ihr die erste Version

Ostsee-Segeln, Stufe A, Stand 2026-12-19. Ein iPad, beide Skipper spielen abwechselnd darauf (Hot-Seat).

## Heute Morgen: Hot-Seat auf dem iPad (Heim-WLAN)

1. **Mac:** In Claude Code die Startkonfiguration **„spieltisch-lan“** starten. Oder im Terminal im Projektordner:

   ```
   node app/werkzeuge/server.mjs --lan
   ```

   Der Server zeigt die Adresse an, zum Beispiel `Im WLAN: http://192.168.1.180:8770/`. Mac und iPad müssen im selben WLAN sein, und der Mac muss wach bleiben.
2. **iPad:** In Safari genau diese Adresse öffnen. iPad quer halten.
3. **iPad wach halten:** Einstellungen → Anzeige & Helligkeit → Automatische Sperre → **Nie** (nach dem Spielen zurückstellen).
4. Spielen wie unten beschrieben. Der Spielstand bleibt auf dem iPad, auch wenn Safari geschlossen wird.

**Wenn das iPad einen alten Stand zeigt** (z. B. eine Änderung von heute Nacht fehlt):
- Seite neu laden (Pfeil in der Adresszeile). Der Server liefert jede Datei frisch aus, ein Neuladen genügt normalerweise.
- Hilft das nicht: Safari-Tab schliessen und die Adresse neu öffnen.
- Letzter Ausweg: Einstellungen → Apps → Safari → Erweitert → Website-Daten → Eintrag mit der Mac-Adresse löschen. **Achtung:** Das löscht auch den gespeicherten Spielstand.

Am Mac allein geht es auch: Startkonfiguration „spieltisch-test“ und dann `http://127.0.0.1:8771/` im Browser.

## Neues Spiel

1. Namen eintragen, Yachtfarbe wählen.
2. Variante: **Normal** (10 Häfen, 2 Spi) oder **Schnell** (8 Häfen, 3 Spi). Für einen ersten Test ist Schnell gut.
3. Sitzordnung: **Nebeneinander** (das Logbuch steht immer unten) oder **Gegenüber** (das Logbuch dreht sich zum Skipper, der dran ist; Skipper 2 sitzt oben).
4. Beide tippen auf **Würfeln**. Der höhere Wurf beginnt, bei Gleichstand würfelt ihr noch einmal.
5. **Häfen ziehen und auslaufen**: Jeder bekommt seine Hafenkarten aus dem gemeinsamen Stapel (ohne Kiel). Die farbigen Würfel auf dem Plan zeigen die Häfen. Beide Yachten liegen in Kiel, der Wind kommt aus West.

## Ein Zug

Unten liegt das **Logbuch** des Skippers, der dran ist: Route (am Griff ziehen ändert die Reihenfolge), Mast und Segelsack, rechts der Steuerstand.

1. **Spi setzen** (wenn gewünscht): Plättchen aus dem Segelsack antippen oder an den Mast ziehen. Dann zählt der Wurf doppelt.
2. **Würfeln.**
3. Bei **6** liegt die Ereigniskarte auf dem Plan, die Anweisung steht im Steuerstand. Mit dem Knopf führt die App sie aus. Karten mit späterer Wirkung kommen ins Kartenfach (oben im Logbuch, antippen zeigt sie gross).
4. **Ziehen:** Das Logbuch klappt zu, der Plan zoomt auf die Yacht. Gelbe Punkte zeigen, wohin ihr kommt (mit Wind und Kursänderungen, aber ohne Sonderfelder). Feld antippen setzt die Yacht. Die App prüft nicht hart. Gezogen wird wie am Brett von Hand. Ein weisser Ring markiert einen eigenen Etappenhafen in Reichweite.
5. **Zug fertig.** Bei einer **5** dreht danach der Wind (Windkarte auf dem Plan). Bei einer **Sturmwarnung** färbt die App das Gebiet ein, und alle Yachten darin laufen den nächstgelegenen Hafen an. Liegen zwei Häfen gleich weit weg, wählt der Skipper. Wer das Kutterstag hat, tippt einen gelben Punkt an (bis 3 Felder) oder läuft doch in den Hafen.
6. Ein Schild sagt, wer jetzt dran ist. **Los** tippen und das iPad weitergeben (oder drehen).

Ein erreichter Etappenhafen wird im Logbuch abgehakt. Wer alle Etappen hat und zurück in Kiel ist, gewinnt.

Links am Rand: Sitzordnung umschalten, zur Yacht zoomen und zurück, **Neues Spiel**.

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

- Strömung (009, 014, 023, 032) und Fischerruten (017): erst 6 Felder ziehen, dann 2 Felder versetzen bzw. 3 Felder ausweichen (Backbord oder Steuerbord, ohne Wind). Endet das auf Land oder Untiefe, bleibt die Yacht stehen, und man setzt im nächsten Zug aus.
- Karten, die erst später wirken (003, 035, 036, 039, 043, 044), Hafen streichen (020, 029), Nyhavn (042) und die Sprung-Karten (008, 016, 022, 031): Die 6 verfällt. 005 „Setzen …“: 6 Felder ziehen.
- Nyhavn bleibt im Kartenfach. Wann der Skipper will, wählt er im Steuerstand, welche Etappe København ersetzt. Ist København schon Etappe, verfällt die Karte.
- Ist nach dem Wurf kein Feld erreichbar, bleibt die Yacht liegen („Zug fertig“ geht dann ohne Ziehen).
- Im Hafen dürfen mehrere Yachten liegen (Frage 15 an Dan).

## Gerätetest: iPhones als Logbuch (noch nicht auf echten Geräten geprüft)

Die iPhones können als Logbuch dazukommen. Das Spiel auf dem iPad allein funktioniert weiter wie bisher.

**Vorher nötig:** Kamera und Offline-Speicher gehen auf iPad und iPhone nur über eine **sichere Adresse (HTTPS)**. Welchen Weg ihr nehmt (eigenes Zertifikat vom Mac oder Hosting), entscheidet Dan. Erst danach klappt der Test.

Ablauf (angelehnt an die 10 Schritte in `versuch/BERICHT.md`, hier mit dem echten Spiel):

1. **iPad vorbereiten:** Automatische Sperre auf **Nie**. Für den Zug-Test: Persönlichen Hotspot ein, Mobilfunkdaten aus. Beide iPhones ins Hotspot-WLAN.
2. **Auf allen drei Geräten** die Spieladresse in Safari öffnen (noch mit Netz). Auf den iPhones mit `?hand` am Ende, zum Beispiel `https://…/index.html?hand`. Dann „Teilen → Zum Home-Bildschirm“ und die App einmal öffnen.
3. **iPad:** Spiel öffnen, ein neues Spiel starten. Links am Rand **Handys koppeln**, bei Dan **Koppeln**. Kamera erlauben, ein QR-Code erscheint.
4. **iPhone von Dan:** App öffnen, **Code scannen**, Kamera erlauben, den QR auf dem iPad scannen. Das iPhone zeigt dann seinen eigenen Code. Diesen vor die Kamera des iPads halten.
5. Auf dem iPad steht bei Dan **verbunden**, auf dem iPhone erscheint Dans Logbuch. Dasselbe mit Nicole.
6. **iPhone sperren**, 10 Sekunden warten, entsperren. Das Logbuch muss sich von selbst wieder verbinden (kurz ein gelbes Band „verbinde neu …“). Dasselbe mit 2 Minuten.
7. **Zur anderen App wechseln**, 1 Minute warten, zurück. Notieren, ob es sich wieder verbindet.
8. **App ganz schliessen** (nach oben wischen) und neu öffnen. Sie muss sich ohne neuen Scan verbinden.
9. **30 Minuten spielen**, iPhones zwischendurch sperren wie im Zug. Am Ende Schritt 6 wiederholen.
10. **Notieren**, was nicht ging, und an den COORDINATOR geben.

Wichtig: Das iPad muss wach bleiben, und die Spielseite muss offen sein. Lädt das iPad neu oder geht es in den Ruhezustand, müssen beide iPhones neu koppeln.

## Offline und Versionen

- `sw.js` speichert alle Dateien. Zu Hause kommt immer der aktuelle Stand, ohne Verbindung zur Quelle alles aus dem Speicher. Auf dem Mac (localhost) ist er nur mit `?sw` aktiv.
- Nach jeder Änderung an Dateien in `app/`: `sh app/werkzeuge/version.sh`. Das setzt die Versionsnummer an alle Einbindungen in `index.html` und erneuert die Dateiliste des Service Workers, sonst zeigt Safari einen alten Stand.

## Für Entwicklung und Design

- `?tisch`: alter Prototyp mit iPad und zwei iPhones auf einer Seite (Demo).
- `?werkbank`: im Hot-Seat oben rechts nächster Wurf, nächste Ereigniskarte und nächste Windkarte wählen (für die Abnahme).
- `?hotseat&szene=karte|ziehen|gesetzt|wind|sturm|kutterstag|gegen|wechsel|sieg|start`: Hot-Seat-Zustände zum Anschauen (wird nicht gespeichert).
- `?geraet=iphone&skipper=0` in einem zweiten Tab: Handy, das mit dem Plan-Tab verbunden ist (BroadcastChannel, nur derselbe Browser).
- `?hand&pendel` / `?pendel`: WebRTC-Kopplung zwischen zwei Fenstern ohne Kamera (in Safari zwei Fenster, nicht zwei Tabs: Safari hält Tabs im Hintergrund an). `?ohnekamera`: Codes von Hand einfügen. In der Konsole simuliert `OSTSEE.rtcHand.abbruch()` einen Verbindungsabbruch.
- `?geraet=ipad&pruefen`: Prüfansicht für Raster, Häfen, Sturm- und Ortsgebiete.
- Tests für den Spielkern: `node app/kern/tests/kern.test.js`.
- Selbsttest im Browser (z. B. Safari): Server „spieltisch-test“, dann `http://127.0.0.1:8771/?selbsttest&frisch` spielt eine ganze Partie ohne Bedienung. Mit `&pendel` und einem zweiten Fenster `?hand&pendel&selbsttest` auch Kopplung, Abbruch und Neuladen. Die Protokolle landen in `app/werkzeuge/protokolle/`.
