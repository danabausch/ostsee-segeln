#!/usr/bin/env python3
"""Ostsee-Segeln · Planpaket „Schottland“ aus den Vorlagen erzeugen (FR-12 Stufe 3, DEV)

Datengetrieben: Wechselt IMPECCABLE das Raster (plan/schottland/raster.json, z. B. die gestreckte Fassung)
oder das Planbild, genügt ein neuer Lauf. Nichts davon wird von Hand nachgeführt.

  python3 app/werkzeuge/schottland-paket.py

Dan hat die gestreckte Fassung gewählt (COORDINATOR, 46c0f73): raster.json und schottland-plan.* sind gestreckt,
die Vorschau kommt aus schottland-vorschau-gestreckt.png.

Liest
  plan/schottland/raster.json            Raster im Format window.BOARD (Häfen, Start, Ziel, Kompass)
  plan/schottland/schottland-plan.svg    Planbild (Vektor), dazu .png für die Rasterfassung
  plan/schottland/schottland-vorschau-gestreckt.png  Vorschau für die Planwahl
  plan/schottland/karten/ereigniskarten-zusammenstellung.md  Titel, Kartentext, Aktion (von Dan freigegeben)
  CHAT-GPT/Graphics/S-NNN.png            Kartenbilder (fehlt eines, zeigt die App einen Platzhalter)
Schreibt
  app/plaene/schottland-daten.js         window.OS_PLANDATEN.schottland = { BOARD, SONDERFELDER, EREIGNISKARTEN, karten }
  app/assets/schottland/spielplan.svg, spielplan.jpg, vorschau.jpg, karten/NNN.jpg, karten/platzhalter.jpg

Regeln dabei
  - Durchfahrten (Kanal) aus dem Raster: zusammenhängende F-Felder sind eine Durchfahrt, die angrenzenden
    R-Felder ihre Wartefelder. Name nach dem nächsten Hafen („Schleuse Inverness“).
  - Gefahren und Sturmgebiete (raster.json → vorschlaege) bleiben aus: Dan entscheidet noch (COORDINATOR).
  - Die Aktion jeder Karte ist die der Ostsee-Karte mit derselben Nummer (Wirkung im Kern). Ortsbezogene
    Karten (035, 039, 042) bekommen vorerst keinen Ort: Ihr Aktionstext sagt das.
"""
import json, re, sys, shutil
from pathlib import Path
from PIL import Image, ImageDraw

WURZEL = Path(__file__).resolve().parents[2]
PLAN = WURZEL / 'plan' / 'schottland'
APP = WURZEL / 'app'
ZIEL = APP / 'assets' / 'schottland'
NACH = ''                                        # Raster und Planbild: Hauptdateien
VORSCHAU = 'schottland-vorschau-gestreckt.png'   # Vorschau der gewählten (gestreckten) Fassung
OHNE_ORT = ['035', '039', '042']
OHNE_ORT_TEXT = 'Diese Karte bezieht sich auf einen Ort. Für Schottland ist er noch nicht festgelegt: Die Karte kommt ins Kartenfach und wirkt noch nicht.'
KARTE_W, KARTE_H = 900, 675   # wie die Ostsee-Fotokarten

raster_datei = PLAN / ('raster' + NACH + '.json')
if not raster_datei.exists():
    sys.exit(f'Fehlt: {raster_datei} (IMPECCABLE rechnet es mit werkzeuge/raster.py)')
roh = json.loads(raster_datei.read_text())
R, C = roh['rows'], roh['cols']
grid = roh['grid']
assert len(grid) == R and all(len(z) == C for z in grid), 'Raster hat nicht rows × cols Felder'

# ---------- Raster (window.BOARD) ----------
BOARD = {k: roh[k] for k in ('cols', 'rows', 'bild', 'cell', 'kompass', 'grid', 'harbors')}
BOARD['original'] = {'x0': 0.0, 'x1': 1.0}   # ganzes Bild ist der Plan (Übersicht mittig)

# ---------- Durchfahrten aus F- und R-Feldern ----------
N8 = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]
feld = lambda r, c: grid[r][c] if 0 <= r < R and 0 <= c < C else '#'
gesehen, durchfahrten = set(), []
for r in range(R):
    for c in range(C):
        if feld(r, c) != 'F' or (r, c) in gesehen:
            continue
        teil, q = [], [(r, c)]; gesehen.add((r, c))
        while q:
            a, b = q.pop(); teil.append([a, b])
            for dr, dc in N8:
                n = (a + dr, b + dc)
                if feld(*n) == 'F' and n not in gesehen:
                    gesehen.add(n); q.append(n)
        rot = sorted({(a + dr, b + dc) for a, b in teil for dr, dc in N8 if feld(a + dr, b + dc) == 'R'})
        mr, mc = sum(a for a, _ in teil) / len(teil), sum(b for _, b in teil) / len(teil)
        hafen = min(roh['harbors'], key=lambda h: (h['r'] - mr) ** 2 + (h['c'] - mc) ** 2)
        durchfahrten.append({'id': 'schleuse-' + re.sub(r'[^a-z]+', '-', hafen['n'].lower()).strip('-'),
                             'name': 'Schleuse ' + hafen['n'], 'wartefelder': [list(x) for x in rot],
                             'wartebloecke': [[list(x)] for x in rot], 'felder': sorted(teil), 'einFeld': True, 'haefen': []})
ohne = [(r, c) for r in range(R) for c in range(C) if feld(r, c) == 'R' and not any(list((r, c)) in d['wartefelder'] for d in durchfahrten)]
if ohne:
    print('Warnung: Wartefelder ohne Durchfahrt (bleiben Wasser):', ohne)
