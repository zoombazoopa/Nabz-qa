// Nabz UI: DOM, speech, network, storage. All decisions come from core.js.
import {
  ERROR_POLICY, NURSE_ACTIONS, spokenText, initPatientState, patientReduce, stepListens, chooseSttEngine, shouldRetry, timeoutFor,
  chooseSpokenPrescription, answerMedicineQuestion, canReleasePrescription, detectRedFlags, medicineNeedsCheck,
  parseDoctorQuestion, addQuestionToBank, confirmQuestion, approveProposed, rejectProposed,
  buildDoctorQueue, buildSummary, markLineIncorrect, buildNurseAlerts, recordNurseAction,
  proposeMissedRedFlag, approveRedFlagProposal, addRedFlagPhrase, questionText, extractMedicines,
  allocateToken, chooseVoice, downsampleBuffer, encodeWav, bytesToBase64, buildWisprRequest, parseWisprResponse,
  answerOptions, readbackOptions, releasedPrescription, progressOf, joinSpeechResults, NURSE_ACTION_INFO, canonical, touchStamp, deletePatient, resetDb,
} from './core.js';
import { startSync, notifySaved, fetchToken, isOn as syncOn } from './sync.js';
import { LANGS, STR, YNK, RED_FLAG_SEEDS, BANK_SEED, DEMO_SCRIPTS, AGE_BANDS, SEX_OPTIONS } from './data.js';

// ------------------------------------------------------------------ storage
const DBK = 'nabz.db.v1', SETK = 'nabz.settings.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function loadDb() {
  try { // banks saved before labels existed get the seed labels back (matched by id)
    const d = JSON.parse(localStorage.getItem(DBK));
    if (d && d.bank) { addMissingSeeds(d.bank); d.bank.forEach(q => { const sd = BANK_SEED.find(b => b.id === q.id); if (sd) { if (!q.label) q.label = sd.label; if (!q.kind && sd.kind) q.kind = sd.kind; if (!q.options && sd.options) q.options = sd.options; } }); return d; }
  } catch (e) { /* fresh */ }
  return { patients: [], bank: clone(BANK_SEED), phrases: clone(RED_FLAG_SEEDS), nurseLog: [], rx: {}, proposals: [], tokenCounter: 0 };
}
// A bank saved before a seed question existed (e.g. the Chest / breathing topic) gets it back, after the last question of its topic.
function addMissingSeeds(bank) {
  BANK_SEED.forEach(sd => {
    if (bank.some(q => q.id === sd.id)) return;
    let at = -1; bank.forEach((q, i) => { if (q.topic === sd.topic) at = i; });
    if (at < 0) at = bank.findIndex(q => q.topic === 'General') - 1; // a new topic goes before General
    if (at < -1 || (at === -1 && !bank.some(q => q.topic === 'General'))) at = bank.length - 1;
    bank.splice(at + 1, 0, clone(sd));
  });
}
let db = loadDb();
const saveDb = () => { // never let a stale copy lower the token counter
  try { const old = JSON.parse(localStorage.getItem(DBK)); if (old && old.tokenCounter > (db.tokenCounter || 0)) db.tokenCounter = old.tokenCounter; } catch (e) { /* ignore */ }
  localStorage.setItem(DBK, JSON.stringify(db));
  notifySaved(); // clinic sync (no-op when there is no server)
};
const now = () => Date.now();
const saveBank = () => { db.bankUpdatedAt = now(); saveDb(); };       // sync: the newer bank / phrase list wins as a whole
const savePhrases = () => { db.phrasesUpdatedAt = now(); saveDb(); };
// Clinic sync hands us a merged db: store it and tell the views, but only when something actually changed.
function applySynced(merged) {
  if (canonical(merged) === canonical(db)) return;
  localStorage.setItem(DBK, JSON.stringify(merged)); db = loadDb();
  window.dispatchEvent(new Event('nabz:db'));
}
// A token handed out by the sync server for the submit in progress (null: use the local counter).
let serverToken = null, serverTokenTried = false;
const NEED_TOKEN = { needToken: true };
// The ONE place a token number is handed out: persisted counter, re-read from storage first so reloads and other tabs never repeat a number.
function nextToken() {
  try { const o = JSON.parse(localStorage.getItem(DBK)); if (o && o.tokenCounter > (db.tokenCounter || 0)) db.tokenCounter = o.tokenCounter; } catch (e) { /* keep ours */ }
  if (serverToken != null) { const n = serverToken; serverToken = null; db.tokenCounter = Math.max(db.tokenCounter || 0, n); saveDb(); return n; }
  const n = allocateToken(db); saveDb(); return n;
}
// Reducer allocation is synchronous: with the sync server on, ask it first (throw, fetch, re-run the same event on a snapshot).
const allocToken = () => { if (syncOn() && serverToken == null && !serverTokenTried) throw NEED_TOKEN; return nextToken(); };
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
// Pre-recorded clips (voice/manifest.json, made once by tools/make_voices.py) for Nabz's fixed lines.
// Key = 2-letter language + '|' + the exact line. Anything without a clip (the patient's own words, prescriptions) uses the device voice.
let clips = null, clipAudio = null;
const clipsReady = fetch('voice/manifest.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(m => { clips = m; });
const JESSICA = 'cgSgspJ2msm6clMCkdW9'; // the ElevenLabs voice the clips were made with
const liveCache = new Map();
let speechGen = 0;
// Optional: with an ElevenLabs key in Settings, lines without a clip (read-back, prescriptions) use the same voice live.
async function playLive(text, lang2) {
  const s = getSettings(); if (!s.elevenKey) return false;
  const gen = speechGen, say = spokenText(text, lang2), ck = lang2 + '|' + say;
  try {
    let url = liveCache.get(ck);
    if (!url) {
      const r = await fetchTimeout('tts/v1/text-to-speech/' + (s.elevenVoice || JESSICA) + '?output_format=mp3_44100_64', {
        method: 'POST', headers: { 'xi-api-key': s.elevenKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: say, model_id: 'eleven_v3', language_code: lang2 }) }, 12000);
      if (!r.ok) return false;
      url = URL.createObjectURL(await r.blob()); liveCache.set(ck, url);
    }
    if (gen !== speechGen) return true; // interrupted (e.g. "Bolna hai") while fetching: stay silent
    return await playClip(url);
  } catch (e) { return false; }
}
function stopSpeech() {
  speechGen++;
  if (clipAudio) { const a = clipAudio; clipAudio = null; a.pause(); a.dispatchEvent(new Event('ended')); }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function playClip(src) {
  return new Promise(resolve => {
    const a = new Audio(src); clipAudio = a; speaking = true;
    const done = ok => { if (clipAudio === a) clipAudio = null; speaking = false; resolve(ok); };
    a.addEventListener('ended', () => done(true), { once: true });
    a.addEventListener('error', () => done(false), { once: true });
    a.play().catch(() => done(false));
  });
}
async function speak(text, lang, o) {
  o = o || {};
  await clipsReady;
  const clip = !o.pitch && clips && clips[(o.code || langCode(lang)).slice(0, 2) + '|' + String(text).trim()];
  if (clip) { stopSpeech(); if (await playClip(clip)) return; }
  else if (!o.pitch) { stopSpeech(); if (await playLive(text, (o.code || langCode(lang)).slice(0, 2))) return; }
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

// Continuous recognition: one result per phrase, so a pause mid-sentence does not end the turn. The turn ends endOfSpeechMs after the LAST result.
function listenWebSpeech(lang) {
  return new Promise(res => {
    const rec = new SR(); rec.lang = langCode(lang); rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
    let done = false, quiet = null; const results = [];
    const fin = v => { if (done) return; done = true; clearTimeout(t); clearTimeout(quiet); stt.current = null; res(v); };
    const t = setTimeout(() => { try { rec.abort(); } catch (e) { /* */ } fin({ timeout: true }); }, ERROR_POLICY.silenceTimeoutMs);
    const finish = () => { const j = joinSpeechResults(results); try { rec.stop(); } catch (e) { /* */ } fin(j.text ? { text: j.text, confidence: j.confidence, engine: 'webspeech' } : { timeout: true }); };
    rec.onresult = e => {
      clearTimeout(t); clearTimeout(quiet); results.length = 0;
      for (let i = 0; i < e.results.length; i++) results.push({ transcript: e.results[i][0].transcript, isFinal: e.results[i].isFinal, confidence: e.results[i][0].confidence });
      liveSink(joinSpeechResults(results).text);
      quiet = setTimeout(finish, ERROR_POLICY.endOfSpeechMs);
    };
    rec.onerror = e => fin(e.error === 'no-speech' ? { timeout: true } : e.error === 'aborted' ? { cancel: true } : { error: e.error });
    rec.onend = () => { if (results.length && !done) finish(); else fin({ timeout: true }); };
    stt.current = { cancel: () => { try { rec.abort(); } catch (e) { /* */ } fin({ cancel: true }); } };
    try { rec.start(); } catch (e) { fin({ error: String(e) }); }
  });
}
// Records the mic as Float32 (ScriptProcessor) until endOfSpeechMs of silence; { timeout } after 8 s of silence. Mic tracks are released afterwards.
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
      if ((spoke && quiet >= ERROR_POLICY.endOfSpeechMs) || (!spoke && ms >= ERROR_POLICY.silenceTimeoutMs) || ms >= ERROR_POLICY.maxRecordMs) finish();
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

// LED token: lit digits over dim "88" ghost segments, like the OPD board. Purely visual.
function led(n, size) {
  const t = String(n), ghost = '8'.repeat(t.length);
  return h('span', { class: 'led' + (size ? ' led-' + size : ''), role: 'img', 'aria-label': 'Token ' + n },
    h('span', { class: 'led-ghost', 'aria-hidden': 'true' }, ghost), h('span', { class: 'led-num', 'aria-hidden': 'true' }, t));
}
function brand(href) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 40 20'); svg.setAttribute('class', 'brand-pulse'); svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', 'M1 11H12L15 4L20 17L24 8L26 11H39'); svg.append(path);
  return h(href ? 'a' : 'span', { class: 'brand', href: href || false }, svg, h('span', { class: 'wordmark' }, 'Nabz'));
}

