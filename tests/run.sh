#!/bin/bash
# Bundles js/data.js + js/core.js + each test file (import/export stripped) and runs it in JavaScriptCore.
# Exits non-zero if either suite fails.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
strip() { perl -0pe 's/^import\s*\{[^}]*\}\s*from\s*[^;]+;//mg; s/^export\s+//mg' "$1"; }
status=0
for t in tests/core.test.js tests/edge.test.js tests/merge.test.js; do
  TMP=tests/.bundle.tmp.js
  { strip js/data.js; strip js/core.js; cat "$t"; } > "$TMP"
  "$JSC" "$TMP" || status=1
  rm -f "$TMP"
done
bash tests/sync_test.sh || status=1
exit $status
