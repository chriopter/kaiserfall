#!/usr/bin/env bash
# The typefaces of the theme, fetched from their official source and cut down for the site. Run it again to rebuild.
#
#   tools/build_fonts.sh        (needs the network once: the Google Fonts repository on GitHub and PyPI; in a container
#                                limited to one core and 512 MB)
#
#   source   https://github.com/google/fonts (the directories under ofl/: every family there is under the SIL Open Font
#            License 1.1, its OFL.txt is copied next to the font)
#   cut      Latin with the German letters, digits, punctuation and the few symbols the interface uses; the weights named
#            below only; WOFF2
#   output   web/static/assets/fonts/<family>-<weight>.woff2 and <family>-OFL.txt
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/web/static/assets/fonts"
mkdir -p "$OUT"
docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice -v "$OUT":/out python:3.12-slim sh -euc '
  pip install --quiet --no-cache-dir fonttools==4.53.1 brotli==1.1.0
  cd /tmp
  BASE=https://raw.githubusercontent.com/google/fonts/main/ofl
  get() { python - "$1" "$2" <<PY
import sys, urllib.request, urllib.parse
url = sys.argv[1]; urllib.request.urlretrieve(urllib.parse.quote(url, safe=":/"), sys.argv[2])
PY
  }
  UNI="U+0020-007E,U+00A0-00FF,U+0152,U+0153,U+1E9E,U+2013,U+2014,U+2018-201E,U+2022,U+2026,U+2030,U+20AC,U+2190-2193,U+2212,U+00D7,U+2260,U+2264,U+2265"
  cut() {   # cut <source.ttf> <out-name> [wght]
    src="$1"; out="$2"; w="${3:-}"
    if [ -n "$w" ]; then fonttools varLib.instancer "$src" wght="$w" $4 -o inst.ttf >/dev/null; src=inst.ttf; fi
    pyftsubset "$src" --unicodes="$UNI" --layout-features="kern,liga,tnum,lnum,pnum,smcp,c2sc,locl" --flavor=woff2 --output-file="/out/$out.woff2"
  }
  get "$BASE/marcellus/Marcellus-Regular.ttf" marcellus.ttf;    get "$BASE/marcellus/OFL.txt" /out/Marcellus-OFL.txt
  get "$BASE/barlow/Barlow-Regular.ttf" bar4.ttf;               get "$BASE/barlow/Barlow-SemiBold.ttf" bar6.ttf; get "$BASE/barlow/OFL.txt" /out/Barlow-OFL.txt
  cut marcellus.ttf Marcellus-400
  cut bar4.ttf Barlow-400; cut bar6.ttf Barlow-600
  ls -l /out | awk "{print \$5, \$9}"
'