// Small SVG icons drawn as strokes (no emoji). Purely visual.
function icon(cls, vb, paths) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', vb); svg.setAttribute('class', 'ico ' + cls); svg.setAttribute('aria-hidden', 'true');
  paths.forEach(([tag, a]) => { const e = document.createElementNS(NS, tag); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); });
  return svg;
}
const GLYPHS = { // B6: one weight for every answer glyph
  yes: [['path', { d: 'M6 18l7.5 7.5L28 9' }]],
  no: [['path', { d: 'M8 8l18 18M26 8L8 26' }]],
  dont_know: [['path', { d: 'M11 11.5a6 6 0 1 1 8.6 5.4c-1.6.8-2.6 2-2.6 3.8V22' }], ['circle', { cx: '17', cy: '28', r: '1.3', class: 'fill' }]],
};
const glyph = id => GLYPHS[id] ? icon('glyph', '0 0 34 34', GLYPHS[id]) : null;
const micIcon = () => icon('mic', '0 0 22 30', [['rect', { x: '6', y: '1.5', width: '10', height: '17', rx: '5', class: 'fill' }], ['path', { d: 'M2 14a9 9 0 0 0 18 0M11 23v5M6 28.5h10' }]]);
const speakerIcon = () => icon('spk', '0 0 28 28', [['path', { d: 'M3 10h5l7-6v20l-7-6H3z', class: 'fill' }], ['path', { d: 'M19 9.5a6 6 0 0 1 0 9M22.5 6a11 11 0 0 1 0 16' }]]);
const replayIcon = () => icon('rep', '0 0 20 20', [['path', { d: 'M4.5 7.5A6.5 6.5 0 1 1 3.6 12' }], ['path', { d: 'M4.3 3.2v4.6h4.6' }]]);
// Words painted on the patient housing, per language. Labels only.
const UI = {
  replay: { hi: 'phir se suniye', mr: 'पुन्हा ऐका', te: 'మళ్ళీ వినండి', bn: 'আবার শুনুন', en: 'play again' },
  answer: { hi: 'jawab', mr: 'उत्तर', te: 'జవాబు', bn: 'উত্তর', en: 'answer' },
  question: { hi: 'sawaal', mr: 'प्रश्न', te: 'ప్రశ్న', bn: 'প্রশ্ন', en: 'question' },
  hush: { hi: 'chup karaiye', mr: 'थांबवा', te: 'ఆపండి', bn: 'থামান', en: 'stop' },
  heard: { hi: 'sun rahe hain', mr: 'ऐकत आहोत', te: 'వింటున్నాం', bn: 'শুনছি', en: 'listening' },
};
const ui = (k, l) => UI[k][l] || UI[k].en;
// B7: Hindi lines in Devanagari (large) with the Roman line small beneath. Other languages are shown as written.
const DEVA = /[ऀ-ॿ]/;
function bi(text, lang) {
  const t = String(text == null ? '' : text);
  if (lang === 'hi' && /[A-Za-z]/.test(t)) { const d = spokenText(t, 'hi'); if (d !== t && DEVA.test(d)) return [h('span', { class: 'tx', lang: 'hi' }, d), h('span', { class: 'ro', lang: 'hi-Latn' }, t)]; }
  return [h('span', { class: 'tx' }, t)];
}
// B4: while Nabz speaks, the talk key reads "chup karaiye / bolna hai" (stop Nabz, then speak).
function speakLabel(text, lang, hush) {
  const b = bi(text, lang); if (!hush) return b;
  if (b[1]) { b[1].textContent = ui('hush', lang) + ' / ' + b[1].textContent; return b; }
  return [b[0], h('span', { class: 'ro' }, ui('hush', lang))];
}
// B12: quotes in a non-Latin script are never set in italics.
const NON_LATIN = /[ऀ-෿]/;
const quoteCls = t => 'voice' + (NON_LATIN.test(String(t || '')) ? ' nonlatin' : '');

// ------------------------------------------------------------------ routing
const patientOnly = location.hash === '#patient'; // the QR link shows ONLY the patient view
const route = () => patientOnly ? 'patient' : (location.hash || '#home').slice(1) || 'home';
window.addEventListener('hashchange', () => start());
function start() {
  stopListening(); stopSpeech(); clearInterval(window.__nabzPoll);
  if (window.__nabzStorage) { window.removeEventListener('storage', window.__nabzStorage); window.removeEventListener('nabz:db', window.__nabzStorage); window.__nabzStorage = null; }
  db = loadDb();
  const r = route();
  if (r === 'patient') patientView();
  else if (r === 'staff' || r === 'nurse' || r === 'doctor:nurse') { if (r !== 'staff') location.replace('#staff'); else staffView(); } // old nurse routes lead to the staff journey
  else if (r === 'doctor:rx') location.replace('#doctor:queue'); // the prescription lives on the queue sheet now
  else if (r === 'doctor' || r.startsWith('doctor:')) doctorView(r.startsWith('doctor:') ? r.slice(7) : 'queue');
  else homeView();
}

