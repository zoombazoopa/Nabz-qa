#!/bin/bash
# Bundles js/data.js + js/core.js + tests/core.test.js (import/export stripped) and runs it in JavaScriptCore.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
TMP=tests/.bundle.tmp.js
strip() { perl -0pe 's/^import\s*\{[^}]*\}\s*from\s*[^;]+;//mg; s/^export\s+//mg' "$1"; }
{ strip js/data.js; strip js/core.js; cat tests/core.test.js; } > "$TMP"
"$JSC" "$TMP"; rc=$?
rm -f "$TMP"
exit $rc
