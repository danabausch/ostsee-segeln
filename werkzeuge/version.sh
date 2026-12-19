#!/bin/sh
# Neue Version setzen: Versionsnummer in index.html (?v=…) und sw.js, Dateiliste des Service Workers neu.
# Aufruf im Projektordner: sh app/werkzeuge/version.sh
set -e
cd "$(dirname "$0")/.."
V=$(date +%Y%m%d%H%M%S)
sed -i '' -E "s/\?v=[0-9]+/?v=$V/g" index.html
# Stand in den Dateien, die die App gegen die Script-Tags prüft (Hinweis „App unvollständig aktualisiert“)
sed -i '' -E "s/(\['(app\.js|kern\/regeln\.js|kern\/spiel\.js)'\] = ')[0-9]+'/\1$V'/" app.js kern/regeln.js kern/spiel.js
LISTE=$(find . -type f ! -path './werkzeuge/*' ! -path './kern/tests/*' ! -name '*.md' ! -name '*.txt' ! -name '.DS_Store' ! -name 'sw.js' | sed 's|^\./||' | sort | sed "s/.*/  '&',/")
python3 - "$V" "$LISTE" <<'PY'
import re, sys
v, liste = sys.argv[1], sys.argv[2]
s = open('sw.js').read()
s = re.sub(r"const VERSION = '\d+';", f"const VERSION = '{v}';", s)
s = re.sub(r"const DATEIEN = \[.*?\];", "const DATEIEN = [\n  './',\n" + liste.rstrip(',') + "\n];", s, flags=re.S)
open('sw.js', 'w').write(s)
PY
echo "Version $V gesetzt."