// ================================================================== HOME (role chooser)
function homeView() {
  document.documentElement.lang = 'en';
  const key = (href, deva, en, line) => h('a', { class: 'rolekey', href }, h('span', { class: 'rk-deva', lang: 'hi' }, deva), h('span', { class: 'rk-en' }, en), h('span', { class: 'rk-line' }, line));
  mount(h('div', { class: 'home' },
    h('header', { class: 'home-head' }, brand(), h('p', { class: 'eng' }, 'waiting-room voice intake')),
    h('main', { class: 'home-main' },
      h('h1', { class: 'home-title' }, 'Who are you?'),
      h('nav', { class: 'rolekeys', 'aria-label': 'Choose your role' },
        key('#patient', 'मरीज़', 'Patient', 'apni takleef bataiye / tell us what\u2019s wrong'),
        key('#doctor:queue', 'डॉक्टर', 'Doctor', 'queue and summaries'),
        key('#staff', 'अस्पताल स्टाफ़', 'Hospital staff', 'nurse alerts')),
      h('a', { class: 'home-demo', href: '#doctor:demo' }, 'play the demo (for judges)'))));
}

// ================================================================== PATIENT VIEW (only this view is reachable from the QR link)
const TEXTBOX_STEPS = ['complaint', 'questions', 'readback', 'pickrow', 'reask', 'submit', 'confirm_delete']; // never on the language/who/age/sex tiles
function patientView() {
  let st = initPatientState({ id: 'P-' + Math.random().toString(36).slice(2, 8) });
  let lastSay = '', lastNote = '', lastKey = '', lastSpoken = '', replaySeq = 0, rbRows = null, rbAsk = '', noVoiceLang = null, status = '', pendingEv = 0, chain = Promise.resolve(), listenSeq = 0, skipSpeech = false, rxShown = false;
  const L = () => st.lang || 'hi';
  const ctx = () => ({ bank: db.bank, phrases: db.phrases, allocToken });
  const el = { live: h('div', { class: 'live' }), status: h('div', { class: 'status' }), pulse: pulseLine() };
  const syncPulse = () => el.pulse.classList.toggle('on', st.phase === 'listening');
  const phase = type => { st = patientReduce(st, { type }, ctx()).state; }; // speaking / listening / idle, for the UI only
  liveSink = t => { el.live.textContent = t; };
  noVoiceSink = l => { if (l !== noVoiceLang) { noVoiceLang = l; render(); } };
  const curQuestion = () => st.step === 'questions' ? st.plan[st.idx]
    : st.step === 'reask' && st.reaskKey !== 'complaint' ? (st.plan.find(p => p.id === st.reaskKey) || db.bank.find(q => q.id === st.reaskKey)) : null;

  function render() {
    const T = STR[L()], step = st.step, typing = sttEngine() === 'typing', y = YNK[L()], lang = L();
    const screen = [], keys = []; // screen: inside the readout window (everything Nabz says or hears). keys: the tray below it.
    document.documentElement.lang = langCode(lang);
    if (step === 'language') keys.push(h('div', { class: 'tiles' }, LANGS.map(l => h('button', { class: 'tile key', lang: l.speech, onclick: () => { push({ type: 'LANG_CHOSEN', lang: l.code }); } }, h('span', { class: 'nat' }, l.native), l.code === 'en' ? null : h('span', { class: 'eng' }, l.name)))));
    if (step === 'who') keys.push(h('div', { class: 'choices two' }, h('button', { class: 'big key', onclick: () => push({ type: 'WHO_CHOSEN', who: 'self' }) }, bi(T.whoSelf, lang)), h('button', { class: 'big key', onclick: () => push({ type: 'WHO_CHOSEN', who: 'family' }) }, bi(T.whoFamily, lang))));
    if (step === 'age') keys.push(h('div', { class: 'age-step age-band' }, h('div', { class: 'choices' }, AGE_BANDS.map(b => h('button', { class: 'big key', 'data-band': b.id, onclick: () => push({ type: 'AGE_CHOSEN', band: b.id }) }, h('span', { class: 'tx num' }, b.label)))),
      h('button', { class: 'skip key', onclick: () => push({ type: 'AGE_CHOSEN', band: null }) }, bi(T.skip, lang))));
    if (step === 'sex') keys.push(h('div', { class: 'age-step sex' }, h('div', { class: 'choices' }, SEX_OPTIONS.map(o => h('button', { class: 'big key', 'data-sex': o.id, onclick: () => push({ type: 'SEX_CHOSEN', sex: o.id }) }, bi(o.label[lang] || o.label.en, lang)))),
      h('button', { class: 'skip key', onclick: () => push({ type: 'SEX_CHOSEN', sex: null }) }, bi(T.skip, lang))));
    let progress = null;
    if (step === 'questions' && st.plan.length) {
      const pr = progressOf(st);
      progress = h('div', { class: 'progress', role: 'img', 'aria-label': pr.current + ' / ' + pr.total },
        h('span', { class: 'leds' }, st.plan.map((_, i) => h('span', { class: 'dot' + (i < pr.current - 1 ? ' done' : i === pr.current - 1 ? ' now' : ''), 'aria-hidden': 'true' }))),
        h('span', { class: 'progress-text eng' }, ui('question', lang) + ' ', h('span', { class: 'num' }, pr.current), ' / ' + pr.total));
    }
    if (step === 'readback' && rbRows) screen.push(h('div', { class: 'readback', lang: langCode(lang) }, h('dl', {}, rbRows.map(r => h('div', { class: 'rb-row' + (r.skipped ? ' skipped' : '') }, h('dt', {}, r.label), h('dd', {}, r.skipped ? '—' : r.line)))), h('p', { class: 'rb-ask' }, bi(rbAsk, lang))));
    if (step === 'pickrow' && rbRows) {
      screen.push(h('p', { class: 'pick-hint' + (lastSay === T.pickRow ? ' dup' : ''), lang: langCode(lang) }, bi(T.pickRow, lang))); // dup: the readout already shows it
      keys.push(h('div', { class: 'readback pickrow', lang: langCode(lang) },
        h('ul', { class: 'rb-pick-list' }, rbRows.map(r => h('li', {}, h('button', { class: 'rb-row pickable key' + (r.skipped ? ' skipped' : ''), 'data-key': r.key, onclick: () => push({ type: 'ROW_PICKED', key: r.key }) },
          h('span', { class: 'rb-label' }, r.label), h('span', { class: 'rb-line' }, r.skipped ? '—' : r.line)))))));
    }
    const q = curQuestion();
    let trayLabel = null;
    if (q) { const opts = answerOptions(q, lang); if (opts.length) { trayLabel = ui('answer', lang); keys.push(h('div', { class: 'row answers kind-' + (q.kind || 'yesno') + (opts.length > 3 ? ' many' : '') }, opts.map(o => h('button', { class: 'big answer key', 'data-answer': o.id, onclick: () => push({ type: 'TEXT_ENTERED', text: o.text }) }, glyph(o.id), bi(o.label, lang))))); } }
    if (step === 'readback' || step === 'pickrow') keys.push(h('div', { class: 'row rb-actions' },
      h('button', { class: 'big primary key', onclick: () => push({ type: 'READBACK_CONFIRM' }) }, bi(readbackOptions(lang)[0].label, lang)),
      step === 'readback' ? h('button', { class: 'big key', onclick: () => push({ type: 'READBACK_CHANGE' }) }, bi(readbackOptions(lang)[1].label, lang)) : null));
    if (step === 'submit') keys.push(h('div', { class: 'choices two' }, h('button', { class: 'big primary key', onclick: () => push({ type: 'SUBMIT' }) }, bi(T.submit, lang)), h('button', { class: 'big key', onclick: () => push({ type: 'DISCARD' }) }, bi(T.dontSubmit, lang))));
    if (step === 'confirm_delete') keys.push(h('div', { class: 'confirm-delete', role: 'alertdialog', 'aria-label': T.eraseConfirm }, h('p', { class: 'confirm-q' }, T.eraseConfirm),
      h('div', { class: 'choices two' }, h('button', { class: 'big key', onclick: () => push({ type: 'ERASE_CONFIRMED' }) }, glyph('yes'), bi(y[0], lang)), h('button', { class: 'big key', onclick: () => push({ type: 'ERASE_CANCELLED' }) }, glyph('no'), bi(y[1], lang)))));
    if (step === 'discarded') keys.push(h('div', { class: 'restart' }, h('button', { class: 'big primary key', onclick: () => push({ type: 'RESTART' }) }, bi(T.restart, lang))));
    if (TEXTBOX_STEPS.indexOf(step) >= 0 && (st.textbox || typing)) {
      const inp = h('input', { placeholder: T.typeHere, class: 'typebox', 'aria-label': T.typeHere });
      const go = () => { const v = inp.value.trim(); if (v) { inp.value = ''; push({ type: 'TEXT_ENTERED', text: v }); } };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      keys.push(h('div', { class: 'row typerow' }, inp, h('button', { class: 'primary key', onclick: go }, T.send)));
    }
    if (stepListens(st) && !typing) keys.push(h('button', { class: 'big primary speak-btn key' + (st.phase === 'speaking' ? ' pulse' : ''), onclick: () => { skipSpeech = true; stopSpeech(); push({ type: 'BARGE_IN' }); } },
      micIcon(), speakLabel(T.speak, lang, st.phase === 'speaking')));
    const done = step === 'done', rx = done ? releasedPrescription(db.rx, st.token) : null, post = rx ? postVisit(rx) : null;
    rxShown = !!rx;
    const tokenBoard = done && st.token ? h('div', { class: 'token-board' }, led(st.token, 'xl')) : null;
    const phaseText = st.phase === 'speaking' ? T.nabzSpeaking : st.phase === 'listening' ? T.nowSpeak : '';
    if (post) keys.push(post.keys);
    const readout = h('div', { class: 'lcd readout', lang: langCode(lang), 'aria-live': 'polite' },
      h('div', { class: 'nabz-say' }, bi(lastSay || '...', lang)),
      lastNote ? h('p', { class: 'readout-note', lang: langCode(lang), 'data-kind': 'note' }, bi(lastNote, lang)) : null, // retry / no-answer / mismatch: under the question, never instead of it
      ...screen,
      done ? h('p', { class: 'done-note', lang: langCode(lang) }, bi(T.doneNote, lang)) : null,
      tokenBoard, post ? post.out : null,
      noVoiceLang ? h('div', { class: 'novoice' }, STR.en.noVoice, noVoiceLang === 'en' ? null : [h('br'), h('span', { lang: langCode(lang) }, T.noVoice)]) : null,
      el.status, h('div', { class: 'heard', 'aria-live': 'off' }, h('span', { class: 'lbl' }, ui('heard', lang)), el.live),
      h('div', { class: 'listen-state', 'data-phase': st.phase }, phaseText ? [st.phase === 'listening' ? micIcon() : speakerIcon(), bi(phaseText, lang), st.phase === 'listening' ? h('span', { class: 'lvl', 'aria-hidden': 'true' }, [8, 17, 24, 12, 20, 6].map(n => h('i', { style: '--h:' + n + 'px' }))) : null] : null));
    mount(h('div', { class: 'patient step-' + step, 'data-phase': st.phase },
      h('header', { class: 'phead' }, h('div', { class: 'ph-id' }, brand(), h('span', { class: 'grill', 'aria-hidden': 'true' }, Array.from({ length: 14 }, () => h('i')))), st.token && !done ? led(st.token, 'md') : null,
        lastSpoken ? h('div', { class: 'replay' }, h('button', { class: 'rkey key', 'aria-label': ui('replay', lang), onclick: replay }, replayIcon()), h('span', { class: 'eng', 'aria-hidden': 'true' }, ui('replay', lang))) : null),
      h('main', { class: 'pbody' }, progress, h('div', { class: 'bezel' }, readout),
        keys.length ? h('div', { class: 'tray' + (trayLabel ? ' labelled' : '') }, trayLabel ? h('span', { class: 'eng tray-label' }, trayLabel) : null, ...keys) : null)));
    el.status.textContent = status; syncPulse();
  }
  // A note (retry, no-answer, language mismatch, deflect) is a secondary line: the current question stays the main text.
  function showSay(f) {
    if (f.note) { lastNote = f.text; return; }
    const key = f.kind + ':' + (f.qid || '');
    if (key !== lastKey) lastNote = ''; // a new question clears the old note; asking the same one again keeps it
    lastKey = key; lastSay = f.kind === 'readback' ? f.header : f.text; lastSpoken = f.text;
  }
  function setStatus(s) { status = s; el.status.textContent = s; syncPulse(); }
  // B8: re-speak the current line. Stops listening first; listening resumes afterwards exactly as after any spoken line.
  async function replay() {
    if (!lastSpoken || pendingEv) return;
    listenSeq++; stopListening();
    const my = ++replaySeq; phase('SPEECH_STARTED'); render();
    await speak(lastSpoken, L());
    if (my !== replaySeq) return;
    phase('SPEECH_ENDED'); render();
    if (!pendingEv) autoListen();
  }

  // Suniye / Poochiye exist only once the doctor has released a prescription for THIS patient's own token.
  function postVisit(rec) {
    const T = STR[L()], out = h('div', { class: 'nabz-say small' }), box = h('div', { class: 'ask-box' });
    return { out, keys: h('div', { class: 'card postvisit' }, h('div', { class: 'row yn' },
      h('button', { class: 'big primary key', onclick: () => suniye(rec, out) }, speakerIcon(), bi(T.listen, L())),
      h('button', { class: 'big key', onclick: () => poochiye(rec, out, box) }, micIcon(), bi(T.ask, L()))), box) };
  }
  async function suniye(r, out) {
    let spokenText = r.text, code = 'en-IN', note = '';
    try {
      const tl = await callLlm('Translate the prescription into ' + LANGS.find(l => l.code === L()).name + '. Keep every medicine name and every number exactly as written (digits stay digits). Do not add or remove anything. Reply with the translation only.', r.text);
      const c = chooseSpokenPrescription(r.text, tl); spokenText = c.text; if (!c.usedOriginal) code = langCode(L()); else note = ' (original)';
    } catch (e) { /* no LLM: read the original */ }
    out.textContent = spokenText + note; await speak(spokenText, L(), { code });
  }
  async function answerMedQ(r, out, q) {
    if (detectRedFlags(q, db.phrases).flagged) { const p = db.patients.find(x => String(x.token) === String(st.token)); if (p) { p.flags = (p.flags || []).concat([{ phraseId: 'late', label: 'Red flag (post-visit)', quote: q }]); touchStamp(p); saveDb(); } }
    const a = answerMedicineQuestion(q, r, L());
    if (a.saveForDoctor.length) { const cur = db.rx[String(st.token)]; if (cur) { cur.patientQuestions = (cur.patientQuestions || []).concat(a.saveForDoctor); touchStamp(cur); } saveDb(); }
    out.textContent = a.text; await speak(a.text, L());
  }
  async function poochiye(r, out, box) {
    const T = STR[L()];
    await speak(T.askMedQ, L());
    let q = '';
    if (sttEngine() !== 'typing') { const res = await listen(L()); q = (res.text || '').trim(); }
    if (q) return answerMedQ(r, out, q);
    // no voice result: an on-page text box (replaces the old prompt() dialog)
    const inp = h('input', { class: 'typebox', placeholder: T.typeHere, 'aria-label': T.askMedQ });
    const go = () => { const v = inp.value.trim(); if (!v) return; box.replaceChildren(); answerMedQ(r, out, v); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    box.replaceChildren(h('p', { class: 'ask-prompt' }, T.askMedQ), h('div', { class: 'row typerow' }, inp, h('button', { class: 'primary', onclick: go }, T.send)));
    inp.focus();
  }
  // The doctor releases a prescription in another tab: check storage while this screen is on the token view.
  clearInterval(window.__nabzPoll);
  window.__nabzPoll = setInterval(() => {
    if (st.step !== 'done') return;
    db = loadDb();
    if (!!releasedPrescription(db.rx, st.token) !== rxShown) render();
  }, 2000);

  function push(ev) { replaySeq++; stopListening(); listenSeq++; pendingEv++; chain = chain.then(() => handle(ev)).catch(console.error).then(() => { pendingEv--; if (!pendingEv) autoListen(); }); }
  async function handle(ev) {
    let r; const snap = syncOn() ? clone(st) : null;
    try { r = patientReduce(st, ev, ctx()); }
    catch (e) {
      if (e !== NEED_TOKEN) throw e;
      serverToken = await fetchToken(); serverTokenTried = true;
      try { r = patientReduce(snap, ev, ctx()); } finally { serverTokenTried = false; serverToken = null; }
    }
    st = r.state;
    if (ev.type === 'LANG_CHOSEN') noVoiceLang = null;
    if (ev.type === 'UTTERANCE' || ev.type === 'TEXT_ENTERED') { el.live.textContent = ev.text || ''; }
    for (const f of r.effects) {
      if (f.type === 'speak') {
        if (f.kind === 'readback' || f.kind === 'pickrow') { if (f.rows) rbRows = f.rows; if (f.kind === 'readback') rbAsk = f.ask; }
        el.live.textContent = ''; // a new prompt: don't show the previous answer under it
        showSay(f); render();
        if (!skipSpeech) { phase('SPEECH_STARTED'); render(); await speak(f.text, L()); phase('SPEECH_ENDED'); render(); }
      }
      else if (f.type === 'stop_speaking') { stopSpeech(); }
      else if (f.type === 'show_textbox') render();
      else if (f.type === 'switch_engine') { if (f.from === 'wispr') stt.wisprFailures = Math.max(stt.wisprFailures, ERROR_POLICY.wisprMaxFailures); }
      else if (f.type === 'llm') {
        setStatus(STR[L()].thinking); render();
        let raw = null;
        try { raw = await callLlm(f.request.system, f.request.user); } catch (e) { raw = null; }
        const r2 = patientReduce(st, raw ? { type: 'LLM_RESULT', raw } : { type: 'LLM_FAILED' }, ctx()); st = r2.state;
        for (const g of r2.effects) if (g.type === 'speak') { showSay(g); render(); phase('SPEECH_STARTED'); render(); await speak(g.text, L()); phase('SPEECH_ENDED'); }
      }
      else if (f.type === 'save') { db.patients = db.patients.filter(p => p.id !== st.id).concat([touchStamp(clone(st))]); saveDb(); }
      else if (f.type === 'delete_all') { if (db.patients.some(p => p.id === st.id)) { db = deletePatient(db, st.id); saveDb(); } } // a discard before submit never stored anything
    }
    skipSpeech = false; setStatus(''); if (st.phase !== 'idle') phase('SPEECH_ENDED'); render();
  }
  async function autoListen() {
    if (st.waitTap && !skipSpeech) return; // age/sex: after one hint, wait for a tap (a key, Skip or the talk key)
    if (!stepListens(st) || (st.textbox && st.step !== 'questions') || skipSpeech) { if (skipSpeech) { skipSpeech = false; } else return; }
    if (!stepListens(st) || sttEngine() === 'typing') { render(); return; }
    const my = ++listenSeq; phase('LISTEN_STARTED'); el.live.textContent = ''; render();
    const r = await listen(L());
    if (my !== listenSeq) return;
    phase('LISTEN_ENDED'); render();
    if (r.cancel) return;
    if (r.typing) { render(); return; }
    if (r.timeout) push({ type: 'TIMEOUT' });
    else if (r.error) { push({ type: 'STT_FAILED', engine: r.engine || sttEngine() }); }
    else push({ type: 'UTTERANCE', text: r.text, confidence: r.confidence, engine: r.engine, detectedLang: r.detectedLang, at: Date.now() });
  }
  render(); push({ type: 'START' });
}

// ================================================================== DOCTOR VIEW
const DOC_TABS = [['queue', 'Queue'], ['bank', 'Questions'], ['flags', 'Red flags']];
function shell(active, ...body) {
  const link = location.origin + location.pathname + '#patient';
  const tab = (k, n, extra) => h('a', { href: '#doctor:' + k, class: 'nav-link' + (k === active ? ' active' : ''), 'aria-current': k === active ? 'page' : false }, n, extra);
  const plink = h('details', { class: 'plink' }, h('summary', {}, 'Patient link'),
    h('div', { class: 'plink-pop' }, h('strong', {}, 'Patient link (QR target): '), h('a', { href: link, target: '_blank' }, link), ' ',
      h('button', { class: 'text-btn', onclick: () => navigator.clipboard && navigator.clipboard.writeText(link) }, 'Copy'),
      h('p', { class: 'muted' }, 'Anyone opening this link sees only the patient screen. Data stays in this browser.')));
  document.documentElement.lang = 'en';
  return h('div', { class: 'app' },
    h('header', { class: 'topbar' }, brand('#doctor:queue'),
      h('nav', { class: 'nav', 'aria-label': 'Main' },
        h('div', { class: 'nav-group', role: 'group', 'aria-label': 'Doctor' }, h('span', { class: 'nav-role', 'aria-hidden': 'true' }, 'Doctor'), DOC_TABS.map(([k, n]) => tab(k, n)))),
      h('div', { class: 'utils', role: 'group', 'aria-label': 'Setup' }, syncIndicator(), tab('demo', 'Demo'), tab('settings', 'Settings'), plink, h('a', { class: 'switch-role', href: '#home' }, 'switch role'))),
    h('main', { class: 'main main-' + active }, active === 'queue' ? body : h('div', { class: 'page' }, body)));
}
let selected = null;
function doctorView(tab) {
  const views = { queue: tabQueue, bank: tabBank, flags: tabFlags, demo: tabDemo, settings: tabSettings };
  const rerender = () => mount(shell(tab, (views[tab] || tabQueue)(rerender)));
  rerender();
  if (tab !== 'demo') liveRefresh(rerender, () => { const a = document.activeElement; return !!document.querySelector('.rx-panel[data-dirty]') || (!!a && !!a.closest && !!a.closest('.rx-panel')); }); // never wipe a prescription being written // `selected` is module state, so the open patient stays open
}
const LANG_NAME = code => (LANGS.find(l => l.code === code) || {}).name || '';
function tabQueue(rerender) {
  const q = buildDoctorQueue(db.patients, Date.now(), db.rx);
  const sel = db.patients.find(p => p.id === selected && p.submitted);
  const rows = q.map(i => {
    const p = db.patients.find(x => x.id === i.id) || {};
    return h('li', { 'data-id': i.id, class: 'tok' + (i.id === selected ? ' sel' : '') + (i.seen ? ' seen' : '') + (i.flagged ? ' flagged' : '') },
      h('button', { class: 'tok-open', 'aria-label': 'Open token ' + i.token + (i.flagged ? ', red flag' : '') + (i.seen ? ', seen' : ''), 'aria-current': i.id === selected ? 'true' : false, onclick: () => { selected = i.id; rerender(); } },
        led(i.token), h('span', { class: 'tok-meta' }, h('span', { class: 'tok-c' }, (p.complaints || []).join('; ')),
          h('span', { class: 'tok-tags' }, i.age ? h('span', { class: 'tok-age' }, i.age) : null, sexChip(i.sex, 'tok-sex'), i.waitingMin != null ? h('span', { class: 'tok-wait' }, 'waiting ' + i.waitingMin + ' min') : null,
            h('span', { class: 'rx-mark', hidden: !i.rxReleased }, '\u211e released'), i.flagged ? h('span', { class: 'badge flag' }, 'Red flag') : null, i.seen ? h('span', { class: 'stamp' }, 'seen') : null))),
      h('button', { class: 'text-btn tok-seen', onclick: () => { const x = db.patients.find(y => y.id === i.id); x.seen = !x.seen; touchStamp(x); saveDb(); rerender(); } }, 'Mark seen'));
  });
  const board = h('aside', { class: 'board', 'aria-label': 'Queue (token order)' },
    h('h2', { class: 'board-title' }, 'Queue (token order)'),
    q.length ? h('ol', { class: 'tokens' }, rows) : h('p', { class: 'board-empty' }, 'No submitted patients yet.'));
  return h('div', { class: 'desk' }, board, h('section', { class: 'sheetcol', 'aria-live': 'polite' }, sel ? summaryCard(sel, rerender)
    : h('div', { class: 'parcha empty' }, h('p', {}, q.length ? 'Select a token on the board to open its summary.' : 'No submitted patients yet.'))));
}
// Sex as a short word (M / F / Other) wherever it is known, even when the age was skipped.
const sexChip = (sex, cls) => sex ? h('span', { class: cls, title: 'Sex' }, h('span', { class: 'sx-lbl', 'aria-hidden': 'true' }, 'sex '), sex) : null;
function summaryCard(p, rerender) {
  const s = buildSummary(p, db.bank), flagged = !!(p.flags && p.flags.length), g = s.gaps;
  const art = h('article', { class: 'parcha' }), rx = rxPanel(p);
  const goto = k => { const r = art.querySelector('[data-row="' + k + '"]'); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('hl'); setTimeout(() => r.classList.remove('hl'), 1500); } };
  const gap = (keys, n, cls) => keys.length ? h('span', { class: 'gap ' + cls }, h('button', { class: 'gap-link', 'aria-label': keys.length + ' ' + n, onclick: () => goto(keys[0]) }, h('span', { class: 'win num', 'aria-hidden': 'true' }, keys.length), h('span', { class: 'gap-n', 'aria-hidden': 'true' }, n))) : null;
  const gapParts = [gap(g.notAsked, 'not asked', 'not-asked'), gap(g.dontKnow, "don't know", 'dont-know'), gap(g.needsCheck, 'needs check', 'needs-check')].filter(Boolean);
  art.append(...[
    h('header', { class: 'sheet-head' }, led(s.token, 'lg'),
      h('div', { class: 'sheet-id' }, h('h2', { class: 'sheet-title' }, 'Token ' + s.token + ' summary'),
        h('p', { class: 'sheet-meta' }, s.age ? h('span', { class: 'sheet-agesex' }, s.age) : null, sexChip(s.sex, 'sheet-sex'), h('span', {}, LANG_NAME(p.lang)), h('span', {}, p.who === 'family' ? 'Told by a family member' : 'Told by the patient'), flagged ? h('span', { class: 'badge flag' }, 'Red flag') : null)),
      h('button', { class: 'key rx-jump', onclick: rx.open }, '\u211e Write prescription')),
    s.asked.length ? h('section', { class: 'asked' }, h('h3', {}, 'Patient asked the doctor'), h('ul', {}, s.asked.map(a => h('li', { class: quoteCls(a) }, '\u201c' + a + '\u201d')))) : null,
    gapParts.length ? h('div', { class: 'gaps', role: 'group', 'aria-label': 'Gaps' }, gapParts) : null,
    s.complaints.length ? h('section', { class: 'complaint' }, h('h3', {}, 'Complaints'), h('p', { class: 'complaint-text' }, s.complaints.join('; '))) : null,
    h('div', { class: 'lines-head', 'aria-hidden': 'true' }, h('span', {}), h('span', {}, 'your question'), h('span', {}, 'answer'), h('span', {}, 'exact words'), h('span', {}, 'status'), h('span', {})),
    h('ol', { class: 'lines' }, s.lines.map(l => h('li', { class: 'line ' + l.status + (l.badge ? ' needs' : '') + (l.incorrect ? ' incorrect' : '') + (l.aiTag ? ' ai-row' : ''), 'data-row': l.key },
      h('div', { class: 'l-q' }, h('span', { class: 'qq' }, l.question), l.aiTag ? h('span', { class: 'badge ai' }, h('strong', {}, 'AI-suggested, '), l.aiTag) : null),
      l.chip ? h('div', { class: 'st ' + l.status }, l.chip) : null,
      h('div', { class: 'l-a' }, l.cleaned ? h('p', { class: 'cleaned' }, l.cleaned) : null,
        l.quote ? h('p', { class: 'quote' }, h('span', { class: 'quote-by' }, 'Patient said: '), h('span', { class: quoteCls(l.quote) }, '\u201c' + l.quote + '\u201d')) : null,
        l.badge || l.incorrect ? h('p', { class: 'l-flags' }, l.badge ? h('span', { class: 'badge check' }, l.badge) : null, l.incorrect ? h('span', { class: 'inc-note' }, '(marked incorrect)') : null) : null),
      h('button', { class: 'text-btn l-act', 'aria-label': (l.incorrect ? 'Undo incorrect: ' : 'Mark incorrect: ') + l.question, onclick: () => { const i = db.patients.findIndex(x => x.id === p.id); db.patients[i] = touchStamp(markLineIncorrect(db.patients[i], l.key)); saveDb(); rerender(); } }, l.incorrect ? 'Undo' : 'Incorrect')))), rx.el].filter(Boolean));
  return art;
}
function tabBank(rerender) {
  const list = h('ol', { class: 'sheet list' }), out = [h('h1', { class: 'page-title' }, 'Question bank (your order)'), list];
  const status = { approved: '', proposed: 'Proposed', pending: 'Confirm' };
  const push = el => list.append(el);
  let prevTopic = null;
  db.bank.forEach(q => { const first = q.topic !== prevTopic; prevTopic = q.topic; push(h('li', { class: 'q' + (q.status !== 'approved' ? ' ' + q.status : '') + (first ? ' topic-start' : '') }, h('span', { class: 'q-text' }, h('strong', { class: 'q-topic' + (first ? '' : ' repeat') }, q.topic + ': '), questionText(q, 'en', 'self'), ' ', q.status !== 'approved' ? h('span', { class: 'badge prop' }, status[q.status]) : null),
    q.status === 'proposed' ? h('span', { class: 'row' }, h('button', { class: 'small primary', onclick: () => { db.bank = approveProposed(db.bank, q.id); saveBank(); rerender(); } }, 'Approve'), h('button', { class: 'small', onclick: () => { db.bank = rejectProposed(db.bank, q.id); saveBank(); rerender(); } }, 'Reject'))
      : q.status === 'pending' ? h('span', { class: 'row' }, h('button', { class: 'small primary', onclick: () => { db.bank = confirmQuestion(db.bank, q.id); saveBank(); rerender(); } }, 'Confirm'), h('button', { class: 'small', onclick: () => { db.bank = rejectProposed(db.bank, q.id); saveBank(); rerender(); } }, 'Discard')) : null)); });
  const inp = h('input', { placeholder: 'Say or type: "Fever mein travel bhi poochho."', 'aria-label': 'Add a question' }), msg = h('p', { class: 'muted' });
  const add = text => { const p = parseDoctorQuestion(text); if (!p) { msg.textContent = 'Could not understand. Try: "Fever mein travel bhi poochho."'; return; } db.bank = addQuestionToBank(db.bank, p); saveBank(); rerender(); };
  const mic = h('button', { onclick: async () => { if (!SR) { msg.textContent = 'Voice not supported here; type instead.'; return; } const r = new SR(); r.lang = 'hi-IN'; r.onresult = e => { inp.value = e.results[0][0].transcript; add(inp.value); }; r.onerror = () => { msg.textContent = 'Mic failed; type instead.'; }; r.start(); } }, 'Speak');
  out.push(h('div', { class: 'card' }, h('h2', {}, 'Add a question'), h('div', { class: 'row addrow' }, inp, h('button', { class: 'primary', onclick: () => add(inp.value) }, 'Add'), mic), msg,
    h('p', { class: 'muted' }, 'It appears at the end of its topic with "Confirm"; it is only asked after you confirm.')));
  return out;
}
// The prescription panel at the bottom of the selected patient's sheet. Same rx logic and storage as before: db.rx[token].
function rxPanel(p) {
  const key = String(p.token), saved = () => db.rx[key] || { text: '', explanation: '', doctorConsent: false, patientConsent: false }, r0 = saved();
  const text = h('textarea', { id: 'rx-text', placeholder: 'Tab Paracetamol 500 mg 1-0-1 for 3 days' }), expl = h('textarea', { id: 'rx-expl', placeholder: 'Yeh bukhar ke liye hai.' });
  text.value = r0.text || ''; expl.value = r0.explanation || '';
  const dc = h('input', { type: 'checkbox', id: 'rx-dc' }), pc = h('input', { type: 'checkbox', id: 'rx-pc' }), warn = h('p', { class: 'badge check' }), status = h('p', { class: 'rx-status', role: 'status' });
  dc.checked = !!r0.doctorConsent; pc.checked = !!r0.patientConsent;
  const check = () => { const n = medicineNeedsCheck(text.value); warn.textContent = n.length ? 'Needs check: ' + n.join(', ') : ''; warn.style.display = n.length ? '' : 'none'; };
  text.addEventListener('input', check); check();
  [text, expl, dc, pc].forEach(x => x.addEventListener('input', () => { el.dataset.dirty = '1'; })); // unsaved edits: a live refresh must not wipe them
  const rec = h('button', { class: 'key', onclick: () => { if (!SR) { alert('Voice not supported; type the explanation.'); return; } const r = new SR(); r.lang = 'hi-IN'; r.onresult = e => { expl.value = e.results[0][0].transcript; }; r.start(); } }, 'Record explanation');
  // Saved Poochiye questions: what the patient saved for the doctor, and medicine questions asked after release.
  const asked = (p.savedForDoctor || []).concat((db.rx[key] || {}).patientQuestions || []);
  const save = () => {
    delete el.dataset.dirty; const old = db.rx[key] || {}; db.rx[key] = { ...old, text: text.value, explanation: expl.value, doctorConsent: dc.checked, patientConsent: pc.checked, updatedAt: now() }; saveDb();
    const c = canReleasePrescription(db.rx[key]); status.textContent = c.ok ? 'Saved and released. The patient can use Suniye / Poochiye.' : 'Saved, but not released. Missing: ' + c.missing.join(', ');
    const mark = document.querySelector('.tok[data-id="' + p.id + '"] .rx-mark'); if (mark) mark.hidden = !c.ok; // the queue row shows it at once, no re-render
  };
  const fld = (id, lab, el) => h('div', { class: 'field' }, h('label', { for: id }, lab), el);
  const el = h('section', { class: 'rx-panel', id: 'rx-panel', 'aria-label': 'Prescription for token ' + p.token },
    h('h3', { class: 'rx-title' }, '℞ Prescription · token ' + p.token),
    fld('rx-text', 'Prescription', text), warn,
    fld('rx-expl', 'Explanation (patient hears this when asking why)', expl), h('div', { class: 'row' }, rec),
    asked.length ? h('div', { class: 'rx-asked' }, h('h4', {}, 'Saved Poochiye questions'), h('ul', {}, asked.map(a => h('li', { class: quoteCls(a) }, '“' + a + '”')))) : null,
    h('div', { class: 'consents' }, h('label', { class: 'check' }, dc, ' Doctor consent to release'), h('label', { class: 'check' }, pc, ' Patient consent')),
    h('div', { class: 'row savebar' }, h('button', { class: 'primary', onclick: save }, 'Release / save'), status));
  return { el, open: () => { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); text.focus({ preventScroll: true }); } };
}
function tabFlags(rerender) {
  const plist = h('ul', { class: 'sheet list phrases' }), out = [h('h1', { class: 'page-title' }, 'Red-flag phrases (editable)'), plist];
  db.phrases.forEach(p => plist.append(h('li', { class: 'phrase' }, h('strong', {}, p.label), h('ul', { class: 'terms' }, p.terms.map(t => h('li', {}, t))))));
  const lab = h('input', { placeholder: 'Label', 'aria-label': 'Label' }), terms = h('input', { placeholder: 'Phrase(s), separated by |', 'aria-label': 'Phrase(s), separated by |' });
  out.push(h('div', { class: 'card' }, h('h2', {}, 'Add phrase'), h('div', { class: 'stack' }, lab, terms), h('button', { class: 'primary', onclick: () => { if (!lab.value || !terms.value) return; db.phrases = addRedFlagPhrase(db.phrases, { label: lab.value, terms: terms.value.split('|').map(s => s.trim()).filter(Boolean) }); savePhrases(); rerender(); } }, 'Add')));
  out.push(h('h2', {}, 'Proposed by nurse'));
  const prl = h('ul', { class: 'sheet list' }); if (db.proposals.length) out.push(prl);
  db.proposals.forEach((pr, i) => prl.append(h('li', { class: 'q' }, h('span', {}, '"' + pr.terms[0] + '"'), h('span', { class: 'row' },
    h('button', { class: 'small primary', onclick: () => { db.phrases = approveRedFlagProposal(db.phrases, pr); db.proposals.splice(i, 1); savePhrases(); rerender(); } }, 'Approve'),
    h('button', { class: 'small', onclick: () => { db.proposals.splice(i, 1); savePhrases(); rerender(); } }, 'Reject')))));
  if (!db.proposals.length) out.push(h('p', { class: 'muted' }, 'None.'));
  return out;
}
function tabSettings(rerender) {
  const s = getSettings(), f = {}, msg = h('p', {});
  const field = (k, label, ph, type) => h('div', { class: 'field' }, h('label', { for: 'set-' + k }, label), (f[k] = h('input', { id: 'set-' + k, value: s[k] || '', placeholder: ph || '', type: type || 'text', autocomplete: 'off' })));
  const stat = (on, offText, onText) => h('p', { class: on ? 'badge ok' : 'badge check' }, on ? onText : offText);
  return [h('h1', { class: 'page-title' }, 'Settings'), h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Keys are stored only in this browser (localStorage) and are sent only with the request that needs them. Nabz works fully without any key.'),
    h('h3', {}, 'Wispr Flow speech-to-text'), stat(!!s.wisprKey, 'Wispr key not set: using browser speech', 'Wispr key set'), field('wisprKey', 'Wispr API key', '', 'password'),
    h('h3', {}, 'Live voice (ElevenLabs)'), stat(!!s.elevenKey, 'ElevenLabs key not set: read-back uses the device voice', 'ElevenLabs key set: read-back uses the Nabz voice'), field('elevenKey', 'ElevenLabs API key (Text to Speech access)', '', 'password'),
    h('h3', {}, 'AI model (Claude)'), stat(!!s.llmKey, 'AI key not set: using keyword matching', 'AI key set'), field('llmKey', 'AI API key', '', 'password'), field('llmModel', 'Model', 'claude-haiku-4-5'),
    h('button', { class: 'primary', onclick: () => { const o = {}; Object.keys(f).forEach(k => { o[k] = f[k].value.trim(); }); setSettings(o); stt.wisprFailures = 0; stt.webSpeechFailures = 0; rerender(); } }, 'Save'), msg),
  voicesCard(),
  h('div', { class: 'card' }, h('h3', {}, 'Data'), h('button', { class: 'danger', onclick: () => { if (confirm('Delete all Nabz data in this browser?')) { const keep = db.tokenCounter || 0; localStorage.removeItem(DBK); db = resetDb(loadDb()); db.tokenCounter = keep; saveDb(); start(); } } }, 'Delete all data'))];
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
function staffView() {
  document.documentElement.lang = 'en';
  const re = () => {
    const open = buildNurseAlerts(db.patients, db.nurseLog).length;
    mount(h('div', { class: 'app' },
      h('header', { class: 'topbar' }, brand('#staff'), h('span', { class: 'role-tag' }, 'hospital staff'),
        h('div', { class: 'utils' }, syncIndicator(), h('span', { class: 'count' + (open ? '' : ' zero'), role: 'status', 'aria-label': open + ' open alerts' }, open), h('a', { class: 'switch-role', href: '#home' }, 'switch role'))),
      h('main', { class: 'main' }, h('div', { class: 'page' }, nurseBody(re)))));
  };
  re();
  // live refresh: another tab (patient submits, doctor changes) writes storage; re-render unless the nurse is typing
  liveRefresh(re);
}
// Live refresh for the staff and doctor views: another tab (storage event) or the clinic sync (nabz:db) changed the data.
// Skipped while someone is typing, so a half-written entry is never wiped.
function liveRefresh(re, busy) {
  window.__nabzStorage = () => {
    const a = document.activeElement;
    if (a && a.type !== 'checkbox' && ((a.tagName === 'INPUT' && a.value) || (a.tagName === 'TEXTAREA' && a.value))) return;
    if (busy && busy()) return;
    db = loadDb(); re();
  };
  window.addEventListener('storage', window.__nabzStorage);
  window.addEventListener('nabz:db', window.__nabzStorage);
}
function syncIndicator() {
  const on = syncOn();
  return h('span', { class: 'sync-ind', 'data-on': on ? 'true' : 'false', role: 'status' }, h('span', { class: 'sync-dot', 'aria-hidden': 'true' }), h('span', { class: 'sync-txt' }, on ? 'clinic sync: on' : 'this device only'));
}
window.addEventListener('nabz:sync', () => document.querySelectorAll('.sync-ind').forEach(el => {
  const on = syncOn(); el.dataset.on = on ? 'true' : 'false'; el.querySelector('.sync-txt').textContent = on ? 'clinic sync: on' : 'this device only';
}));
function nurseBody(rerender) {
  const alerts = buildNurseAlerts(db.patients, db.nurseLog, Date.now()), labels = Object.fromEntries(Object.keys(NURSE_ACTION_INFO).map(k => [k, NURSE_ACTION_INFO[k].label]));
  const main = [h('h1', { class: 'page-title' }, 'Nurse alerts')];
  if (!alerts.length) main.push(h('p', { class: 'muted empty-note' }, 'No open alerts.'));
  alerts.forEach(a => main.push(h('article', { class: 'alert' + (a.unsure ? ' unsure' : '') }, h('header', { class: 'alert-head' }, led(a.token, 'md'), h('h2', {}, 'Token ' + a.token), h('span', { class: 'badge flag' }, 'Red flag'),
      a.unsure ? h('span', { class: 'badge unsure' }, 'Unsure') : null, a.age ? h('span', { class: 'alert-agesex' }, a.age) : null, sexChip(a.sex, 'alert-sex'), a.waitingMin != null ? h('span', { class: 'alert-wait' }, 'waiting ' + a.waitingMin + ' min') : null),
    h('p', { class: 'alert-matched' }, a.matchedText),
    h('p', { class: 'alert-quote' }, h('span', { class: 'quote-by' }, 'Patient said: '), h('span', { class: quoteCls(a.quote) }, '\u201c' + a.quote + '\u201d')), h('p', { class: 'muted' }, a.consistencyNote),
    h('div', { class: 'row actions' }, a.actionInfo.map(ac => h('div', { class: 'action' }, h('button', { class: ac.id === 'send_to_emergency' ? 'danger' : '', onclick: () => { db.nurseLog = recordNurseAction(db.nurseLog, { patientId: a.patientId, token: a.token, action: ac.id, at: Date.now() }); saveDb(); rerender(); } }, ac.label),
      h('span', { class: 'action-hint' }, ac.hint)))))));
  const words = h('input', { placeholder: 'Words the patient said that should have been flagged', 'aria-label': 'Words the patient said that should have been flagged' });
  const side = [h('div', { class: 'card' }, h('h2', {}, 'Missed red flag'), words, h('button', { onclick: () => { if (!words.value.trim()) return; db.proposals.push(proposeMissedRedFlag(words.value)); savePhrases(); words.value = ''; alert('Sent to the doctor for approval.'); } }, 'Propose phrase'))];
  const log = h('ol', { class: 'log' }); side.push(h('div', { class: 'card' }, h('h2', {}, 'Log'), log));
  db.nurseLog.slice().reverse().forEach(l => log.append(h('li', { class: 'q' }, h('span', {}, 'Token ' + l.token + ': ' + labels[l.action]), h('span', { class: 'muted' }, new Date(l.at).toLocaleTimeString()))));
  return h('div', { class: 'nurse' }, h('div', { class: 'nurse-main' }, main), h('aside', { class: 'nurse-side' }, side));
}

