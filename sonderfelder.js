/* Sonderfelder für Stufe B – VORSCHLAG (USER-INTERACTION), von Dan noch nicht bestätigt.
   Format nach Vorschlag DEV. Raster 60 × 41, Koordinaten [r, c]. Prüfbild: pruefung/sonderfelder-vorschlag.jpg.
   Begründungen und Fragen 17–24: SPIELVERSTAENDNIS.md, „Sonderfelder – Vorschlag für Stufe B“.

   kanten        Nachbarpaare (auch diagonal), die eine Brücke oder Fähre kreuzen: nur mit ungeradem Wurf.
                 linie = id der gezeichneten Linie (siehe linien).
   sperrzonen    richtung 0–7 (N = 0, im Uhrzeigersinn). Die Pfeile auf dem Plan sind doppelt: beideRichtungen = true heisst
                 richtung und Gegenrichtung (0 = Nord und Süd, 2 = Ost und West). gesperrt = Feld mit X (richtung null).
   vtg           laengs 0–3 (Achse N–S, NO–SW, O–W, SO–NW). Alle drei Gebiete: 1 (NO–SW).
   durchfahrten  wartefelder = rote Felder; wartebloecke = zusammenhängende rote Felder, die als 1 Feld zählen.
                 felder = dunkelblaue Felder + Hafenfelder darin; einFeld = sie zählen zusammen als 1 Feld (Anleitung).
   offeneFelder  Feld vor Dragør, frei passierbar (Zusatz).
   korrekturen   Feldzeichen, die die Erkennung falsch hat (von → zu). Noch nicht angewendet (Zusatz).
   linien        Gezeichnete Linien in Feldbruchteilen, nur fürs Zeichnen und Prüfen (Zusatz). */
