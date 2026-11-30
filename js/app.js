// Nabz UI: DOM, speech, network, storage. All decisions come from core.js.
import {
  ERROR_POLICY, NURSE_ACTIONS, spokenText, initPatientState, patientReduce, stepListens, chooseSttEngine, shouldRetry, timeoutFor,
  chooseSpokenPrescription, answerMedicineQuestion, canReleasePrescription, detectRedFlags, medicineNeedsCheck,
  parseDoctorQuestion, addQuestionToBank, confirmQuestion, approveProposed, rejectProposed,
  buildDoctorQueue, buildSummary, markLineIncorrect, buildNurseAlerts, recordNurseAction,
  proposeMissedRedFlag, approveRedFlagProposal, addRedFlagPhrase, questionText, extractMedicines,
  allocateToken, chooseVoice, downsampleBuffer, encodeWav, bytesToBase64, buildWisprRequest, parseWisprResponse,
} from './core.js';
import { LANGS, STR, YNK, RED_FLAG_SEEDS, BANK_SEED, DEMO_SCRIPTS } from './data.js';

// ------------------------------------------------------------------ storage
const DBK = 'nabz.db.v1', SETK = 'nabz.settings.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function loadDb() {
  try { // banks saved before labels existed get the seed labels back (matched by id)
    const d = JSON.parse(localStorage.getItem(DBK));
    if (d && d.bank) { d.bank.forEach(q => { const sd = BANK_SEED.find(b => b.id === q.id); if (sd && !q.label) q.label = sd.label; }); return d; }
  } catch (e) { /* fresh */ }
  return { patients: [], bank: clone(BANK_SEED), phrases: clone(RED_FLAG_SEEDS), nurseLog: [], rx: {}, proposals: [], tokenCounter: 0 };
}
let db = loadDb();
const saveDb = () => { // never let a stale copy lower the token counter
  try { const old = JSON.parse(localStorage.getItem(DBK)); if (old && old.tokenCounter > (db.tokenCounter || 0)) db.tokenCounter = old.tokenCounter; } catch (e) { /* ignore */ }
  localStorage.setItem(DBK, JSON.stringify(db));
};
// The ONE place a token number is handed out: persisted counter, re-read from storage first so reloads and other tabs never repeat a number.
function nextToken() {
  try { const o = JSON.parse(localStorage.getItem(DBK)); if (o && o.tokenCounter > (db.tokenCounter || 0)) db.tokenCounter = o.tokenCounter; } catch (e) { /* keep ours */ }
  const n = allocateToken(db); saveDb(); return n;
}
const getSettings = () => { try { return JSON.parse(localStorage.getItem(SETK)) || {}; } catch (e) { return {}; } };
const setSettings = s => localStorage.setItem(SETK, JSON.stringify(s));

// ------------------------------------------------------------------ tiny DOM helper
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, ''); else if (v !== false && v != null) el.setAttribute(k, v);
  });
  kids.flat(Infinity).forEach(c => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
  return el;
}
const root = document.getElementById('app');
const mount = (...n) => { root.replaceChildren(...n); };

// ------------------------------------------------------------------ speech output
const langCode = l => (LANGS.find(x => x.code === l) || LANGS[4]).speech;
let speaking = false;
// getVoices() is empty until the browser has loaded its voice list (it fires voiceschanged). Wait for it, at most 2 s, and only once.
let voicesTimedOut = false;
function voicesReady() {
  if (!('speechSynthesis' in window) || voicesTimedOut || speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise(res => {
    const fin = ok => { speechSynthesis.removeEventListener('voiceschanged', onChange); clearTimeout(t); if (!ok) voicesTimedOut = true; res(); };
    const onChange = () => { if (speechSynthesis.getVoices().length) fin(true); };
    const t = setTimeout(() => fin(false), 2000);
    speechSynthesis.addEventListener('voiceschanged', onChange);
  });
}
const voiceFor = code => chooseVoice(speechSynthesis.getVoices().map(v => ({ name: v.name, lang: v.lang, v })), code);
let noVoiceSink = () => {}; // the patient screen shows "no voice for this language" through this
// While Nabz speaks the mic is off. The patient taps "Bolna hai" to cut it short (see patientView).
// If this device has no voice that can read the language, nothing is spoken (the default voice would garble it): the screen says so and the flow goes on.
async function speak(text, lang, o) {
  o = o || {};
  if (!('speechSynthesis' in window)) { await new Promise(r => setTimeout(r, 600)); return; }
  await voicesReady();
  const code = o.code || langCode(lang), v = voiceFor(code);
  if (!v) { noVoiceSink(code.slice(0, 2)); await new Promise(r => setTimeout(r, 600)); return; }
  noVoiceSink(null);
  return new Promise(resolve => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spokenText(text, code.slice(0, 2))); u.voice = v.v; u.lang = v.lang;
    u.rate = 0.92; u.pitch = o.pitch || 1;
    speaking = true;
    const done = () => { speaking = false; resolve(); };
    u.onend = done; u.onerror = done;
    speechSynthesis.speak(u);
  });
}