// ================================================================== DEMO (three patients played aloud as backup)
function tabDemo(rerender) {
  const log = h('div', { class: 'card demo-log' }), btn = h('button', { class: 'primary' }, 'Play demo (3 patients, aloud)');
  btn.onclick = async () => {
    btn.disabled = true; log.replaceChildren();
    const ctx0 = () => ({ bank: db.bank, phrases: db.phrases, allocToken: nextToken });
    for (const sc of DEMO_SCRIPTS) {
      let st = initPatientState({ id: 'D-' + Math.random().toString(36).slice(2, 6) }); st.demo = true;
      log.append(h('h3', {}, sc.title));
      const line = (who, t) => log.append(h('div', { class: 'demo-line ' + who }, (who === 'pt' ? 'Patient: ' : 'Nabz: ') + t));
      const run = async ev => {
        if (ev.type === 'SUBMIT') serverToken = await fetchToken();
        const r = patientReduce(st, ev, ctx0()); st = r.state;
        for (const f of r.effects) {
          if (f.type === 'speak') { if (f.kind === 'readback') { line('nb', f.header); f.rows.forEach(r => line('nb', '   ' + r.label + ' \u2192 ' + (r.skipped ? '\u2014' : r.line))); line('nb', f.ask); } else line('nb', f.text); await speak(f.text, st.lang || 'hi'); }
          if (f.type === 'save') { db.patients = db.patients.filter(p => p.id !== st.id).concat([touchStamp(clone(st))]); saveDb(); }
          if (f.type === 'llm') { const r2 = patientReduce(st, { type: 'LLM_RESULT', raw: JSON.stringify(sc.llm) }, ctx0()); st = r2.state; for (const g of r2.effects) if (g.type === 'speak') { line('nb', g.text); await speak(g.text, st.lang); } }
        }
      };
      await run({ type: 'START' }); await run({ type: 'LANG_CHOSEN', lang: sc.lang }); await run({ type: 'WHO_CHOSEN', who: sc.who }); await run({ type: 'AGE_CHOSEN', band: sc.age || null }); await run({ type: 'SEX_CHOSEN', sex: sc.sex || null });
      for (const u of sc.utterances) { line('pt', u); await speak(u, sc.lang, { pitch: 1.35 }); await run({ type: 'UTTERANCE', text: u, confidence: 0.9 }); }
      await run({ type: 'SUBMIT' });
    }
    btn.disabled = false; saveDb();
  };
  return [h('h1', { class: 'page-title' }, 'Demo'), h('p', { class: 'muted lede' }, 'Plays the fever patient (age and sex skipped), the stomach-pain patient (41\u201360, M; "Khoon nahi aaya": no flag) and a family member (60+, M) ("seene mein dard, saans phool rahi": flag). Results appear in Queue (and as staff alerts) like real patients.'), h('div', { class: 'row' }, btn,
    h('button', { onclick: () => { db.patients.filter(p => p.demo).forEach(p => { db = deletePatient(db, p.id); }); saveDb(); rerender(); } }, 'Remove demo patients')), log];
}

start();
startSync({ get: () => db, apply: applySynced });
