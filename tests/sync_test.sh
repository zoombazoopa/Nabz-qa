#!/bin/bash
# Starts sync/server.py on a scratch port and checks it with curl. Needs python3 and curl.
cd "$(dirname "$0")/.." || exit 1
PORT=8799; DIR=$(mktemp -d); URL=http://127.0.0.1:$PORT; fail=0
python3 sync/server.py --port $PORT --data "$DIR" >"$DIR/server.log" 2>&1 & PID=$!
trap 'kill $PID 2>/dev/null; wait $PID 2>/dev/null; rm -rf "$DIR"' EXIT
for i in $(seq 1 30); do curl -sf $URL/state >/dev/null 2>&1 && break; sleep 0.2; done
check() { if [ "$2" = "$3" ]; then echo "  ok: $1"; else echo "FAIL: $1 (expected '$3' got '$2')"; fail=1; fi; }
js() { python3 -c "import sys,json; d=json.load(sys.stdin); print($1)"; }

echo "SYNC tests"
S=$(curl -s $URL/state); check "empty state" "$(echo "$S" | js "d['version'], d['db']")" "0 None"

P1='{"db":{"patients":[{"id":"A","token":1,"submitted":true,"updatedAt":10}],"bank":[{"id":"q1"}],"phrases":[],"nurseLog":[],"rx":{},"proposals":[],"tokenCounter":1}}'
R=$(curl -s -X POST -d "$P1" $URL/state); check "post bumps version" "$(echo "$R" | js "d['version']")" "1"
P2='{"db":{"patients":[{"id":"B","token":2,"submitted":true,"updatedAt":20}],"tokenCounter":2}}'
R=$(curl -s -X POST -d "$P2" $URL/state); check "merge keeps both patients" "$(echo "$R" | js "sorted(p['id'] for p in d['db']['patients']), d['version']")" "['A', 'B'] 2"
R=$(curl -s -X POST -d "$P2" $URL/state); check "same post again does not bump version" "$(echo "$R" | js "d['version']")" "2"
check "bank kept from first post" "$(curl -s $URL/state | js "len(d['db']['bank'])")" "1"
check "bad json is 400" "$(curl -s -o /dev/null -w '%{http_code}' -X POST -d 'nope' $URL/state)" "400"
head -c 2200000 /dev/zero | tr '\0' 'a' > "$DIR/big"
check "body over 2 MB is 413" "$(curl -s -o /dev/null -w '%{http_code}' -X POST --data-binary @$DIR/big $URL/state)" "413"

PIDS=""; for i in 1 2 3 4 5 6 7 8; do curl -s -X POST -d '{}' $URL/token > "$DIR/t$i" & PIDS="$PIDS $!"; done; wait $PIDS
T=$(cat "$DIR"/t? | python3 -c "import sys,re; t=re.findall(r'\"token\": (\d+)', sys.stdin.read()); print(len(t), len(set(t)), min(map(int,t)))")
check "8 concurrent /token calls are distinct and above stored tokens" "$T" "8 8 3"

curl -sN $URL/events > "$DIR/sse" 2>/dev/null & SSE=$!
sleep 0.5; curl -s -X POST -d '{"db":{"patients":[{"id":"C","token":99,"updatedAt":5}]}}' $URL/state >/dev/null; sleep 0.5
check "SSE announces the version on connect and on change" "$(grep -c '^event: version' "$DIR/sse")" "2"
kill $SSE 2>/dev/null; wait $SSE 2>/dev/null
check "no patient data in server log" "$(grep -c 'patients' "$DIR/server.log")" "0"
check "state persisted to file" "$(python3 -c "import json;print(len(json.load(open('$DIR/clinic.json'))['db']['patients']))")" "3"
ids() { curl -s $URL/state | js "sorted(p['id'] for p in d['db']['patients'])"; }
curl -s -X POST -d '{"db":{"deleted":{"patients":{"A":100}}}}' $URL/state >/dev/null
check "tombstone removes patient A" "$(ids)" "['B', 'C']"
curl -s -X POST -d "$P1" $URL/state >/dev/null
check "stale device re-posting A does not resurrect it" "$(ids)" "['B', 'C']"
curl -s -X POST -d '{"db":{"patients":[{"id":"N","token":50,"updatedAt":5000}],"resetAt":1000}}' $URL/state >/dev/null
check "reset drops older patients, keeps newer" "$(ids)" "['N']"
curl -s -X POST -d "$P2" $URL/state >/dev/null
check "stale post after reset stays cleared" "$(ids)" "['N']"
check "tokenCounter survives reset" "$(curl -s -X POST -d '{}' $URL/token | js "d['token'] > 50")" "True"
[ $fail = 0 ] && echo "SYNC PASS" || echo "SYNC FAIL"
exit $fail