// ------------------------------------------------------------------ speech input (Wispr Flow -> Web Speech -> typing)
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const stt = { wisprFailures: 0, webSpeechFailures: 0, current: null };
const sttEngine = () => { const s = getSettings(); return chooseSttEngine({ wisprConfigured: !!s.wisprKey, wisprFailures: stt.wisprFailures, webSpeechAvailable: !!SR, webSpeechFailures: stt.webSpeechFailures }); };
let liveSink = () => {};

function listenWebSpeech(lang) {
  return new Promise(res => {
    const rec = new SR(); rec.lang = langCode(lang); rec.interimResults = true; rec.maxAlternatives = 1;
    let done = false;
    const fin = v => { if (done) return; done = true; clearTimeout(t); stt.current = null; res(v); };
    const t = setTimeout(() => { try { rec.abort(); } catch (e) { /* */ } fin({ timeout: true }); }, ERROR_POLICY.silenceTimeoutMs);
    rec.onresult = e => {
      clearTimeout(t); const r = e.results[e.results.length - 1]; liveSink(r[0].transcript);
      if (r.isFinal) fin({ text: r[0].transcript, confidence: r[0].confidence || undefined, engine: 'webspeech' });
    };
    rec.onerror = e => fin(e.error === 'no-speech' ? { timeout: true } : e.error === 'aborted' ? { cancel: true } : { error: e.error });
    rec.onend = () => fin({ timeout: true });
    stt.current = { cancel: () => { try { rec.abort(); } catch (e) { /* */ } fin({ cancel: true }); } };
    try { rec.start(); } catch (e) { fin({ error: String(e) }); }
  });
}
// Records the mic as Float32 (ScriptProcessor) until ~1.2 s of silence; { timeout } after 8 s of silence. Mic tracks are released afterwards.
async function recordUtterance() {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { throw new Error('no mic'); }
  const ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') await ac.resume();
  const src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(4096, 1, 1), chunks = [];
  let spoke = false, quiet = 0, ms = 0, cancelled = false, finished = false;
  return new Promise(res => {
    const finish = () => {
      if (finished) return; finished = true;
      proc.onaudioprocess = null; try { src.disconnect(); proc.disconnect(); } catch (e) { /* */ }
      stream.getTracks().forEach(t => t.stop()); const rate = ac.sampleRate; ac.close();
      if (cancelled) return res({ cancel: true });
      if (!spoke) return res({ timeout: true });
      const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
      res({ samples: all, rate });
    };
    proc.onaudioprocess = e => {
      const d = new Float32Array(e.inputBuffer.getChannelData(0)), dur = d.length / ac.sampleRate * 1000;
      let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
      const loud = Math.sqrt(sum / d.length) > 0.02;
      ms += dur; if (loud) { spoke = true; quiet = 0; } else quiet += dur;
      if (spoke) chunks.push(d);
      if ((spoke && quiet >= 1200) || (!spoke && ms >= ERROR_POLICY.silenceTimeoutMs) || ms >= ERROR_POLICY.maxRecordMs) finish();
    };
    stt.current = { cancel: () => { cancelled = true; finish(); } };
    src.connect(proc); proc.connect(ac.destination);
  });
}
async function fetchTimeout(url, init, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal }); } finally { clearTimeout(t); }
}
// Wispr Flow REST: 16 kHz mono PCM16 WAV, base64, through the nginx proxy. Key comes from Settings.
async function wisprTranscribe(rec, lang) {
  const s = getSettings(); let tries = 0;
  const audio = bytesToBase64(encodeWav(downsampleBuffer(rec.samples, rec.rate, 16000), 16000));
  const req = buildWisprRequest(audio, lang);
  for (;;) {
    try {
      const r = await fetchTimeout(req.url, { method: req.method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.wisprKey }, body: JSON.stringify(req.body) }, timeoutFor('wispr'));
      const p = parseWisprResponse(await r.text());
      if (p.ok) return { text: p.text, detectedLang: p.detectedLang, engine: 'wispr' };
      if (r.ok && p.error === 'empty transcript') return { timeout: true };
      throw new Error(p.error || 'HTTP ' + r.status);
    } catch (e) { if (!shouldRetry('wispr', tries++)) throw e; }
  }
}
async function listen(lang) {
  const eng = sttEngine();
  if (eng === 'typing') return { typing: true };
  if (eng === 'webspeech') { const r = await listenWebSpeech(lang); if (r.error) stt.webSpeechFailures++; return r; }
  try {
    const rec = await recordUtterance();
    if (rec.timeout || rec.cancel) return rec;
    liveSink('...'); return await wisprTranscribe(rec, lang);
  } catch (e) { stt.wisprFailures++; return { error: 'wispr', engine: 'wispr' }; }
}
const stopListening = () => { if (stt.current) stt.current.cancel(); };

