// Clinic sync client. Talks to the optional sync service through RELATIVE urls ("sync/..."), so
// on a static host (GitHub Pages) the probe 404s and the app simply stays local-only.
import { mergeDb, canonical } from './core.js';

const RETRY_MS = 10000, PUSH_DEBOUNCE_MS = 300, TIMEOUT_MS = 8000;
let cfg = null, on = false, stopped = false, version = null, es = null, pushTimer = null, retryTimer = null, pulling = false, pullAgain = false;

export const isOn = () => on;
function setOn(v) {
  if (on === v) return;
  on = v;
  window.dispatchEvent(new CustomEvent('nabz:sync', { detail: { on } }));
}

async function req(url, opts) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { cache: 'no-store', signal: ctl.signal, ...opts });
    const err = new Error('sync http ' + r.status); err.status = r.status;
    if (!r.ok) throw err;
    let j = null;
    try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!j || typeof j !== 'object') { const e2 = new Error('not a sync server'); e2.status = 404; throw e2; } // an HTML page (static host with a fallback page): no server here
    return j;
  } finally { clearTimeout(t); }
}

function applyRemote(remote) { // merge a server db into ours; tell the server if we hold anything it lacks
  const local = cfg.get();
  const merged = mergeDb(local, remote);
  cfg.apply(merged);
  if (!remote || canonical(merged) !== canonical(remote)) schedulePush();
}

async function pull() {
  if (pulling) { pullAgain = true; return; }
  pulling = true;
  try { do { pullAgain = false; const r = await req('sync/state'); version = r.version; setOn(true); applyRemote(r.db); } while (pullAgain); }
  catch (e) { goOffline(e); }
  finally { pulling = false; }
}

function schedulePush() {
  if (stopped) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, PUSH_DEBOUNCE_MS);
}
async function push() {
  if (!on) return; // while offline, the next successful probe pushes everything
  try {
    const r = await req('sync/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ db: cfg.get() }) });
    version = r.version; if (r.db) cfg.apply(mergeDb(cfg.get(), r.db));
  } catch (e) { goOffline(e); }
}

function openEvents() {
  if (es || typeof EventSource === 'undefined') return;
  es = new EventSource('sync/events');
  es.addEventListener('version', e => { let v = null; try { v = JSON.parse(e.data).version; } catch (x) { /* ignore */ } if (v !== version) pull(); });
  es.onerror = () => goOffline(new Error('events dropped'));
}
function closeEvents() { if (es) { es.close(); es = null; } }

function goOffline(e) {
  closeEvents(); clearTimeout(pushTimer);
  setOn(false);
  if (stopped) return;
  if (e && e.status === 404) { stopped = true; return; } // no sync service here at all (static hosting): stay local, never poll
  clearTimeout(retryTimer); retryTimer = setTimeout(probe, RETRY_MS);
}

async function probe() {
  await pull();
  if (on) { openEvents(); schedulePush(); } // after a drop, push whatever was saved offline
}

// cfg: { get: () => db, apply: mergedDb => void }
export function startSync(c) { cfg = c; probe(); }
export function notifySaved() { if (cfg && on) schedulePush(); }

// Asks the server for the next token number; null means "use the local counter".
export async function fetchToken() {
  if (!on) return null;
  try { const r = await req('sync/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); return Number(r.token) || null; }
  catch (e) { goOffline(e); return null; }
}
