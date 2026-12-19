#!/bin/sh
# Ostsee-Segeln · den committeten Stand von app/ auf GitHub Pages veröffentlichen.
# Von Dan genehmigt (2026-12-19): NUR app/ geht öffentlich, in das eigene Repo
# github.com/danabausch/ostsee-segeln (Ordner ../ostsee-segeln-pages). Das Projekt-Repo wird nie gepusht.
# Aufruf aus dem Projektordner:  sh app/werkzeuge/veroeffentlichen.sh
set -e
PROJEKT=$(cd "$(dirname "$0")/../.." && pwd)
SEITEN="$PROJEKT/../ostsee-segeln-pages"
STAND=$(git -C "$PROJEKT" rev-parse --short HEAD)
[ -d "$SEITEN/.git" ] || { echo "Ordner $SEITEN fehlt"; exit 1; }
# alles ausser .git, .nojekyll und README.md ersetzen
find "$SEITEN" -mindepth 1 -maxdepth 1 ! -name .git ! -name .nojekyll ! -name README.md -exec rm -rf {} +
git -C "$PROJEKT" archive HEAD:app | tar -x -C "$SEITEN"
rm -rf "$SEITEN/werkzeuge/protokolle"
cd "$SEITEN"
git add -A
if git diff --cached --quiet; then echo "Nichts zu veröffentlichen (Stand $STAND)."; exit 0; fi
git commit -qm "App-Stand $STAND"
git push -q
echo "Veröffentlicht: Stand $STAND → https://danabausch.github.io/ostsee-segeln/ (nach 1–2 Minuten)"