// ------------------------------------------------------------------ LLM (Anthropic Messages API via the /llm/ proxy), key from Settings
async function callLlm(system, user) {
  const s = getSettings(); if (!s.llmKey) throw new Error('AI key not set');
  let tries = 0;
  for (;;) {
    try {
      const r = await fetchTimeout('/llm/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': s.llmKey,
        'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: s.llmModel || 'claude-haiku-4-5', max_tokens: 1024, system, messages: [{ role: 'user', content: user }] }) }, timeoutFor('llm'));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); return j.content[0].text;
    } catch (e) { if (!shouldRetry('llm', tries++) || !s.llmKey) throw e; }
  }
}

// Pulse line: beats only while listening (class "on"), flat otherwise. Purely visual.
function pulseLine() {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'pulse-line'); svg.setAttribute('viewBox', '0 0 240 40'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'none');
  const flat = document.createElementNS(NS, 'path'); flat.setAttribute('class', 'flat'); flat.setAttribute('d', 'M0 20H240');
  const g = document.createElementNS(NS, 'g'), beat = document.createElementNS(NS, 'path'); beat.setAttribute('class', 'beat');
  beat.setAttribute('d', 'M0 20H20L26 8L34 34L40 20H80L86 8L94 34L100 20H140L146 8L154 34L160 20H200L206 8L214 34L220 20H260L266 8L274 34L280 20H320'); g.append(beat);
  svg.append(flat, g); return svg;
}

// ------------------------------------------------------------------ routing
const patientOnly = location.hash === '#patient'; // the QR link shows ONLY the patient view
const route = () => patientOnly ? 'patient' : (location.hash || '#doctor').slice(1);
window.addEventListener('hashchange', () => start());
function start() {
  stopListening(); if ('speechSynthesis' in window) speechSynthesis.cancel();
  db = loadDb();
  const r = route();
  if (r === 'patient') patientView(); else if (r === 'nurse') nurseView(); else doctorView(r.startsWith('doctor:') ? r.slice(7) : 'queue');
}

