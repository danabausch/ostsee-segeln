// Automatisch erzeugt aus dem erweiterten Spielfeld-PNG (links bis 9°00' Ost erweitert, 60 × 41 Felder), Hafenkarten.docx und Ereigniskarten-Excel.
// Raster und Hafenfelder sind automatisch erkannt: von Dan zu pruefen.
// Zeichen: . Wasser, ~ Untiefe, # Land, H Hafen, R rotes Wartefeld, F schwierige Durchfahrt, T Verkehrstrennungsgebiet
window.BOARD={"cols": 60, "rows": 41, "bild": {"w": 7283, "h": 5315}, "cell": {"x0": -0.025894137031443085, "y0": 0.0333584195672625, "w": 0.016686667582040366, "h": 0.022784571966133583}, "kompass": {"x": 0.7962353700398187, "y": 0.179}, "original": {"x0": 0.0269119868186187, "x1": 1.0}, "grid": ["#####################...................~#######R###########", "################~###~................H#..#######RR##########", "###############.~#H#...................#######.#############", "##############H...................~H...######.F##F##F#######", "##############......~....~........##....#######F.F#F#.######", "##############........TT.........####H.H#######.##F##RR#####", "##############~......TTT.~H....H~~####...##RR.FF##.FFRR###.#", "##############~~H...TTT~....###~#~###....##RR##F.#F##RR#...~", "##############....H.TT......##~~~~###H...H####F...FF#.##....", "###########~......#........###~~~#####....###F.##.##F##~....", "############......H.......H#######~###.....########.###.....", "############..H......~H.~######~#~~###.....#####RR#####.....", "#######H###H...........H###############.....#####R#####.....", "########FR..............###############H...H############....", "##########...~##..H......##########.......##############H...", "########HFR.H####~~#.....#########......H#.##############...", "#######FF#~######~~H.....#########H........############H....", "########R##########H.....##########......H~####H..H.~##.....", "#######..~###########...~#############...~..H~..........TT..", "########...##########~..H############H..~~.............TTT..", "########..H##########H...H.#########......~...........TTT...", "########H..##########.........H####~.................TTT...H", "#######~....~~#######....H.....~##HH................TTT....#", "#######.......#######.H.........####RR.............TTT.....#", "#######RR#.....H###HR.#.........~H##F###..........TTT.....H#", "######H#FF#.......R#..#.........RFFF##.H..........TT........", "#########HF##..H..~..#...##.H...#.FF#.......................", "########F#R.#.......~#..####...R####R.......................", "#######FFR.......#H.##..H#######.###........................", "######H###~......~..#...#########H#.........................", "############........H.....#######F~.........................", "############H..............H##~H.R~.............##..........", "###########.#................~~......TT.........~~~.........", "##########.##....................H..TTT.........##~##.......", "########..##.............#.........TTT..~.....RR##~HH.......", "##########HH.##.~.......###.......TTT...###~~#FF####........", "###############H...#.....RH.......TT...~~##~##F.#####.......", "###############H####~~~H#.............~~######H###~~H~......", "##############RH#########............~#########.F#..........", "#########################...........H############R..........", "########################.......H..#H##############.........."], "harbors": [{"n": "Århus", "reg": "JYLLAND", "r": 3, "c": 14, "sicher": true}, {"n": "Ebeltoft", "reg": "JYLLAND", "r": 2, "c": 18, "sicher": true}, {"n": "Tunø", "reg": "", "r": 7, "c": 16, "sicher": true}, {"n": "Langør", "reg": "SAMSØ", "r": 8, "c": 18, "sicher": false}, {"n": "Ballen", "reg": "SAMSØ", "r": 10, "c": 18, "sicher": true}, {"n": "Endelave", "reg": "", "r": 11, "c": 14, "sicher": true}, {"n": "Juelsminde", "reg": "JYLLAND", "r": 12, "c": 11, "sicher": true}, {"n": "Odden", "reg": "SJÆLAND", "r": 6, "c": 26, "sicher": true}, {"n": "Hundested", "reg": "SJÆLAND", "r": 6, "c": 31, "sicher": true}, {"n": "Røsnæs", "reg": "SJÆLAND", "r": 11, "c": 22, "sicher": true}, {"n": "Havensø", "reg": "SJÆLAND", "r": 10, "c": 26, "sicher": true}, {"n": "Kalundborg", "reg": "SJÆLAND", "r": 12, "c": 23, "sicher": true}, {"n": "Vejle", "reg": "JYLLAND", "r": 12, "c": 7, "sicher": true}, {"n": "Frederica", "reg": "JYLLAND", "r": 15, "c": 8, "sicher": true}, {"n": "Korshavn", "reg": "FYN", "r": 14, "c": 18, "sicher": true}, {"n": "Bogense", "reg": "FYN", "r": 15, "c": 12, "sicher": true}, {"n": "Kerteminde", "reg": "FYN", "r": 16, "c": 19, "sicher": true}, {"n": "Korsør", "reg": "SJÆLAND", "r": 19, "c": 24, "sicher": true}, {"n": "Nyborg", "reg": "FYN", "r": 20, "c": 21, "sicher": true}, {"n": "Agersø", "reg": "", "r": 20, "c": 25, "sicher": true}, {"n": "Assens", "reg": "FYN", "r": 20, "c": 10, "sicher": true}, {"n": "Årøsund", "reg": "JYLLAND", "r": 21, "c": 8, "sicher": true}, {"n": "Næstved", "reg": "SJÆLAND", "r": 21, "c": 30, "sicher": true}, {"n": "Omø", "reg": "", "r": 22, "c": 25, "sicher": true}, {"n": "Lohals", "reg": "LANGELAND", "r": 23, "c": 22, "sicher": true}, {"n": "Åbenrå", "reg": "JYLLAND", "r": 25, "c": 6, "sicher": true}, {"n": "Flensburg", "reg": "SCHL-HOLST.", "r": 29, "c": 6, "sicher": true}, {"n": "Sønderborg", "reg": "ALS", "r": 26, "c": 9, "sicher": true}, {"n": "Fåborg", "reg": "FYN", "r": 24, "c": 15, "sicher": true}, {"n": "Svendborg", "reg": "FYN", "r": 24, "c": 19, "sicher": true}, {"n": "Søby", "reg": "ÆRØ", "r": 26, "c": 15, "sicher": true}, {"n": "Fejø", "reg": "", "r": 26, "c": 28, "sicher": true}, {"n": "Marstal", "reg": "ÆRØ", "r": 28, "c": 18, "sicher": true}, {"n": "Nakskov", "reg": "LOLLAND", "r": 28, "c": 24, "sicher": true}, {"n": "Kappeln", "reg": "SCHL-HOLST.", "r": 33, "c": 10, "sicher": true}, {"n": "Damp", "reg": "SCHL-HOLST.", "r": 33, "c": 12, "sicher": true}, {"n": "Eckenförde", "reg": "SCHL-HOLST.", "r": 35, "c": 10, "sicher": true}, {"n": "Bagenkop", "reg": "LANGELAND", "r": 30, "c": 20, "sicher": true}, {"n": "Rødby", "reg": "LOLLAND", "r": 31, "c": 27, "sicher": true}, {"n": "Nysted", "reg": "LOLLAND", "r": 31, "c": 31, "sicher": true}, {"n": "Heiligenhafen", "reg": "SCHL-HOLST.", "r": 37, "c": 23, "sicher": true}, {"n": "Burg", "reg": "FEHMARN", "r": 36, "c": 26, "sicher": true}, {"n": "Kühlungsborn", "reg": "MECKLENBURG", "r": 40, "c": 31, "sicher": true}, {"n": "Gedser", "reg": "FALSTER", "r": 33, "c": 33, "sicher": true}, {"n": "Nykøbing", "reg": "FALSTER", "r": 29, "c": 33, "sicher": true}, {"n": "Warnemünde", "reg": "MECKLENBURG", "r": 39, "c": 36, "sicher": true}, {"n": "Klintholm", "reg": "MØN", "r": 25, "c": 39, "sicher": true}, {"n": "Vordingborg", "reg": "SJÆLAND", "r": 24, "c": 33, "sicher": true}, {"n": "Stralsund", "reg": "MECKLENBURG", "r": 37, "c": 46, "sicher": true}, {"n": "Præstø", "reg": "SJÆLAND", "r": 22, "c": 34, "sicher": true}, {"n": "Rødvig", "reg": "SJÆLAND", "r": 19, "c": 37, "sicher": true}, {"n": "Køge", "reg": "SJÆLAND", "r": 16, "c": 34, "sicher": true}, {"n": "Skanør", "reg": "SKÅNE LÄN", "r": 17, "c": 41, "sicher": true}, {"n": "Trelleborg", "reg": "SKÅNE LÄN", "r": 18, "c": 44, "sicher": true}, {"n": "Smygehavn", "reg": "SKÅNE LÄN", "r": 17, "c": 47, "sicher": true}, {"n": "Ystad", "reg": "SKÅNE LÄN", "r": 17, "c": 50, "sicher": true}, {"n": "Skillinge", "reg": "SKÅNE LÄN", "r": 16, "c": 55, "sicher": true}, {"n": "Simrishamn", "reg": "SKÅNE LÄN", "r": 14, "c": 56, "sicher": true}, {"n": "Malmö", "reg": "SKÅNE LÄN", "r": 13, "c": 43, "sicher": true}, {"n": "Landskrona", "reg": "SKÅNE LÄN", "r": 8, "c": 41, "sicher": true}, {"n": "Helsingborg", "reg": "SKÅNE LÄN", "r": 5, "c": 39, "sicher": true}, {"n": "Mölle", "reg": "SKÅNE LÄN", "r": 1, "c": 37, "sicher": true}, {"n": "Dragør", "reg": "AMAGER", "r": 13, "c": 39, "sicher": true}, {"n": "København", "reg": "SJÆLAND", "r": 15, "c": 40, "sicher": false}, {"n": "Rungsted", "reg": "SJÆLAND", "r": 8, "c": 37, "sicher": true}, {"n": "Helsingør", "reg": "SJÆLAND", "r": 5, "c": 37, "sicher": true}, {"n": "Gilleleje", "reg": "SJÆLAND", "r": 3, "c": 35, "sicher": true}, {"n": "Sassnitz", "reg": "RÜGEN", "r": 34, "c": 51, "sicher": true}, {"n": "Gager", "reg": "RÜGEN", "r": 37, "c": 52, "sicher": true}, {"n": "Hammerhavn", "reg": "BORNHOLM", "r": 21, "c": 59, "sicher": true}, {"n": "Rønne", "reg": "BORNHOLM", "r": 24, "c": 58, "sicher": true}, {"n": "Kiel", "reg": "SCHL-HOLST.", "r": 38, "c": 15, "sicher": false}]};
window.EREIGNISKARTEN=[
 {
  "nr": "001",
  "titel": "Patentochterbesuch",
  "text": "Unterwartet besucht Dich Deine Patentochter. Ihr machts Euch im Cockpit für einen Klönschnack gemütlich.",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "002",
  "titel": "Dichter Nebel",
  "text": "Nebel legt sich auf die See. Dank GPS und AIS könnt Ihr auch im engen Fahrwasser sicher manöverieren.",
  "anweisung": "Setzen und noch einmal würfeln."
 },
 {
  "nr": "003",
  "titel": "Fass-Sauna",
  "text": "Der Hafen überrascht Euch mit einer Fass-Sauna. Die Crew kommt nach dem morgendlichen Saunagang tiefenentspannt aufs Boot zurück und vollbringt ein perfektes Auslaufmanöver.",
  "anweisung": "Beim Auslaufen aus dem nächsten Hafen gewürfelte Augenzahl verdoppeln."
 },
 {
  "nr": "004",
  "titel": "Ruder festgefahren",
  "text": "Um den Aus- und Einsteig zu vereinfachen, legt Ihr wider besseres Wissen mit dem Heck an der Mole an. Dabei setzt Ihr das Ruder in den Schlick. Ihr müsst das Schiff nochmals umlegen.",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "005",
  "titel": "Aquarium",
  "text": "Es sind 6 Beaufort und mehr Wind angesagt. Anstatt auszulaufen beschliesst Du mit Deiner Crew das Aquarium zu besuchen.",
  "anweisung": "Setzen und im nächsten Hafen 1 x ausetzen."
 },
 {
  "nr": "006",
  "titel": "Gute Navigation",
  "text": "Ihr habt die Tagesroute inkl. der Stromversetzung optimal geplant.",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "007",
  "titel": "Cocktail-Pause",
  "text": "Ihr geniesst die warme Sonne und die kühlen Drinks. Von Weiterfahrt ist keine Rede.",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "008",
  "titel": "Delikat Essen",
  "text": "Du recherchierst erfolgreich und entdeckst am nächsten Etappenziel ein ausgezeichnetes Restaurant. Motiviert läuft die Crew diesen Hafen direkt an.",
  "anweisung": "Rücke vor bis zum nächsten eingeplanten Hafen."
 },
 {
  "nr": "009",
  "titel": "Stromversetzung",
  "text": "Da hilft alle Elektronik nichts.",
  "anweisung": "Der Strom hat Dich 2 Kästchen nach Süd versetzt."
 },
 {
  "nr": "010",
  "titel": "Gut Gefunkt",
  "text": "Im Dunkeln und unter Segeln erkennst Du rechtzeitig die Positionslichter eines Frachters. Du funkst ihn an und der Offizier gibt Dir Wegrecht.",
  "anweisung": "Setzen und noch einmal würfeln."
 },
 {
  "nr": "011",
  "titel": "Erfolgreiche Kreuz",
  "text": "Erfolgreich fährst Du achtzehn Wenden und kommst im engen Fahrwasser gut voran.",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "012",
  "titel": "Brücke geschlossen",
  "text": "Du wartest, bis sich eine Brücke zur Durchfahrt öffnet",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "013",
  "titel": "Pippilotta",
  "text": "Direkt nach der Hafenausfahrt schneidet Euch Pippilotta den Weg ab und setzt sich Euch vor den Bug. Das lasst Ihr Euch nicht gefallen.",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "014",
  "titel": "Stromversetzung",
  "text": "Koppeln was das Zeug hält.",
  "anweisung": "Der Strom hat Dich 2 Kästchen nach West versetzt."
 },
 {
  "nr": "015",
  "titel": "Geschaukelter Gemüsekuchen",
  "text": "Bei anstänigem Seegang kriegt der Küchenjunge dennoch einen leckeren Gemüsekuchen gebacken. Alle sind frisch gestärkt.",
  "anweisung": "Zusätzlich 2 Kästchen vorrücken."
 },
 {
  "nr": "016",
  "titel": "Kaffee ist alle",
  "text": "Trotz gründlichster Nachforschung ist keine Bohne Kaffee mehr zu finden. Es bleibt nur eine Lösung.",
  "anweisung": "Zurück zum letzten Hafen"
 },
 {
  "nr": "017",
  "titel": "Drei Fischerruten",
  "text": "Ein Fischerboot steuert demonstrative in Deinen Kurs, stoppt auf und drei Ruten werden ausgeworfen.",
  "anweisung": "Weiche gemäss dem letzen Kurs drei Kästchen 90° nach Backbord oder Steuerbord aus."
 },
 {
  "nr": "018",
  "titel": "Gut getrimmt",
  "text": "Bei starkem Wind trimmt Ihr Euer Schiff optimal und kommt gut durch die Wellen.",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "019",
  "titel": "Captains Crèpes",
  "text": "Der Captain sorgt mit seinen Crèpes für Überraschung. Ihr dehnt das Frühstück genüsslich aus.",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "020",
  "titel": "Proviant",
  "text": "Ihr habt so grosszügig Proviant gebunkert, dass Ihr problemlos einen Hafen auslassen könnt.",
  "anweisung": "Streiche den nächsten Hafen aus Deiner Route und setze Deinen Kurs auf den darauffolgenden Hafen ab."
 },
 {
  "nr": "021",
  "titel": "Boje über Bord",
  "text": "Nach einer guten Crew-Instruktion fährst Du ein fast perfektes \"Boje über Bord\"-Manöver.",
  "anweisung": "Setzen und noch einmal würfeln."
 },
 {
  "nr": "022",
  "titel": "Winsch will nicht mehr",
  "text": "Bei steifer Brise streikt plötzlich die Backbord-Winsch. Für die Reparatur brauchst Du ruhiges Wasser.",
  "anweisung": "Laufen direkt den nächstgelegenen Hafen an."
 },
 {
  "nr": "023",
  "titel": "Stromversetzung",
  "text": "Kurz entspannt, schon ist es passiert.",
  "anweisung": "Der Strom hat Dich 2 Kästchen nach Nord versetzt."
 },
 {
  "nr": "024",
  "titel": "Die Enkelin Jesu",
  "text": "Ihr erfahrt vom lokalen Pastor wo die Enkelin Jesu wohnt. Mit göttlichem Segen geht alles schneller.",
  "anweisung": "Zusätzlich 2 Kästchen vorrücken."
 },
 {
  "nr": "025",
  "titel": "Leichtwindsegel",
  "text": "Perfekt setzt ihr beim abflauenden Wind rechtzeiting den Gennaker",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "026",
  "titel": "Steife Brise",
  "text": "Perfekt getrimmt steuerst Du enstpannt Dein Schiff über die Ostsee. Doch. Läuft.",
  "anweisung": "Zusätzlich 3 Kästchen vorrücken."
 },
 {
  "nr": "027",
  "titel": "Kurze Welle und gegen den Wind",
  "text": "Bei kurzer Welle versucht Ihr gegen den Wind aufzukreuzen. Bald schlägt die Seekrankheit zu. Ihr kämpft Euch tapfer in gleichmässigere See.",
  "anweisung": "Nur 1 Kästchen vorrücken."
 },
 {
  "nr": "028",
  "titel": "Riss im Gennaker",
  "text": "Beim setzen des Gennackers hat sich der Bergeschlauch im Segel verhakt. Es gibt einen Riss, den Ihr aber geschickt vernähen könnt.",
  "anweisung": "1 x ausetzen."
 },
 {
  "nr": "029",
  "titel": "Leuchtfeuer",
  "text": "Der Wind weht konstant. Ihr kommt mit den Leuchtfeuern so gut klar, dass Ihr Euch entscheidet auch im Dunkeln noch weiter zu segeln.",
  "anweisung": "Streiche den nächsten Hafen aus Deiner Route und setze Deinen Kurs auf den darauffolgenden Hafen ab."
 },
 {
  "nr": "030",
  "titel": "Federschiff",
  "text": "Im engen Fahrwasser unter Vollzeugs kreuzt Euch ein Federschiff. Der starke Schwell nimmt Euch die letzte Fahrt aus dem Schiff.",
  "anweisung": "Nur 1 Kästchen vorrücken."
 },
 {
  "nr": "031",
  "titel": "Kurs liegt an",
  "text": "Der Wind steht gut. Unter Gennaker rauscht Ihr Eurem Zielhafen entgegen.",
  "anweisung": "Rücke vor bis zum nächsten eingeplanten Hafen."
 },
 {
  "nr": "032",
  "titel": "Stromversetzung",
  "text": "Manchmal hilft halt nur noch ein Bier!",
  "anweisung": "Der Strom hat Dich 2 Kästchen nach Ost versetzt."
 },
 {
  "nr": "033",
  "titel": "Trocken gefallen",
  "text": "Du machst die letzte Ginflasche alle. Hast Du noch eine heimliche Reserve?",
  "anweisung": "Eine \"Runde\" an alle Mitspielenden spendieren oder 1 x ausetzen"
 },
 {
  "nr": "034",
  "titel": "Gewitter",
  "text": "Ein Gewitter zieht auf. Du reffst die Segel rechzeitig und machst trotz Schauerböen gute Fahrt.",
  "anweisung": "Zusätzlich 2 Kästchen vorrücken."
 },
 {
  "nr": "035",
  "titel": "Grosse Belt-Passage",
  "text": "Strömung und Wind stimmen perfekt und Du segelst mit 9kn unter der \"Grossen Belt\"-Brücke durch.",
  "anweisung": "Im Grossen Belt (nördlich Lohlas, südlich Samsö), 3 Felder nach Norder oder Süden vorrücken, auch über die Fährlinie."
 },
 {
  "nr": "036",
  "titel": "Strom will nicht",
  "text": "Leider fliesst aus dem Sicherungskasten keinen Strom. Du musst das Schiff 2x umlegen.",
  "anweisung": "Im nächsten Hafen 1x aussetzen"
 },
 {
  "nr": "037",
  "titel": "Bäcker Börke",
  "text": "Das Wetter will nicht so richtig. Nebel und wenig Wind. Ihr geniesst den feinen Kuchen von Bäcker Börke und lasst Euch Zeit.",
  "anweisung": "Nur 1 Kästchen vorrücken."
 },
 {
  "nr": "038",
  "titel": "Frische Brötchen",
  "text": "Am morgen hast Du für die Crew frische Brötchen organisiert. Die Motivation hält den ganzen Tag.",
  "anweisung": "Bei diesem und dem nächsten Zug zusätzlich 2 Kästchen vorrücken"
 },
 {
  "nr": "039",
  "titel": "Shelter",
  "text": "Du willst das beste Schiff in der Ostsee haben und fährst nach Fehmarn, um bei Martin die Shelti zu chartern.",
  "anweisung": "Sobald Du Burg auf Fehmarn angelaufen hast, kannst Du bei jedem Zug zusätzlich 1 Kästchen vorrücken."
 },
 {
  "nr": "040",
  "titel": "Bornierter Schweizer",
  "text": "Du kochst aus Rumpsteaks ein leckeres Gulasch und wirst als bornierter Schweizer betitelt. Fair ist fair, aber dann soll die Crew doch alleine segeln…",
  "anweisung": "Bei diesem und dem nächsten Zug je ein Kästchen weniger vorrücken"
 },
 {
  "nr": "041",
  "titel": "Ingwer-Hühnchen",
  "text": "Der Alte zaubert in der Kombüse ein leckeres Ingwer-Hühnchen herbei. Jedes kalte Wetter ist vergessen.",
  "anweisung": "Zusätzlich 2 Kästchen vorrücken."
 },
 {
  "nr": "042",
  "titel": "Nyhavn",
  "text": "Der Captain besteht darauf Nyhvn in Kopenhagen anzulaufen und ihr findet tatsächlich einen Platz.",
  "anweisung": "Du kannst Kopenhangen anlaufen und dafür einen anderen Hafen streichen."
 },
 {
  "nr": "043",
  "titel": "Hilfe unter Seglern",
  "text": "Ihr helft einem Segler sein manöverierunfähiges Boot umzulegen. Beim \"Anlegebier\" gibt er Euch viele regionale Tipps.",
  "anweisung": "Im nächsten Hafen 2 neue Hafenkarten ziehen und auf Wunsch bis zu zwei Destinationen austauschen."
 },
 {
  "nr": "044",
  "titel": "Kutterstag",
  "text": "Euer Schiff hat ein zusätzliches Kutterstag. Mit der kleinen Fock kommt Ihr auch im Strum gut zurecht.",
  "anweisung": "Beim nächsten Sturm der Dich betrifft, musst Du nicht den nächsten Hafen anlaufen, sondern kannst 3 Felder vorrücken."
 }
];