window.SONDERFELDER = {
 "stand": "2026-12-19",
 "status": "Vorschlag USER-INTERACTION; Sperrzonen von Dan bestätigt (2026-12-19), Durchfahrten nach Dans Feldprüfung Runde 2",
 "raster": "60x41",
 "kanten": [
  {
   "art": "faehre",
   "a": [
    24,
    14
   ],
   "b": [
    24,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    24,
    14
   ],
   "b": [
    25,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    25,
    14
   ],
   "b": [
    24,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    25,
    14
   ],
   "b": [
    25,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    25,
    14
   ],
   "b": [
    26,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    26,
    14
   ],
   "b": [
    25,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    26,
    14
   ],
   "b": [
    26,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    26,
    14
   ],
   "b": [
    27,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    27,
    14
   ],
   "b": [
    26,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    27,
    14
   ],
   "b": [
    27,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    27,
    14
   ],
   "b": [
    28,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    10
   ],
   "b": [
    29,
    11
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    11
   ],
   "b": [
    29,
    12
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    11
   ],
   "b": [
    29,
    11
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    12
   ],
   "b": [
    29,
    13
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    12
   ],
   "b": [
    29,
    12
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    13
   ],
   "b": [
    29,
    14
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    13
   ],
   "b": [
    29,
    13
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    14
   ],
   "b": [
    27,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    14
   ],
   "b": [
    28,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    14
   ],
   "b": [
    29,
    15
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    28,
    14
   ],
   "b": [
    29,
    14
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    29,
    11
   ],
   "b": [
    28,
    12
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    29,
    12
   ],
   "b": [
    28,
    13
   ],
   "linie": "faaborg"
  },
  {
   "art": "faehre",
   "a": [
    29,
    13
   ],
   "b": [
    28,
    14
   ],
   "linie": "faaborg"
  },
  {
   "art": "bruecke",
   "a": [
    18,
    22
   ],
   "b": [
    19,
    23
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    18,
    23
   ],
   "b": [
    19,
    24
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    18,
    23
   ],
   "b": [
    19,
    23
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    19,
    22
   ],
   "b": [
    19,
    23
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    19,
    22
   ],
   "b": [
    20,
    23
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    19,
    22
   ],
   "b": [
    20,
    22
   ],
   "linie": "storebaelt"
  },
  {
   "art": "bruecke",
   "a": [
    20,
    21
   ],
   "b": [
    19,
    22
   ],
   "linie": "storebaelt"
  },
  {
   "art": "faehre",
   "a": [
    31,
    26
   ],
   "b": [
    31,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    31,
    26
   ],
   "b": [
    32,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    32,
    25
   ],
   "b": [
    33,
    26
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    32,
    26
   ],
   "b": [
    31,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    32,
    26
   ],
   "b": [
    32,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    32,
    26
   ],
   "b": [
    33,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    32,
    26
   ],
   "b": [
    33,
    26
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    33,
    25
   ],
   "b": [
    33,
    26
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    33,
    25
   ],
   "b": [
    34,
    26
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    33,
    26
   ],
   "b": [
    32,
    27
   ],
   "linie": "fehmarnbelt"
  },
  {
   "art": "faehre",
   "a": [
    5,
    38
   ],
   "b": [
    6,
    39
   ],
   "linie": "helsingoer"
  },
  {
   "art": "faehre",
   "a": [
    5,
    38
   ],
   "b": [
    6,
    38
   ],
   "linie": "helsingoer"
  },
  {
   "art": "faehre",
   "a": [
    5,
    39
   ],
   "b": [
    6,
    40
   ],
   "linie": "helsingoer"
  },
  {
   "art": "faehre",
   "a": [
    5,
    39
   ],
   "b": [
    6,
    39
   ],
   "linie": "helsingoer"
  },
  {
   "art": "faehre",
   "a": [
    6,
    37
   ],
   "b": [
    5,
    38
   ],
   "linie": "helsingoer"
  },
  {
   "art": "faehre",
   "a": [
    6,
    38
   ],
   "b": [
    5,
    39
   ],
   "linie": "helsingoer"
  },
  {
   "art": "bruecke",
   "a": [
    13,
    40
   ],
   "b": [
    14,
    41
   ],
   "linie": "oeresund"
  },
  {
   "art": "bruecke",
   "a": [
    13,
    40
   ],
   "b": [
    14,
    40
   ],
   "linie": "oeresund"
  },
  {
   "art": "bruecke",
   "a": [
    13,
    41
   ],
   "b": [
    14,
    41
   ],
   "linie": "oeresund"
  },
  {
   "art": "bruecke",
   "a": [
    14,
    39
   ],
   "b": [
    13,
    40
   ],
   "linie": "oeresund"
  },
  {
   "art": "bruecke",
   "a": [
    14,
    40
   ],
   "b": [
    13,
    41
   ],
   "linie": "oeresund"
  },
  {
   "art": "bruecke",
   "a": [
    14,
    41
   ],
   "b": [
    13,
    42
   ],
   "linie": "oeresund"
  }
 ],
 "sperrzonen": [
  {
   "id": "kiel-ns",
   "name": "Sperrzone Kieler Bucht",
   "felder": [
    [
     35,
     18
    ],
    [
     35,
     20
    ],
    [
     35,
     21
    ]
   ],
   "richtung": 0,
   "beideRichtungen": true,
   "gesperrt": false
  },
  {
   "id": "kiel-gesperrt",
   "name": "Sperrzone Kieler Bucht",
   "felder": [
    [
     35,
     19
    ]
   ],
   "richtung": null,
   "beideRichtungen": false,
   "gesperrt": true
  },
  {
   "id": "kiel-ow",
   "name": "Sperrzone Kieler Bucht",
   "felder": [
    [
     36,
     19
    ]
   ],
   "richtung": 2,
   "beideRichtungen": true,
   "gesperrt": false
  },
  {
   "id": "oeresund-sued-gesperrt",
   "name": "Sperrzone südlich der Øresund-Brücke",
   "felder": [
    [
     15,
     40
    ]
   ],
   "richtung": null,
   "beideRichtungen": false,
   "gesperrt": true
  },
  {
   "id": "oeresund-sued-ns",
   "name": "Sperrzone südlich der Øresund-Brücke",
   "felder": [
    [
     15,
     41
    ]
   ],
   "richtung": 0,
   "beideRichtungen": true,
   "gesperrt": false
  },
  {
   "id": "schwansen-gesperrt",
   "name": "Sperrzone vor Schwansen (Dan, CR-12)",
   "felder": [
    [
     32,
     14
    ]
   ],
   "richtung": null,
   "beideRichtungen": false,
   "gesperrt": true
  }
 ],
 "vtg": [
  {
   "id": "kattegat",
   "name": "Verkehrstrennungsgebiet Kattegat",
   "felder": [
    [
     5,
     22
    ],
    [
     6,
     21
    ],
    [
     7,
     20
    ],
    [
     8,
     20
    ],
    [
     8,
     21
    ],
    [
     7,
     21
    ],
    [
     7,
     22
    ],
    [
     6,
     22
    ],
    [
     6,
     23
    ],
    [
     5,
     23
    ]
   ],
   "laengs": 1
  },
  {
   "id": "vor-bornholm",
   "name": "Verkehrstrennungsgebiet vor Bornholm",
   "felder": [
    [
     18,
     56
    ],
    [
     19,
     55
    ],
    [
     20,
     54
    ],
    [
     21,
     53
    ],
    [
     22,
     52
    ],
    [
     23,
     51
    ],
    [
     24,
     50
    ],
    [
     25,
     50
    ],
    [
     25,
     51
    ],
    [
     24,
     51
    ],
    [
     24,
     52
    ],
    [
     23,
     52
    ],
    [
     23,
     53
    ],
    [
     22,
     53
    ],
    [
     22,
     54
    ],
    [
     21,
     54
    ],
    [
     21,
     55
    ],
    [
     20,
     55
    ],
    [
     20,
     56
    ],
    [
     19,
     56
    ],
    [
     19,
     57
    ],
    [
     18,
     57
    ]
   ],
   "laengs": 1
  },
  {
   "id": "kadetrinne",
   "name": "Verkehrstrennungsgebiet Kadetrinne",
   "felder": [
    [
     32,
     37
    ],
    [
     33,
     36
    ],
    [
     34,
     35
    ],
    [
     35,
     34
    ],
    [
     36,
     34
    ],
    [
     36,
     35
    ],
    [
     35,
     35
    ],
    [
     35,
     36
    ],
    [
     34,
     36
    ],
    [
     34,
     37
    ],
    [
     33,
     37
    ],
    [
     33,
     38
    ],
    [
     32,
     38
    ]
   ],
   "laengs": 1
  }
 ],
 "durchfahrten": [
  {
   "id": "vejle",
   "name": "Vejle Fjord",
   "wartefelder": [
    [
     13,
     9
    ]
   ],
   "wartebloecke": [
    [
     [
      13,
      9
     ]
    ]
   ],
   "felder": [
    [
     13,
     8
    ],
    [
     12,
     7
    ],
    [
     13,
     7
    ],
    [
     12,
     8
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Vejle"
   ]
  },
  {
   "id": "lillebaelt",
   "name": "Lillebælt bei Fredericia",
   "wartefelder": [
    [
     15,
     10
    ],
    [
     17,
     8
    ]
   ],
   "wartebloecke": [
    [
     [
      15,
      10
     ]
    ],
    [
     [
      17,
      8
     ]
    ]
   ],
   "felder": [
    [
     15,
     9
    ],
    [
     16,
     6
    ],
    [
     16,
     7
    ],
    [
     16,
     8
    ],
    [
     17,
     6
    ],
    [
     15,
     8
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Frederica"
   ]
  },
  {
   "id": "alssund",
   "name": "Als Sund",
   "wartefelder": [
    [
     25,
     8
    ],
    [
     27,
     10
    ]
   ],
   "wartebloecke": [
    [
     [
      25,
      8
     ]
    ],
    [
     [
      27,
      10
     ]
    ]
   ],
   "felder": [
    [
     25,
     9
    ],
    [
     26,
     10
    ],
    [
     26,
     9
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Sønderborg"
   ]
  },
  {
   "id": "flensburg",
   "name": "Flensburger Förde",
   "wartefelder": [
    [
     28,
     9
    ],
    [
     29,
     9
    ]
   ],
   "wartebloecke": [
    [
     [
      28,
      9
     ],
     [
      29,
      9
     ]
    ]
   ],
   "felder": [
    [
     27,
     8
    ],
    [
     28,
     7
    ],
    [
     28,
     8
    ],
    [
     29,
     6
    ],
    [
     28,
     6
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Flensburg"
   ]
  },
  {
   "id": "svendborgsund",
   "name": "Svendborgsund",
   "wartefelder": [
    [
     24,
     20
    ],
    [
     25,
     18
    ]
   ],
   "wartebloecke": [
    [
     [
      24,
      20
     ]
    ],
    [
     [
      25,
      18
     ]
    ]
   ],
   "felder": [
    [
     24,
     18
    ],
    [
     24,
     19
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Svendborg"
   ]
  },
  {
   "id": "guldborgsund",
   "name": "Guldborgsund",
   "wartefelder": [
    [
     27,
     31
    ],
    [
     31,
     33
    ]
   ],
   "wartebloecke": [
    [
     [
      27,
      31
     ]
    ],
    [
     [
      31,
      33
     ]
    ]
   ],
   "felder": [
    [
     27,
     32
    ],
    [
     28,
     32
    ],
    [
     30,
     32
    ],
    [
     30,
     33
    ],
    [
     29,
     33
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Nykøbing"
   ]
  },
  {
   "id": "vordingborg",
   "name": "Storstrøm, Grønsund und Bøgestrøm",
   "wartefelder": [
    [
     23,
     36
    ],
    [
     23,
     37
    ],
    [
     25,
     32
    ],
    [
     27,
     36
    ]
   ],
   "wartebloecke": [
    [
     [
      23,
      36
     ],
     [
      23,
      37
     ]
    ],
    [
     [
      25,
      32
     ]
    ],
    [
     [
      27,
      36
     ]
    ]
   ],
   "felder": [
    [
     24,
     36
    ],
    [
     25,
     33
    ],
    [
     25,
     34
    ],
    [
     25,
     35
    ],
    [
     26,
     33
    ],
    [
     26,
     34
    ],
    [
     26,
     35
    ],
    [
     24,
     33
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Vordingborg"
   ]
  },
  {
   "id": "strelasund",
   "name": "Strelasund",
   "wartefelder": [
    [
     34,
     46
    ],
    [
     34,
     47
    ],
    [
     39,
     49
    ]
   ],
   "wartebloecke": [
    [
     [
      34,
      46
     ],
     [
      34,
      47
     ]
    ],
    [
     [
      39,
      49
     ]
    ]
   ],
   "felder": [
    [
     35,
     46
    ],
    [
     35,
     47
    ],
    [
     36,
     46
    ],
    [
     36,
     47
    ],
    [
     37,
     47
    ],
    [
     38,
     47
    ],
    [
     38,
     48
    ],
    [
     39,
     48
    ],
    [
     37,
     46
    ]
   ],
   "einFeld": true,
   "haefen": [
    "Stralsund"
   ]
  },
  {
   "id": "fehmarnsund",
   "name": "Fehmarnsund",
   "wartefelder": [
    [
     36,
     25
    ]
   ],
   "wartebloecke": [
    [
     [
      36,
      25
     ]
    ]
   ],
   "felder": [],
   "einFeld": true,
   "haefen": []
  },
  {
   "id": "schlei",
   "name": "Schlei",
   "wartefelder": [
    [
     31,
     12
    ]
   ],
   "wartebloecke": [
    [
     [
      31,
      12
     ]
    ]
   ],
   "felder": [
    [
     31,
     11
    ],
    [
     32,
     11
    ]
   ],
   "haefen": [
    "Kappeln"
   ]
  }
 ],
 "faehrhaefen": [
  "Rødby",
  "Fåborg",
  "Helsingborg"
 ],
 "offeneFelder": [
  {
   "r": 13,
   "c": 39,
   "hafen": "Dragør",
   "text": "Gelbes Hafenfeld vor Dragør: offene Durchfahrt westlich der Øresund-Brücke. Keine Kante der Brücke berührt es."
  }
 ],
 "korrekturen": [
  {
   "r": 9,
   "c": 45,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "F"
  },
  {
   "r": 9,
   "c": 46,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "."
  },
  {
   "r": 9,
   "c": 49,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "."
  },
  {
   "r": 9,
   "c": 52,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "F"
  },
  {
   "r": 10,
   "c": 51,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "."
  },
  {
   "r": 11,
   "c": 48,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "R"
  },
  {
   "r": 11,
   "c": 49,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "R"
  },
  {
   "r": 12,
   "c": 49,
   "zu": "#",
   "grund": "Windrose auf Schonen (Zeilen 9–12): gedruckte Rose, kein Wasser",
   "von": "R"
  },
  {
   "r": 15,
   "c": 40,
   "zu": ".",
   "grund": "Sperrzone südlich der Øresund-Brücke (Feld mit X), kein Hafen",
   "von": "H"
  },
  {
   "r": 15,
   "c": 41,
   "zu": ".",
   "grund": "Sperrzone südlich der Øresund-Brücke (Pfeil Nord/Süd), Wasser",
   "von": "#"
  },
  {
   "r": 36,
   "c": 19,
   "zu": ".",
   "grund": "Sperrzone Kieler Bucht (Pfeil Ost/West), Wasser",
   "von": "#"
  },
  {
   "r": 12,
   "c": 38,
   "zu": "H",
   "grund": "Hafenfeld København (gelber Streifen westlich Amager)",
   "hafen": "København",
   "von": "#"
  },
  {
   "r": 28,
   "c": 32,
   "zu": "F",
   "grund": "Guldborgsund nördlich Nykøbing (dunkelblau)",
   "von": "."
  },
  {
   "r": 26,
   "c": 33,
   "zu": "F",
   "grund": "Storstrøm/Masnedsund bei Vordingborg (dunkelblau)",
   "von": "."
  },
  {
   "r": 38,
   "c": 47,
   "zu": "F",
   "grund": "Strelasund südlich Stralsund (dunkelblau)",
   "von": "."
  },
  {
   "r": 38,
   "c": 14,
   "zu": "#",
   "grund": "Start/Ziel-Emblem von Kiel (rot), kein Wartefeld",
   "von": "R"
  }
 ],
 "linien": [
  {
   "id": "faaborg",
   "name": "Fähre Fåborg–Als",
   "art": "faehre",
   "linie": [
    [
     24.32,
     15.22
    ],
    [
     25.42,
     15.22
    ],
    [
     25.45,
     14.5
    ],
    [
     29.2,
     14.5
    ],
    [
     29.2,
     11.4
    ],
    [
     29.83,
     11.4
    ]
   ]
  },
  {
   "id": "storebaelt",
   "name": "Storebælt-Brücke Nyborg–Korsør",
   "art": "bruecke",
   "linie": [
    [
     20.01,
     21.67
    ],
    [
     19.44,
     22.67
    ],
    [
     19.02,
     23.94
    ],
    [
     18.89,
     24.53
    ]
   ]
  },
  {
   "id": "fehmarnbelt",
   "name": "Fähre Rødby–Puttgarden",
   "art": "faehre",
   "linie": [
    [
     31.45,
     27.45
    ],
    [
     33.32,
     27.45
    ],
    [
     33.32,
     26.37
    ],
    [
     34.56,
     26.37
    ]
   ]
  },
  {
   "id": "helsingoer",
   "name": "Fähre Helsingør–Helsingborg",
   "art": "faehre",
   "linie": [
    [
     5.7,
     38.27
    ],
    [
     5.7,
     39.49
    ],
    [
     5.31,
     39.54
    ],
    [
     5.31,
     39.82
    ]
   ]
  },
  {
   "id": "oeresund",
   "name": "Øresund-Brücke Dragør–Malmö",
   "art": "bruecke",
   "linie": [
    [
     13.61,
     39.9
    ],
    [
     13.86,
     40.16
    ],
    [
     14.07,
     40.67
    ],
    [
     14.31,
     41.35
    ],
    [
     14.34,
     42.14
    ]
   ]
  }
 ]
};