// ================================================================== PATIENT VIEW (only this view is reachable from the QR link)
function patientView() {
  let st = initPatientState({ id: 'P-' + Math.random().toString(36).slice(2, 8) });
  let lastSay = '', rbRows = null, rbAsk = '', noVoiceLang = null, status = '', pendingEv = 0, chain = Promise.resolve(), listenSeq = 0, skipSpeech = false;
  const L = () => st.lang || 'hi';
  const ctx = () => ({ bank: db.bank, phrases: db.phrases, allocToken: nextToken });
  const el = { live: h('div', { class: 'live' }), status: h('div', { class: 'status' }), pulse: pulseLine() };
  const syncPulse = () => el.pulse.classList.toggle('on', status.startsWith('🎤'));
  liveSink = t => { el.live.textContent = t; };
  noVoiceSink = l => { if (l !== noVoiceLang) { noVoiceLang = l; render(); } };

  function render() {
    const T = STR[L()], step = st.step, body = [];
    if (step === 'language') body.push(h('div', { class: 'tiles' }, LANGS.map(l => h('button', { class: 'tile', lang: l.speech, onclick: () => { push({ type: 'LANG_CHOSEN', lang: l.code }); } }, h('span', { class: 'nat' }, l.native), l.code === 'en' ? null : h('span', { class: 'eng' }, l.name)))));
    if (step === 'who') { body.push(h('button', { class: 'big', onclick: () => push({ type: 'WHO_CHOSEN', who: 'self' }) }, T.whoSelf)); body.push(h('button', { class: 'big', onclick: () => push({ type: 'WHO_CHOSEN', who: 'family' }) }, T.whoFamily)); }
    if (step === 'readback' && rbRows) body.push(h('div', { class: 'readback', lang: langCode(L()) }, h('dl', {}, rbRows.map(r => [h('dt', {}, r.label), h('dd', {}, r.skipped ? '\u2014' : r.line)])), h('p', { class: 'rb-ask' }, rbAsk)));
    if (step === 'questions' || step === 'readback') {
      const y = YNK[L()]; body.push(h('div', { class: 'row yn' }, y.map(t => h('button', { class: 'big', onclick: () => push({ type: 'TEXT_ENTERED', text: t }) }, t))));
    }
    if (step === 'submit') { body.push(h('button', { class: 'big primary', onclick: () => push({ type: 'SUBMIT' }) }, T.submit)); body.push(h('button', { class: 'big', onclick: () => push({ type: 'DISCARD' }) }, T.dontSubmit)); }
    if (stepListens(st) && (st.textbox || sttEngine() === 'typing')) {
      const inp = h('input', { placeholder: T.typeHere, class: 'typebox' });
      const go = () => { const v = inp.value.trim(); if (v) { inp.value = ''; push({ type: 'TEXT_ENTERED', text: v }); } };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      body.push(h('div', { class: 'row typerow' }, inp, h('button', { class: 'primary', onclick: go }, T.send)));
    }
    if (stepListens(st) && !(st.textbox || sttEngine() === 'typing')) body.push(h('button', { class: 'big primary speak-btn' + (speaking ? ' pulse' : ''), onclick: () => { skipSpeech = true; if ('speechSynthesis' in window) speechSynthesis.cancel(); push({ type: 'BARGE_IN' }); } }, '🎤 ' + T.speak));
    const post = (step === 'done') ? postVisit() : null;
    mount(h('div', { class: 'patient' }, h('div', { class: 'phead' }, h('strong', { class: 'wordmark' }, 'Nabz'), st.token ? h('span', { class: 'led' }, '#' + st.token) : null),
      h('div', { class: 'nabz-say', lang: langCode(L()) }, lastSay || '...'), el.pulse, el.status, el.live, noVoiceLang ? h('div', { class: 'muted novoice' }, STR.en.noVoice, noVoiceLang === 'en' ? null : [h('br'), h('span', { lang: langCode(L()) }, T.noVoice)]) : null, ...body, post, keyNotes()));
    el.status.textContent = status; syncPulse();
  }
  function keyNotes() {
    const k = getSettings(), n = [];
    if (!k.wisprKey) n.push('Wispr key not set: using browser speech');
    if (!k.llmKey) n.push('AI key not set: using keyword matching');
    return h('div', { class: 'muted keynote' }, n.map(t => h('div', {}, t)));
  }
  function setStatus(s) { status = s; el.status.textContent = s; syncPulse(); }

  function postVisit() {
    const T = STR[L()], tokInp = h('input', { value: st.token || '', placeholder: T.enterToken, inputmode: 'numeric' }), out = h('div', { class: 'nabz-say small' });
    const rec = () => db.rx[tokInp.value.trim()];
    const gate = () => { const r = rec(); if (!r) { out.textContent = T.noRx; return null; } if (!canReleasePrescription(r).ok) { out.textContent = T.noRx; return null; } return r; };
    return h('div', { class: 'card' }, tokInp, h('div', { class: 'row yn' },
      h('button', { class: 'big primary', onclick: () => suniye(gate(), out) }, T.listen),
      h('button', { class: 'big', onclick: () => poochiye(gate(), out, tokInp.value.trim()) }, T.ask)), out);
  }
  async function suniye(r, out) {
    if (!r) return;
    let spokenText = r.text, code = 'en-IN', note = '';
    try {
      const tl = await callLlm('Translate the prescription into ' + LANGS.find(l => l.code === L()).name + '. Keep every medicine name and every number exactly as written (digits stay digits). Do not add or remove anything. Reply with the translation only.', r.text);
      const c = chooseSpokenPrescription(r.text, tl); spokenText = c.text; if (!c.usedOriginal) code = langCode(L()); else note = ' (original)';
    } catch (e) { /* no LLM: read the original */ }
    out.textContent = spokenText + note; await speak(spokenText, L(), { code });
  }
  async function poochiye(r, out, tok) {
    if (!r) return; const T = STR[L()];
    await speak(T.askMedQ, L());
    let q = '';
    if (sttEngine() !== 'typing') { const res = await listen(L()); q = (res.text || '').trim(); }
    if (!q) q = (prompt(T.askMedQ) || '').trim();
    if (!q) return;
    if (detectRedFlags(q, db.phrases).flagged) { const p = db.patients.find(x => String(x.token) === String(tok)); if (p) { p.flags = (p.flags || []).concat([{ phraseId: 'late', label: 'Red flag (post-visit)', quote: q }]); saveDb(); } }
    const a = answerMedicineQuestion(q, r, L());
    if (a.saveForDoctor.length) { r.patientQuestions = (r.patientQuestions || []).concat(a.saveForDoctor); saveDb(); }
    out.textContent = a.text; await speak(a.text, L());
  }

  function push(ev) { stopListening(); listenSeq++; pendingEv++; chain = chain.then(() => handle(ev)).catch(console.error).then(() => { pendingEv--; if (!pendingEv) autoListen(); }); }
  async function handle(ev) {
    const r = patientReduce(st, ev, ctx()); st = r.state;
    if (ev.type === 'LANG_CHOSEN') noVoiceLang = null;
    if (ev.type === 'UTTERANCE' || ev.type === 'TEXT_ENTERED') { el.live.textContent = ev.text || ''; }
    for (const f of r.effects) {
      if (f.type === 'speak') { if (f.kind === 'readback') { rbRows = f.rows; rbAsk = f.ask; } lastSay = f.kind === 'readback' ? f.header : f.text; render(); if (!skipSpeech) { setStatus('🔊'); render(); await speak(f.text, L()); render(); } }
      else if (f.type === 'stop_speaking') { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
      else if (f.type === 'show_textbox') render();
      else if (f.type === 'switch_engine') { if (f.from === 'wispr') stt.wisprFailures = Math.max(stt.wisprFailures, ERROR_POLICY.wisprMaxFailures); }
      else if (f.type === 'llm') {
        setStatus(STR[L()].thinking); render();
        let raw = null;
        try { raw = await callLlm(f.request.system, f.request.user); } catch (e) { raw = null; }
        const r2 = patientReduce(st, raw ? { type: 'LLM_RESULT', raw } : { type: 'LLM_FAILED' }, ctx()); st = r2.state;
        for (const g of r2.effects) if (g.type === 'speak') { lastSay = g.text; render(); await speak(g.text, L()); }
      }
      else if (f.type === 'save') { db.patients = db.patients.filter(p => p.id !== st.id).concat([clone(st)]); saveDb(); }
      else if (f.type === 'delete_all') { db.patients = db.patients.filter(p => p.id !== st.id); saveDb(); }
    }
    skipSpeech = false; setStatus(''); render();
  }
  async function autoListen() {
    if (!stepListens(st) || st.textbox || skipSpeech) { if (skipSpeech) { skipSpeech = false; } else return; }
    if (!stepListens(st) || st.textbox || sttEngine() === 'typing') { render(); return; }
    const my = ++listenSeq; setStatus('🎤 ...'); el.live.textContent = '';
    const r = await listen(L());
    if (my !== listenSeq) return;
    if (r.cancel) return;
    if (r.typing) { render(); return; }
    if (r.timeout) push({ type: 'TIMEOUT' });
    else if (r.error) { push({ type: 'STT_FAILED', engine: r.engine || sttEngine() }); }
    else push({ type: 'UTTERANCE', text: r.text, confidence: r.confidence, engine: r.engine, detectedLang: r.detectedLang, at: Date.now() });
  }
  render(); push({ type: 'START' });
}

// ================================================================== DOCTOR VIEW
const TABS = [['queue', 'Queue'], ['bank', 'Questions'], ['rx', 'Prescription'], ['flags', 'Red flags'], ['nurse', 'Nurse'], ['demo', 'Demo'], ['settings', 'Settings']];
function shell(active, ...body) {
  return h('div', {}, h('div', { class: 'topbar' }, h('strong', { class: 'wordmark' }, 'Nabz'), TABS.map(([k, n]) => h('a', { href: '#doctor:' + k, class: k === active ? 'active' : '' }, n))), h('div', { class: 'wrap' }, body));
}
let selected = null;
function doctorView(tab) {
  const views = { queue: tabQueue, bank: tabBank, rx: tabRx, flags: tabFlags, nurse: () => nurseBody(rerender), demo: tabDemo, settings: tabSettings };
  const rerender = () => mount(shell(tab, (views[tab] || tabQueue)(rerender)));
  rerender();
}
function tabQueue(rerender) {
  const q = buildDoctorQueue(db.patients), link = location.origin + location.pathname + '#patient';
  const sel = db.patients.find(p => p.id === selected && p.submitted);
  const list = [], out = [h('div', { class: 'card linkcard' }, h('strong', {}, 'Patient link (QR target): '), h('a', { href: link, target: '_blank' }, link), ' ',
    h('button', { class: 'small', onclick: () => navigator.clipboard && navigator.clipboard.writeText(link) }, 'Copy'),
    h('div', { class: 'muted' }, 'Anyone opening this link sees only the patient screen. Data stays in this browser.')),
  h('h2', {}, 'Queue (token order)'), q.length ? null : h('p', { class: 'muted' }, 'No submitted patients yet.')];
  q.forEach(i => list.push(h('div', { class: 'q qrow' + (i.id === selected ? ' sel' : '') }, h('span', { class: 'qwho' }, h('span', { class: 'led', title: 'Token ' + i.token, 'aria-label': 'Token ' + i.token }, i.token), ' ', i.flagged ? h('span', { class: 'badge flag' }, 'Red flag') : null, i.seen ? h('span', { class: 'muted' }, ' seen') : null),
    h('span', { class: 'row' }, h('button', { class: 'small', onclick: () => { selected = i.id; rerender(); } }, 'Open'),
      h('button', { class: 'small', onclick: () => { const p = db.patients.find(x => x.id === i.id); p.seen = !p.seen; saveDb(); rerender(); } }, 'Mark seen')))));
  const head = out.splice(1);
  return [out[0], h('div', { class: 'split' }, h('div', { class: 'queue' }, head, list), h('div', { class: 'sheetcol' }, sel ? summaryCard(sel, rerender) : null))];
}
function summaryCard(p, rerender) {
  const s = buildSummary(p, db.bank);
  const label = { said: 'said', denied: 'denied', not_asked: 'not asked', dont_know: "don't know" };
  return h('div', { class: 'card parcha' }, h('h2', {}, 'Token ' + s.token + ' summary'),
    s.complaints.length ? h('p', {}, h('strong', {}, 'Complaints: '), s.complaints.join('; ')) : null,
    s.lines.map(l => h('div', { class: 'q line ' + l.status + (l.badge ? ' needs' : '') + (l.incorrect ? ' incorrect' : '') },
      h('span', { class: 'txt' }, h('strong', { class: 'qq' }, l.question), ' ', h('span', { class: 'st ' + l.status }, label[l.status] || l.status), l.cleaned ? h('span', { class: 'cleaned' }, ' ' + l.cleaned) : '', ' ',
        l.aiTag ? h('span', { class: 'badge ai' }, 'AI-suggested \u00b7 ' + l.aiTag) : null, ' ', l.badge ? h('span', { class: 'badge check' }, l.badge) : null, l.incorrect ? ' (marked incorrect)' : '', l.quote ? h('span', { class: 'quote' }, 'Patient said: "' + l.quote + '"') : null),
      h('button', { class: 'small', onclick: () => { const i = db.patients.findIndex(x => x.id === p.id); db.patients[i] = markLineIncorrect(db.patients[i], l.key); saveDb(); rerender(); } }, l.incorrect ? 'Undo' : 'Incorrect'))),
    (p.savedForDoctor || []).length ? h('p', {}, h('strong', {}, 'Patient asked the doctor: '), p.savedForDoctor.join(' | ')) : null);
}
function tabBank(rerender) {
  const out = [h('h2', {}, 'Question bank (your order)')];
  const status = { approved: '', proposed: 'Proposed', pending: 'Confirm' };
  db.bank.forEach(q => out.push(h('div', { class: 'q' }, h('span', {}, h('strong', {}, q.topic + ': '), questionText(q, 'en', 'self'), ' ', q.status !== 'approved' ? h('span', { class: 'badge prop' }, status[q.status]) : null),
    q.status === 'proposed' ? h('span', { class: 'row' }, h('button', { class: 'small primary', onclick: () => { db.bank = approveProposed(db.bank, q.id); saveDb(); rerender(); } }, 'Approve'), h('button', { class: 'small', onclick: () => { db.bank = rejectProposed(db.bank, q.id); saveDb(); rerender(); } }, 'Reject'))
      : q.status === 'pending' ? h('span', { class: 'row' }, h('button', { class: 'small primary', onclick: () => { db.bank = confirmQuestion(db.bank, q.id); saveDb(); rerender(); } }, 'Confirm'), h('button', { class: 'small', onclick: () => { db.bank = rejectProposed(db.bank, q.id); saveDb(); rerender(); } }, 'Discard')) : null)));
  const inp = h('input', { placeholder: 'Say or type: "Fever mein travel bhi poochho."' }), msg = h('p', { class: 'muted' });
  const add = text => { const p = parseDoctorQuestion(text); if (!p) { msg.textContent = 'Could not understand. Try: "Fever mein travel bhi poochho."'; return; } db.bank = addQuestionToBank(db.bank, p); saveDb(); rerender(); };
  const mic = h('button', { onclick: async () => { if (!SR) { msg.textContent = 'Voice not supported here; type instead.'; return; } const r = new SR(); r.lang = 'hi-IN'; r.onresult = e => { inp.value = e.results[0][0].transcript; add(inp.value); }; r.onerror = () => { msg.textContent = 'Mic failed; type instead.'; }; r.start(); } }, '🎤 Speak');
  out.push(h('div', { class: 'card' }, h('h3', {}, 'Add a question'), inp, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => add(inp.value) }, 'Add'), mic), msg,
    h('p', { class: 'muted' }, 'It appears at the end of its topic with "Confirm"; it is only asked after you confirm.')));
  return out;
}
function tabRx(rerender) {
  const q = buildDoctorQueue(db.patients), sel = h('select', {}, q.map(i => h('option', { value: i.token }, 'Token ' + i.token)));
  const cur = () => db.rx[sel.value] || { text: '', explanation: '', doctorConsent: false, patientConsent: false };
  const text = h('textarea', { placeholder: 'Tab Paracetamol 500 mg 1-0-1 for 3 days' }), expl = h('textarea', { placeholder: 'Yeh bukhar ke liye hai.' });
  const dc = h('input', { type: 'checkbox' }), pc = h('input', { type: 'checkbox' }), warn = h('p', { class: 'badge check' }), info = h('div', { class: 'muted' });
  const load = () => { const r = cur(); text.value = r.text; expl.value = r.explanation; dc.checked = r.doctorConsent; pc.checked = r.patientConsent;
    const p = db.patients.find(x => String(x.token) === sel.value); info.textContent = p && p.savedForDoctor && p.savedForDoctor.length ? 'Saved patient questions: ' + p.savedForDoctor.join(' | ') : '';
    const rq = (db.rx[sel.value] || {}).patientQuestions; if (rq && rq.length) info.textContent += ' Medicine questions for you: ' + rq.join(' | '); check(); };
  const check = () => { const n = medicineNeedsCheck(text.value); warn.textContent = n.length ? 'Needs check: ' + n.join(', ') : ''; warn.style.display = n.length ? '' : 'none'; };
  text.addEventListener('input', check); sel.addEventListener('change', load);
  const rec = h('button', { onclick: () => { if (!SR) { alert('Voice not supported; type the explanation.'); return; } const r = new SR(); r.lang = 'hi-IN'; r.onresult = e => { expl.value = e.results[0][0].transcript; }; r.start(); } }, '🎤 Record explanation');
  const status = h('p', {});
  const save = () => { if (!sel.value) return; const old = db.rx[sel.value] || {}; db.rx[sel.value] = { ...old, text: text.value, explanation: expl.value, doctorConsent: dc.checked, patientConsent: pc.checked }; saveDb();
    const c = canReleasePrescription(db.rx[sel.value]); status.textContent = c.ok ? 'Saved. Patient can use Suniye / Poochiye.' : 'Saved, but not released. Missing: ' + c.missing.join(', '); };
  setTimeout(load, 0);
  return [h('h2', {}, 'Prescription'), q.length ? null : h('p', { class: 'muted' }, 'No submitted patients yet.'), h('div', { class: 'card' }, h('label', {}, 'Patient'), sel, h('label', {}, 'Prescription'), text, warn,
    h('label', {}, 'Explanation (patient hears this when asking why)'), expl, rec, info,
    h('div', {}, h('label', {}, dc, ' Doctor consent to release'), h('label', {}, pc, ' Patient consent')), h('button', { class: 'primary', onclick: save }, 'Save'), status)];
}
function tabFlags(rerender) {
  const out = [h('h2', {}, 'Red-flag phrases (editable)')];
  db.phrases.forEach(p => out.push(h('div', { class: 'card' }, h('strong', {}, p.label), h('div', { class: 'muted' }, p.terms.join(' | ')))));
  const lab = h('input', { placeholder: 'Label' }), terms = h('input', { placeholder: 'Phrase(s), separated by |' });
  out.push(h('div', { class: 'card' }, h('h3', {}, 'Add phrase'), lab, terms, h('button', { class: 'primary', onclick: () => { if (!lab.value || !terms.value) return; db.phrases = addRedFlagPhrase(db.phrases, { label: lab.value, terms: terms.value.split('|').map(s => s.trim()).filter(Boolean) }); saveDb(); rerender(); } }, 'Add')));
  out.push(h('h2', {}, 'Proposed by nurse'));
  db.proposals.forEach((pr, i) => out.push(h('div', { class: 'q' }, h('span', {}, '"' + pr.terms[0] + '"'), h('span', { class: 'row' },
    h('button', { class: 'small primary', onclick: () => { db.phrases = approveRedFlagProposal(db.phrases, pr); db.proposals.splice(i, 1); saveDb(); rerender(); } }, 'Approve'),
    h('button', { class: 'small', onclick: () => { db.proposals.splice(i, 1); saveDb(); rerender(); } }, 'Reject')))));
  if (!db.proposals.length) out.push(h('p', { class: 'muted' }, 'None.'));
  return out;
}
function tabSettings(rerender) {
  const s = getSettings(), f = {}, msg = h('p', {});
  const field = (k, label, ph, type) => [h('label', {}, label), (f[k] = h('input', { value: s[k] || '', placeholder: ph || '', type: type || 'text', autocomplete: 'off' }))];
  const stat = (on, offText, onText) => h('p', { class: on ? 'badge ok' : 'badge check' }, on ? onText : offText);
  return [h('h2', {}, 'Settings'), h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Keys are stored only in this browser (localStorage) and are sent only with the request that needs them. Nabz works fully without any key.'),
    h('h3', {}, 'Wispr Flow speech-to-text'), stat(!!s.wisprKey, 'Wispr key not set: using browser speech', 'Wispr key set'), field('wisprKey', 'Wispr API key', '', 'password'),
    h('h3', {}, 'AI model (Claude)'), stat(!!s.llmKey, 'AI key not set: using keyword matching', 'AI key set'), field('llmKey', 'AI API key', '', 'password'), field('llmModel', 'Model', 'claude-haiku-4-5'),
    h('button', { class: 'primary', onclick: () => { const o = {}; Object.keys(f).forEach(k => { o[k] = f[k].value.trim(); }); setSettings(o); stt.wisprFailures = 0; stt.webSpeechFailures = 0; rerender(); } }, 'Save'), msg),
  voicesCard(),
  h('div', { class: 'card' }, h('h3', {}, 'Data'), h('button', { class: 'danger', onclick: () => { if (confirm('Delete all Nabz data in this browser?')) { localStorage.removeItem(DBK); db = loadDb(); start(); } } }, 'Delete all data'))];
}

