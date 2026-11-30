#!/usr/bin/env python3
"""Nabz clinic sync service. Python 3 standard library only.

Keeps ONE copy of the clinic db so devices on the same network share it.
  GET  /state   -> {version, db}   (db is null while empty)
  POST /state   body {db}: merges into the server db, returns {version, db}
  POST /token   -> {token}  (atomic: max(counter, stored patient tokens) + 1)
  GET  /events  -> Server-Sent Events: "event: version" with {version}; keep-alive comment every 15 s
Patient data: request bodies are never logged (nothing is logged per request).
The merge rules mirror mergeDb() in js/core.js.
"""
import argparse, json, os, queue, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_BODY = 2 * 1024 * 1024
KEEPALIVE_S = 15


def canonical(v):
    return json.dumps(v, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0


def newer(x, y):
    """True when x should win over y: later updatedAt, ties broken by canonical JSON."""
    sx, sy = num((x or {}).get('updatedAt') if isinstance(x, dict) else 0), num((y or {}).get('updatedAt') if isinstance(y, dict) else 0)
    if sx != sy:
        return sx > sy
    return canonical(x) >= canonical(y)


def pick_side(a, b, key, stamp):
    if a.get(key) is None:
        return b
    if b.get(key) is None:
        return a
    sa, sb = num(a.get(stamp)), num(b.get(stamp))
    if sa != sb:
        return a if sa > sb else b
    return a if canonical(a[key]) >= canonical(b[key]) else b


def merge_db(a, b):
    if not isinstance(a, dict):
        return b
    if not isinstance(b, dict):
        return a
    out = dict(b)
    out.update(a)
    by_id = {}
    for p in list(a.get('patients') or []) + list(b.get('patients') or []):
        if not isinstance(p, dict):
            continue
        cur = by_id.get(p.get('id'))
        by_id[p.get('id')] = p if cur is None or newer(p, cur) else cur
    out['patients'] = sorted(by_id.values(), key=lambda p: str(p.get('id')))
    seen = {}
    for l in list(a.get('nurseLog') or []) + list(b.get('nurseLog') or []):
        if not isinstance(l, dict):
            continue
        k = '|'.join(str(l.get(f)) for f in ('patientId', 'action', 'at'))
        seen.setdefault(k, l)
    out['nurseLog'] = [l for _, l in sorted(seen.items(), key=lambda kv: (num(kv[1].get('at')), kv[0]))]
    ra, rb = a.get('rx') or {}, b.get('rx') or {}
    rx = {}
    for k in set(ra) | set(rb):
        if k not in rb:
            rx[k] = ra[k]
        elif k not in ra:
            rx[k] = rb[k]
        else:
            rx[k] = ra[k] if newer(ra[k], rb[k]) else rb[k]
    out['rx'] = rx
    bs, ps = pick_side(a, b, 'bank', 'bankUpdatedAt'), pick_side(a, b, 'phrases', 'phrasesUpdatedAt')
    out['bank'] = bs.get('bank')
    out['bankUpdatedAt'] = max(num(a.get('bankUpdatedAt')), num(b.get('bankUpdatedAt')))
    out['phrases'] = ps.get('phrases')
    out['proposals'] = ps.get('proposals') or []
    out['phrasesUpdatedAt'] = max(num(a.get('phrasesUpdatedAt')), num(b.get('phrasesUpdatedAt')))
    out['tokenCounter'] = max(num(a.get('tokenCounter')), num(b.get('tokenCounter')))
    # tombstones and clinic-wide reset (same rules as mergeDb in js/core.js)
    da, db_ = (a.get('deleted') or {}).get('patients') or {}, (b.get('deleted') or {}).get('patients') or {}
    tomb = {k: max(num(da.get(k)), num(db_.get(k))) for k in set(da) | set(db_)}
    reset_at = max(num(a.get('resetAt')), num(b.get('resetAt')))
    if tomb:
        d = dict(b.get('deleted') or {})
        d.update(a.get('deleted') or {})
        d['patients'] = tomb
        out['deleted'] = d
    else:
        out.pop('deleted', None)
    if reset_at:
        out['resetAt'] = reset_at
    else:
        out.pop('resetAt', None)
    out['patients'] = [p for p in out['patients']
                       if not (p.get('id') in tomb and tomb[p.get('id')] >= num(p.get('updatedAt')))
                       and not (reset_at and num(p.get('updatedAt')) <= reset_at)]
    if reset_at:
        out['nurseLog'] = [l for l in out['nurseLog'] if num(l.get('at')) > reset_at]
        out['rx'] = {k: v for k, v in out['rx'].items() if num((v or {}).get('updatedAt') if isinstance(v, dict) else 0) > reset_at}
    return out


class Store:
    def __init__(self, data_dir):
        self.path = os.path.join(data_dir, 'clinic.json')
        self.dir = data_dir
        self.lock = threading.Lock()
        self.listeners = set()
        self.version = 0
        self.db = None
        os.makedirs(data_dir, exist_ok=True)
        try:
            with open(self.path, encoding='utf-8') as f:
                d = json.load(f)
            self.version, self.db = int(d.get('version') or 0), d.get('db')
        except (OSError, ValueError):
            pass

    def _save(self):  # atomic: write a temp file in the same directory, then rename over the real one
        fd, tmp = tempfile.mkstemp(dir=self.dir, prefix='.clinic-', suffix='.tmp')
        try:
            with os.fdopen(fd, 'w', encoding='utf-8') as f:
                json.dump({'version': self.version, 'db': self.db}, f, ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp, self.path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    def _bump(self):
        self.version += 1
        self._save()
        for q in list(self.listeners):
            q.put(self.version)

    def snapshot(self):
        with self.lock:
            return {'version': self.version, 'db': self.db}

    def merge(self, incoming):
        with self.lock:
            merged = merge_db(self.db, incoming) if self.db is not None else incoming
            if canonical(merged) != canonical(self.db):
                self.db = merged
                self._bump()
            return {'version': self.version, 'db': self.db}

    def token(self):
        with self.lock:
            db = self.db if isinstance(self.db, dict) else {}
            top = max([num(db.get('tokenCounter'))] + [num(p.get('token')) for p in (db.get('patients') or []) if isinstance(p, dict)])
            n = int(top) + 1
            db['tokenCounter'] = n
            self.db = db
            self._bump()
            return n

    def subscribe(self):
        q = queue.Queue()
        with self.lock:
            self.listeners.add(q)
            q.put(self.version)
        return q

    def unsubscribe(self, q):
        with self.lock:
            self.listeners.discard(q)


STORE = None


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'nabz-sync'

    def log_message(self, *args):  # never log: requests carry patient data
        pass

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = -1
        if n < 0:
            self._json(400, {'error': 'bad length'})
            return None
        if n > MAX_BODY:
            self.close_connection = True
            self._json(413, {'error': 'body too large'})
            return None
        try:
            return json.loads(self.rfile.read(n).decode('utf-8') or '{}')
        except (ValueError, UnicodeDecodeError):
            self._json(400, {'error': 'bad json'})
            return None

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/state':
            self._json(200, STORE.snapshot())
        elif path == '/events':
            self._events()
        else:
            self._json(404, {'error': 'not found'})

    def do_POST(self):
        path = self.path.split('?')[0]
        if path == '/state':
            body = self._body()
            if body is None:
                return
            if not isinstance(body, dict) or not isinstance(body.get('db'), dict):
                self._json(400, {'error': 'expected {db: {...}}'})
                return
            self._json(200, STORE.merge(body['db']))
        elif path == '/token':
            if self._body() is None:
                return
            self._json(200, {'token': STORE.token()})
        else:
            self._json(404, {'error': 'not found'})

    def _events(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Accel-Buffering', 'no')
        self.send_header('Connection', 'keep-alive')
        self.end_headers()
        q = STORE.subscribe()
        try:
            while True:
                try:
                    v = q.get(timeout=KEEPALIVE_S)
                    msg = 'event: version\ndata: ' + json.dumps({'version': v}) + '\n\n'
                except queue.Empty:
                    msg = ': keep-alive\n\n'
                self.wfile.write(msg.encode('utf-8'))
                self.wfile.flush()
        except (OSError, ValueError):
            pass
        finally:
            STORE.unsubscribe(q)
            self.close_connection = True


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    global STORE
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8787)
    ap.add_argument('--data', default='/data')
    args = ap.parse_args()
    STORE = Store(args.data)
    srv = Server(('0.0.0.0', args.port), Handler)
    print('nabz sync listening on %d, data in %s' % (args.port, args.data), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
