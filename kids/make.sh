#!/bin/sh
# Builds the public page into site/ and, if family.private.js is here, a preview with names and photos into dist/
cd "$(dirname "$0")" && set -e
python3 build.py engines/engine.html engines/math.html site/index.html
if [ -f family.private.js ]; then python3 build.py engines/engine.html engines/math.html dist/index.html family.private.js; fi