function voicesCard() {
  const list = h('ul', { class: 'voices' }, h('li', { class: 'muted' }, 'Loading voices...'));
  voicesReady().then(() => {
    const vs = 'speechSynthesis' in window ? speechSynthesis.getVoices() : [];
    list.replaceChildren(...LANGS.map(l => { const v = chooseVoice(vs.map(x => ({ name: x.name, lang: x.lang })), l.speech);
      return h('li', {}, h('strong', {}, l.name + ': '), v ? v.name + ' (' + v.lang + ')' + (v.lang.slice(0, 2) !== l.code ? ' - uses a Hindi voice' : '') : 'none (screen only)'); }));
  });
  return h('div', { class: 'card' }, h('h3', {}, 'Voices on this device'), list);
}

// ================================================================== NURSE
function nurseView() { const re = () => mount(shell('nurse', nurseBody(re))); re(); }
function nurseBody(rerender) {
  const alerts = buildNurseAlerts(db.patients, db.nurseLog), labels = { see_earlier: 'See earlier', keep_in_queue: 'Keep in queue', send_to_emergency: 'Send to emergency' };
  const out = [h('h2', {}, 'Nurse alerts')];
  if (!alerts.length) out.push(h('p', { class: 'muted' }, 'No open alerts.'));
  alerts.forEach(a => out.push(h('div', { class: 'card alert' }, h('h3', {}, 'Token ', h('span', { class: 'led' }, a.token), ' ', h('span', { class: 'badge flag' }, 'Red flag')),
    h('p', {}, 'Patient said: "' + a.quote + '"'), h('p', { class: 'muted' }, a.consistencyNote),
    h('div', { class: 'row' }, a.actions.map(ac => h('button', { class: ac === 'send_to_emergency' ? 'danger' : '', onclick: () => { db.nurseLog = recordNurseAction(db.nurseLog, { patientId: a.patientId, token: a.token, action: ac, at: Date.now() }); saveDb(); rerender(); } }, labels[ac]))))));
  const words = h('input', { placeholder: 'Words the patient said that should have been flagged' });
  out.push(h('div', { class: 'card' }, h('h3', {}, 'Missed red flag'), words, h('button', { onclick: () => { if (!words.value.trim()) return; db.proposals.push(proposeMissedRedFlag(words.value)); saveDb(); words.value = ''; alert('Sent to the doctor for approval.'); } }, 'Propose phrase')));
  out.push(h('h3', {}, 'Log'));
  db.nurseLog.slice().reverse().forEach(l => out.push(h('div', { class: 'q' }, h('span', {}, 'Token ' + l.token + ': ' + labels[l.action]), h('span', { class: 'muted' }, new Date(l.at).toLocaleTimeString()))));
  return out;
}