SONDERFELDER = {'stand': 'aus raster' + NACH + '.json', 'raster': f'{C}x{R}', 'kanten': [], 'sperrzonen': [], 'vtg': [],
                'durchfahrten': durchfahrten, 'faehrhaefen': [], 'offeneFelder': [], 'korrekturen': [], 'linien': []}

# ---------- Ereigniskarten: von Dan freigegebene Zusammenstellung (COORDINATOR, 20.12.) ----------
QUELLE_KARTEN = PLAN / 'karten' / 'ereigniskarten-zusammenstellung.md'
karten = {}
for zeile in QUELLE_KARTEN.read_text().splitlines():
    m = re.match(r'\|\s*S-(\d{3})\s*(?:⚑)?\s*\|(.+?)\|(.+?)\|(.+?)\|(.+?)\|\s*$', zeile)
    if not m:
        continue
    nr = m.group(1)
    titel = re.sub(r'\s*·\s*\*\*neu\*\*', '', m.group(2)).strip()
    karten[nr] = {'nr': nr, 'titel': titel, 'text': m.group(3).strip(),
                  'anweisung': OHNE_ORT_TEXT if nr in OHNE_ORT else m.group(4).strip()}
ostsee = re.search(r'window\.EREIGNISKARTEN\s*=\s*(\[.*?\]);', (APP / 'data.js').read_text(), re.S)
ost_nr = [k['nr'] for k in json.loads(ostsee.group(1))]
fehlt = [n for n in ost_nr if n not in karten]
assert not fehlt, f'Karten ohne Schottland-Text: {fehlt}'
EREIGNISKARTEN = [karten[n] for n in ost_nr]

# ---------- Bilder ----------
(ZIEL / 'karten').mkdir(parents=True, exist_ok=True)
shutil.copyfile(PLAN / f'schottland-plan{NACH}.svg', ZIEL / 'spielplan.svg')
Image.open(PLAN / f'schottland-plan{NACH}.png').convert('RGB').save(ZIEL / 'spielplan.jpg', quality=82)
vor = Image.open(PLAN / VORSCHAU).convert('RGB'); vor.thumbnail((900, 900))
vor.save(ZIEL / 'vorschau.jpg', quality=80)
mit_bild = []
for k in EREIGNISKARTEN:
    q = WURZEL / 'CHAT-GPT' / 'Graphics' / f"S-{k['nr']}.png"
    z = ZIEL / 'karten' / f"{k['nr']}.jpg"
    if q.exists():
        im = Image.open(q).convert('RGB')
        s = max(KARTE_W / im.width, KARTE_H / im.height)   # füllen und mittig zuschneiden (4:3)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        l, t = (im.width - KARTE_W) // 2, (im.height - KARTE_H) // 2
        im.crop((l, t, l + KARTE_W, t + KARTE_H)).save(z, quality=82)
        mit_bild.append(k['nr'])
    elif z.exists():
        z.unlink()   # Bild zurückgezogen: wieder Platzhalter
# Neutraler Platzhalter: Wasser, Horizont, kleines Segel (ohne Text)
ph = Image.new('RGB', (KARTE_W, KARTE_H), (214, 228, 238)); d = ImageDraw.Draw(ph)
d.rectangle((0, 430, KARTE_W, KARTE_H), fill=(31, 85, 128))
for y in range(470, KARTE_H, 46):
    d.line((60, y, KARTE_W - 60, y), fill=(66, 122, 165), width=3)
d.polygon([(450, 210), (450, 410), (560, 410)], fill=(250, 250, 248)); d.polygon([(440, 250), (440, 410), (370, 410)], fill=(240, 240, 236))
d.polygon([(360, 420), (580, 420), (550, 450), (390, 450)], fill=(250, 250, 248)); d.line((450, 200, 450, 420), fill=(14, 42, 71), width=5)
ph.save(ZIEL / 'karten' / 'platzhalter.jpg', quality=80)

# ---------- Datei für die App ----------
daten = {'BOARD': BOARD, 'SONDERFELDER': SONDERFELDER, 'EREIGNISKARTEN': EREIGNISKARTEN, 'karten': mit_bild,
         'start': roh['start'], 'ziel': roh['ziel'], 'hv': roh.get('hv'), 'quelle': roh.get('quelle')}
kopf = ('/* Ostsee-Segeln · Daten des Planpakets „Schottland“. AUTOMATISCH ERZEUGT mit app/werkzeuge/schottland-paket.py\n'
        f'   aus plan/schottland/{raster_datei.name}, karten/ereigniskarten-zusammenstellung.md und CHAT-GPT/Graphics. Nicht von Hand ändern, sondern neu erzeugen.\n'
        '   ' + (roh.get('quelle') or '') + ' */\n')
(APP / 'plaene' / 'schottland-daten.js').write_text(kopf + '(window.OS_PLANDATEN = window.OS_PLANDATEN || {}).schottland = '
                                                    + json.dumps(daten, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(f'Raster {C} × {R}, {len(BOARD["harbors"])} Häfen, Durchfahrten: {", ".join(d["name"] + " (" + str(len(d["felder"])) + " F, " + str(len(d["wartefelder"])) + " R)" for d in durchfahrten)}')
print(f'Karten: {len(EREIGNISKARTEN)}, mit Bild {len(mit_bild)}: {" ".join(mit_bild)}')
print(f'ohne Bild (Platzhalter): {" ".join(k["nr"] for k in EREIGNISKARTEN if k["nr"] not in mit_bild)}')
