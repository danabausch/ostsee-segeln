"""Ostsee-Segeln · Zugrichtungen aus den weissen Rasterlinien des Plans ableiten.

Dans Grundregel (2026-12-19): Ist zwischen zwei Feldern eine weisse Linie sichtbar, darf in diese
Richtung gezogen werden; das gilt auch für die Ecken (Kreuzungspunkt der Linien).
Geprüft werden nur Paare aus Wasser/Verkehrstrennung. Häfen, Durchfahrten und Wartefelder haben
eigene Regeln und bleiben offen. Ergebnis: app/richtungen.js (gesperrte Richtungen pro Feld).

  node -e '…'  → befahrbar.json (siehe LIESMICH), dann:
  python3 app/werkzeuge/richtungen.py <Planbild.png> <befahrbar.json> <aus.json>
Benötigt Pillow (PIL)."""
import json, sys
from PIL import Image
bild, befahr, aus = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(bild).convert('RGB'); W, H = im.size; px = im.load()
x0, y0, cw, ch = -0.025894137031443085, 0.0333584195672625, 0.016686667582040366, 0.022784571966133583
X = lambda c: (x0 + c * cw) * W; Y = lambda r: (y0 + r * ch) * H
B = json.load(open(befahr)); R, C = len(B), len(B[0])
def weiss(x, y):
    if not (0 <= x < W and 0 <= y < H): return False
    r_, g_, b_ = px[x, y]
    if min(r_, g_, b_) >= 215: return True
    # hellblaue Gewässernamen (z. B. KIELER BUCHT) liegen über den Linien: zählen als Linie
    return 120 <= r_ <= 185 and 195 <= g_ <= 235 and b_ >= 235
def kante_v(r, c):  # senkrechte Linie zwischen (r,c) und (r,c+1)
    x = X(c + 1); ya, yb = Y(r), Y(r + 1); n = 0; tot = 0
    for i in range(16):
        y = int(ya + (yb - ya) * (0.12 + 0.76 * i / 15)); tot += 1
        if any(weiss(int(x) + d, y) for d in range(-6, 7)): n += 1
    return n / tot
def kante_h(r, c):  # waagrechte Linie zwischen (r,c) und (r+1,c)
    y = Y(r + 1); xa, xb = X(c), X(c + 1); n = 0; tot = 0
    for i in range(16):
        x = int(xa + (xb - xa) * (0.12 + 0.76 * i / 15)); tot += 1
        if any(weiss(x, int(y) + d) for d in range(-6, 7)): n += 1
    return n / tot
def ecke(r, c):  # Kreuzungspunkt unten rechts von (r,c)
    x, y = X(c + 1), Y(r + 1); n = 0; tot = 0
    for dx in range(-4, 5, 2):
        for dy in range(-4, 5, 2):
            tot += 1; n += weiss(int(x) + dx, int(y) + dy)
    return n / tot
DR = [-1, -1, 0, 1, 1, 1, 0, -1]; DC = [0, 1, 1, 1, 0, -1, -1, -1]
def linie(r, c, h):
    nr, nc = r + DR[h], c + DC[h]
    if h == 0: return kante_h(nr, c)
    if h == 4: return kante_h(r, c)
    if h == 2: return kante_v(r, c)
    if h == 6: return kante_v(r, nc)
    # Ecke: Kreuzung zwischen den vier Feldern
    return ecke(min(r, nr), min(c, nc))
gesperrt = {}; stat = {}
for r in range(R):
    for c in range(C):
        if B[r][c] == '0': continue
        for h in range(8):
            nr, nc = r + DR[h], c + DC[h]
            if not (0 <= nr < R and 0 <= nc < C) or B[nr][nc] == '0': continue
            if B[r][c] == '2' or B[nr][nc] == '2': continue   # Hafen/Durchfahrt/Wartefeld: eigene Regeln
            w = linie(r, c, h)
            schwelle = 0.15 if h % 2 == 0 else 0.3
            if w < schwelle: gesperrt.setdefault(f'{r},{c}', []).append(h)
            stat[(h % 2, round(w, 1))] = stat.get((h % 2, round(w, 1)), 0) + 1
json.dump(gesperrt, open(aus, 'w'))
print('Felder mit Sperren:', len(gesperrt), 'Sperren:', sum(map(len, gesperrt.values())))
for k in sorted(stat): print(k, stat[k])