// ================================================================== DEMO (three patients played aloud as backup)
function tabDemo(rerender) {
  const log = h('div', { class: 'card' }), btn = h('button', { class: 'primary' }, 'Play demo (3 patients, aloud)');
  btn.onclick = async () => {
    btn.disabled = true; log.replaceChildren();
    const ctx0 = () => ({ bank: db.bank, phrases: db.phrases, allocToken: nextToken });
    for (const sc of DEMO_SCRIPTS) {
      let st = initPatientState({ id: 'D-' + Math.random().toString(36).slice(2, 6) }); st.demo = true;
      log.append(h('h3', {}, sc.title));
      const line = (who, t) => log.append(h('div', { class: 'demo-line ' + who }, (who === 'pt' ? 'Patient: ' : 'Nabz: ') + t));
      const run = async ev => {
        const r = patientReduce(st, ev, ctx0()); st = r.state;
        for (const f of r.effects) {
          if (f.type === 'speak') { if (f.kind === 'readback') { line('nb', f.header); f.rows.forEach(r => line('nb', '   ' + r.label + ' \u2192 ' + (r.skipped ? '\u2014' : r.line))); line('nb', f.ask); } else line('nb', f.text); await speak(f.text, st.lang || 'hi'); }
          if (f.type === 'save') { db.patients = db.patients.filter(p => p.id !== st.id).concat([clone(st)]); saveDb(); }
          if (f.type === 'llm') { const r2 = patientReduce(st, { type: 'LLM_RESULT', raw: JSON.stringify(sc.llm) }, ctx0()); st = r2.state; for (const g of r2.effects) if (g.type === 'speak') { line('nb', g.text); await speak(g.text, st.lang); } }
        }
      };
      await run({ type: 'START' }); await run({ type: 'LANG_CHOSEN', lang: sc.lang }); await run({ type: 'WHO_CHOSEN', who: sc.who });
      for (const u of sc.utterances) { line('pt', u); await speak(u, sc.lang, { pitch: 1.35 }); await run({ type: 'UTTERANCE', text: u, confidence: 0.9 }); }
      await run({ type: 'SUBMIT' });
    }
    btn.disabled = false; saveDb();
  };
  return [h('h2', {}, 'Demo'), h('p', { class: 'muted' }, 'Plays the fever patient, the stomach-pain patient ("Khoon nahi aaya": no flag) and a family member ("seene mein dard, saans phool rahi": flag). Results appear in Queue and Nurse like real patients.'), btn,
    h('button', { onclick: () => { db.patients = db.patients.filter(p => !p.demo); saveDb(); rerender(); } }, 'Remove demo patients'), log];
}

start();
