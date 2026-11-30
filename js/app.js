// Nabz UI: DOM, speech, network, storage. All decisions come from core.js.
import {
  ERROR_POLICY, NURSE_ACTIONS, initPatientState, patientReduce, stepListens, chooseSttEngine, shouldRetry, timeoutFor,
  chooseSpokenPrescription, answerMedicineQuestion, canReleasePrescription, detectRedFlags, medicineNeedsCheck,
  parseDoctorQuestion, addQuestionToBank, confirmQuestion, approveProposed, rejectProposed,
  buildDoctorQueue, buildSummary, markLineIncorrect, buildNurseAlerts, recordNurseAction,
  proposeMissedRedFlag, approveRedFlagProposal, addRedFlagPhrase, questionText, extractMedicines,
} from './core.js';
import { LANGS, STR, RED_FLAG_SEEDS, BANK_SEED, DEMO_SCRIPTS } from './data.js';

// ------------------------------------------------------------------ storage
const DBK = 'nabz.db.v1', SETK = 'nabz.settings.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function loadDb() {
  try { const d = JSON.parse(localStorage.getItem(DBK)); if (d && d.bank) return d; } catch (e) { /* fresh */ }
  return { patients: [], bank: clone(BANK_SEED), phrases: clone(RED_FLAG_SEEDS), nurseLog: [], rx: {}, proposals: [], tokenCounter: 0 };
}
let db = loadDb();
const saveDb = () => localStorage.setItem(DBK, JSON.stringify(db));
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
let speaking = false, interrupted = false, micStream = null, analyser = null, audioCtx = null;
function pickVoice(code) {
  const vs = speechSynthesis.getVoices();
  return vs.find(v => v.lang === code) || vs.find(v => v.lang.replace('_', '-').startsWith(code.slice(0, 2)));
}
function speak(text, lang, o) {
  o = o || {};
  return new Promise(resolve => {
    if (!('speechSynthesis' in window)) { setTimeout(resolve, 600); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const code = o.code || langCode(lang); u.lang = code; const v = pickVoice(code); if (v) u.voice = v;
    u.rate = 0.92; u.pitch = o.pitch || 1;
    speaking = true; interrupted = false;
    let mon = null, loud = 0;
    if (analyser && !o.noBargeIn) { // patient talks over Nabz: stop speaking and listen
      const buf = new Uint8Array(analyser.fftSize);
      mon = setInterval(() => {
        analyser.getByteTimeDomainData(buf);
        let s = 0; for (const x of buf) s += (x - 128) * (x - 128);
        loud = Math.sqrt(s / buf.length) > 22 ? loud + 1 : 0;
        if (loud >= 6) { interrupted = true; speechSynthesis.cancel(); }
      }, 50);
    }
    const done = () => { clearInterval(mon); speaking = false; resolve(); };
    u.onend = done; u.onerror = done;
    speechSynthesis.speak(u);
  });
}
async function ensureMic() {
  if (micStream) return micStream;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(micStream); analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024; src.connect(analyser);
  } catch (e) { micStream = null; }
  return micStream;
}

// ------------------------------------------------------------------ speech input (Wispr Flow -> Web Speech -> typing)
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const stt = { wisprFailures: 0, webSpeechFailures: 0, current: null };
const sttEngine = () => { const s = getSettings(); return chooseSttEngine({ wisprConfigured: !!(s.wisprEndpoint && s.wisprKey), wisprFailures: stt.wisprFailures, webSpeechAvailable: !!SR, webSpeechFailures: stt.webSpeechFailures }); };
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
async function recordUtterance() { // records until ~1.2s of silence; null on 8s of silence
  const stream = await ensureMic(); if (!stream) throw new Error('no mic');
  const mr = new MediaRecorder(stream), chunks = []; mr.ondataavailable = e => chunks.push(e.data);
  const buf = new Uint8Array(analyser.fftSize); let spoke = false, quiet = 0, ms = 0, cancelled = false;
  return new Promise(res => {
    const tick = setInterval(() => {
      ms += 100; analyser.getByteTimeDomainData(buf);
      let s = 0; for (const x of buf) s += (x - 128) * (x - 128);
      const loud = Math.sqrt(s / buf.length) > 8;
      if (loud) { spoke = true; quiet = 0; } else quiet += 100;
      if ((spoke && quiet >= 1200) || (!spoke && ms >= ERROR_POLICY.silenceTimeoutMs) || ms >= ERROR_POLICY.maxRecordMs) { clearInterval(tick); mr.stop(); }
    }, 100);
    mr.onstop = () => res(cancelled ? { cancel: true } : spoke ? { blob: new Blob(chunks, { type: mr.mimeType }) } : { timeout: true });
    stt.current = { cancel: () => { cancelled = true; clearInterval(tick); if (mr.state !== 'inactive') mr.stop(); } };
    mr.start();
  });
}
const b64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
async function fetchTimeout(url, init, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal }); } finally { clearTimeout(t); }
}
async function wisprTranscribe(blob, lang) {
  const s = getSettings(); let tries = 0;
  for (;;) {
    try {
      const r = await fetchTimeout(s.wisprEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.wisprKey },
        body: JSON.stringify({ audio: await b64(blob), mime: blob.type, language: lang }) }, timeoutFor('wispr'));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); const text = j.text || j.transcript || (j.result && j.result.text) || '';
      return { text, confidence: j.confidence, engine: 'wispr' };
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
    liveSink('...'); return await wisprTranscribe(rec.blob, lang);
  } catch (e) { stt.wisprFailures++; return { error: 'wispr', engine: 'wispr' }; }
}
const stopListening = () => { if (stt.current) stt.current.cancel(); };

// ------------------------------------------------------------------ LLM (OpenAI-compatible or Anthropic), key from Settings
async function callLlm(system, user) {
  const s = getSettings(); if (!s.llmKey) throw new Error('LLM not configured');
  let tries = 0;
  for (;;) {
    try {
      let r, text;
      if (s.llmProvider === 'anthropic') {
        r = await fetchTimeout(s.llmEndpoint || 'https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': s.llmKey,
          'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify({ model: s.llmModel || 'claude-haiku-4-5', max_tokens: 1024, system, messages: [{ role: 'user', content: user }] }) }, timeoutFor('llm'));
        if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); text = j.content[0].text;
      } else {
        r = await fetchTimeout(s.llmEndpoint || 'https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.llmKey },
          body: JSON.stringify({ model: s.llmModel || 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) }, timeoutFor('llm'));
        if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); text = j.choices[0].message.content;
      }
      return text;
    } catch (e) { if (!shouldRetry('llm', tries++)) throw e; }
  }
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
const YNK = { hi: ['Haan', 'Nahi', 'Pata nahi'], mr: ['होय', 'नाही', 'माहित नाही'], te: ['అవును', 'లేదు', 'తెలియదు'], bn: ['হ্যাঁ', 'না', 'জানি না'], en: ['Yes', 'No', "Don't know"] };
function patientView() {
  let st = initPatientState({ id: 'P-' + Math.random().toString(36).slice(2, 8) });
  let lastSay = '', status = '', pendingEv = 0, chain = Promise.resolve(), listenSeq = 0, skipSpeech = false;
  const L = () => st.lang || 'hi';
  const ctx = () => ({ bank: db.bank, phrases: db.phrases, nextToken: db.tokenCounter + 1 });
  const el = { live: h('div', { class: 'live' }), status: h('div', { class: 'status' }) };
  liveSink = t => { el.live.textContent = t; };

  function render() {
    const T = STR[L()], step = st.step, body = [];
    if (step === 'language') LANGS.forEach(l => body.push(h('button', { class: 'big', onclick: () => { ensureMic(); push({ type: 'LANG_CHOSEN', lang: l.code, token: db.tokenCounter + 1 }); } }, l.native + (l.code === 'en' ? '' : ' / ' + l.name))));
    if (step === 'who') { body.push(h('button', { class: 'big', onclick: () => push({ type: 'WHO_CHOSEN', who: 'self' }) }, T.whoSelf)); body.push(h('button', { class: 'big', onclick: () => push({ type: 'WHO_CHOSEN', who: 'family' }) }, T.whoFamily)); }
    if (step === 'questions' || step === 'readback') {
      const y = YNK[L()]; body.push(h('div', { class: 'row' }, y.map(t => h('button', { class: 'big', style: 'flex:1;font-size:1.3rem', onclick: () => push({ type: 'TEXT_ENTERED', text: t }) }, t))));
    }
    if (step === 'submit') { body.push(h('button', { class: 'big primary', onclick: () => push({ type: 'SUBMIT' }) }, T.submit)); body.push(h('button', { class: 'big', onclick: () => push({ type: 'DISCARD' }) }, T.dontSubmit)); }
    if (stepListens(st) && (st.textbox || sttEngine() === 'typing')) {
      const inp = h('input', { placeholder: T.typeHere, style: 'font-size:1.3rem' });
      const go = () => { const v = inp.value.trim(); if (v) { inp.value = ''; push({ type: 'TEXT_ENTERED', text: v }); } };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      body.push(h('div', { class: 'row' }, inp, h('button', { class: 'primary', onclick: go }, T.send)));
    }
    if (stepListens(st) && !(st.textbox || sttEngine() === 'typing')) body.push(h('button', { class: 'big', onclick: () => { skipSpeech = true; if ('speechSynthesis' in window) speechSynthesis.cancel(); push({ type: 'BARGE_IN' }); } }, '🎤 ' + T.speak));
    const post = (step === 'done') ? postVisit() : null;
    mount(h('div', { class: 'patient' }, h('div', { class: 'row' }, h('strong', {}, 'Nabz'), st.token ? h('span', { class: 'token' }, '#' + st.token) : null),
      h('div', { class: 'nabz-say', lang: langCode(L()) }, lastSay || '...'), el.status, el.live, ...body, post));
    el.status.textContent = status;
  }
  function setStatus(s) { status = s; el.status.textContent = s; }

  function postVisit() {
    const T = STR[L()], tokInp = h('input', { value: st.token || '', placeholder: T.enterToken, inputmode: 'numeric' }), out = h('div', { class: 'nabz-say', style: 'font-size:1.2rem' });
    const rec = () => db.rx[tokInp.value.trim()];
    const gate = () => { const r = rec(); if (!r) { out.textContent = T.noRx; return null; } if (!canReleasePrescription(r).ok) { out.textContent = T.noRx; return null; } return r; };
    return h('div', { class: 'card' }, tokInp, h('div', { class: 'row' },
      h('button', { class: 'big primary', style: 'flex:1', onclick: () => suniye(gate(), out) }, T.listen),
      h('button', { class: 'big', style: 'flex:1', onclick: () => poochiye(gate(), out, tokInp.value.trim()) }, T.ask)), out);
  }
  async function suniye(r, out) {
    if (!r) return;
    let spokenText = r.text, code = 'en-IN', note = '';
    try {
      const tl = await callLlm('Translate the prescription into ' + LANGS.find(l => l.code === L()).name + '. Keep every medicine name and every number exactly as written (digits stay digits). Do not add or remove anything. Reply with the translation only.', r.text);
      const c = chooseSpokenPrescription(r.text, tl); spokenText = c.text; if (!c.usedOriginal) code = langCode(L()); else note = ' (original)';
    } catch (e) { /* no LLM: read the original */ }
    out.textContent = spokenText + note; await speak(spokenText, L(), { code, noBargeIn: true });
  }
  async function poochiye(r, out, tok) {
    if (!r) return; const T = STR[L()];
    await speak(T.askMedQ, L(), { noBargeIn: true });
    let q = '';
    if (sttEngine() !== 'typing') { const res = await listen(L()); q = (res.text || '').trim(); }
    if (!q) q = (prompt(T.askMedQ) || '').trim();
    if (!q) return;
    if (detectRedFlags(q, db.phrases).flagged) { const p = db.patients.find(x => String(x.token) === String(tok)); if (p) { p.flags = (p.flags || []).concat([{ phraseId: 'late', label: 'Red flag (post-visit)', quote: q }]); saveDb(); } }
    const a = answerMedicineQuestion(q, r, L());
    if (a.saveForDoctor.length) { r.patientQuestions = (r.patientQuestions || []).concat(a.saveForDoctor); saveDb(); }
    out.textContent = a.text; await speak(a.text, L(), { noBargeIn: true });
  }

  function push(ev) { stopListening(); listenSeq++; pendingEv++; chain = chain.then(() => handle(ev)).catch(console.error).then(() => { pendingEv--; if (!pendingEv) autoListen(); }); }
  async function handle(ev) {
    const before = st.token;
    const r = patientReduce(st, ev, ctx()); st = r.state;
    if (st.token && !before) { db.tokenCounter = Math.max(db.tokenCounter, st.token); saveDb(); }
    if (ev.type === 'UTTERANCE' || ev.type === 'TEXT_ENTERED') { el.live.textContent = ev.text || ''; }
    for (const f of r.effects) {
      if (f.type === 'speak') { lastSay = f.text; render(); if (!(skipSpeech || interrupted)) { setStatus('🔊'); await speak(f.text, L()); } }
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
    else push({ type: 'UTTERANCE', text: r.text, confidence: r.confidence, engine: r.engine, at: Date.now() });
  }
  render(); push({ type: 'START' });
}

// ================================================================== DOCTOR VIEW
const TABS = [['queue', 'Queue'], ['bank', 'Questions'], ['rx', 'Prescription'], ['flags', 'Red flags'], ['nurse', 'Nurse'], ['demo', 'Demo'], ['settings', 'Settings']];
function shell(active, ...body) {
  return h('div', {}, h('div', { class: 'topbar' }, h('strong', {}, 'Nabz'), TABS.map(([k, n]) => h('a', { href: '#doctor:' + k, class: k === active ? 'active' : '' }, n))), h('div', { class: 'wrap' }, body));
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
  const out = [h('div', { class: 'card' }, h('strong', {}, 'Patient link (QR target): '), h('a', { href: link, target: '_blank' }, link), ' ',
    h('button', { class: 'small', onclick: () => navigator.clipboard && navigator.clipboard.writeText(link) }, 'Copy'),
    h('div', { class: 'muted' }, 'Anyone opening this link sees only the patient screen. Data stays in this browser.')),
  h('h2', {}, 'Queue (token order)'), q.length ? null : h('p', { class: 'muted' }, 'No submitted patients yet.')];
  q.forEach(i => out.push(h('div', { class: 'q' }, h('span', {}, h('strong', {}, 'Token ' + i.token), ' ', i.flagged ? h('span', { class: 'badge flag' }, 'RED FLAG') : null, i.seen ? h('span', { class: 'muted' }, ' seen') : null),
    h('span', { class: 'row' }, h('button', { class: 'small', onclick: () => { selected = i.id; rerender(); } }, 'Open'),
      h('button', { class: 'small', onclick: () => { const p = db.patients.find(x => x.id === i.id); p.seen = !p.seen; saveDb(); rerender(); } }, 'Mark seen')))));
  if (sel) out.push(summaryCard(sel, rerender));
  return out;
}
function summaryCard(p, rerender) {
  const s = buildSummary(p, db.bank);
  const label = { said: 'said', denied: 'denied', not_asked: 'not asked', dont_know: "don't know" };
  return h('div', { class: 'card' }, h('h2', {}, 'Token ' + s.token + ' summary'),
    s.complaints.length ? h('p', {}, h('strong', {}, 'Complaints: '), s.complaints.join('; ')) : null,
    s.lines.map(l => h('div', { class: 'q' + (l.incorrect ? ' incorrect' : '') },
      h('span', { class: 'txt' }, h('strong', {}, l.question), ' - ', label[l.status] || l.status, l.quote ? ': "' + l.quote + '"' : '', ' ',
        l.aiTag ? h('span', { class: 'badge ai' }, l.aiTag) : null, ' ', l.badge ? h('span', { class: 'badge check' }, l.badge) : null, l.incorrect ? ' (marked incorrect)' : ''),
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
function tabSettings() {
  const s = getSettings(), f = {};
  const field = (k, label, ph, type) => [h('label', {}, label), (f[k] = h('input', { value: s[k] || '', placeholder: ph || '', type: type || 'text', autocomplete: 'off' }))];
  const sel = (f.llmProvider = h('select', {}, h('option', { value: 'openai' }, 'OpenAI-compatible'), h('option', { value: 'anthropic' }, 'Anthropic'))); sel.value = s.llmProvider || 'openai';
  const msg = h('p', {});
  return [h('h2', {}, 'Settings'), h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Keys are stored only in this browser (localStorage) and sent only to the endpoints below. Empty = fallback (Web Speech, then typing; bank order without an LLM).'),
    h('h3', {}, 'Wispr Flow speech-to-text'), field('wisprEndpoint', 'Endpoint URL', 'https://...'), field('wisprKey', 'API key', '', 'password'),
    h('h3', {}, 'LLM'), h('label', {}, 'Provider'), sel, field('llmEndpoint', 'Endpoint (optional)', 'default for provider'), field('llmModel', 'Model', ''), field('llmKey', 'API key', '', 'password'),
    h('button', { class: 'primary', onclick: () => { const o = {}; Object.keys(f).forEach(k => { o[k] = f[k].value.trim(); }); setSettings(o); stt.wisprFailures = 0; stt.webSpeechFailures = 0; msg.textContent = 'Saved.'; } }, 'Save'), msg),
  h('div', { class: 'card' }, h('h3', {}, 'Data'), h('button', { class: 'danger', onclick: () => { if (confirm('Delete all Nabz data in this browser?')) { localStorage.removeItem(DBK); db = loadDb(); start(); } } }, 'Delete all data'))];
}

// ================================================================== NURSE
function nurseView() { const re = () => mount(shell('nurse', nurseBody(re))); re(); }
function nurseBody(rerender) {
  const alerts = buildNurseAlerts(db.patients, db.nurseLog), labels = { see_earlier: 'See earlier', keep_in_queue: 'Keep in queue', send_to_emergency: 'Send to emergency' };
  const out = [h('h2', {}, 'Nurse alerts')];
  if (!alerts.length) out.push(h('p', { class: 'muted' }, 'No open alerts.'));
  alerts.forEach(a => out.push(h('div', { class: 'card', style: 'border-color:#b3261e' }, h('h3', {}, 'Token ' + a.token + ' ', h('span', { class: 'badge flag' }, 'RED FLAG')),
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
    const ctx0 = () => ({ bank: db.bank, phrases: db.phrases, nextToken: db.tokenCounter + 1 });
    for (const sc of DEMO_SCRIPTS) {
      let st = initPatientState({ id: 'D-' + Math.random().toString(36).slice(2, 6) }); st.demo = true;
      log.append(h('h3', {}, sc.title));
      const line = (who, t) => log.append(h('div', { class: 'demo-line ' + who }, (who === 'pt' ? 'Patient: ' : 'Nabz: ') + t));
      const run = async ev => {
        const before = st.token, r = patientReduce(st, ev, ctx0()); st = r.state; if (st.token && !before) db.tokenCounter = st.token;
        for (const f of r.effects) {
          if (f.type === 'speak') { line('nb', f.text); await speak(f.text, st.lang || 'hi', { noBargeIn: true }); }
          if (f.type === 'save') { db.patients = db.patients.filter(p => p.id !== st.id).concat([clone(st)]); saveDb(); }
          if (f.type === 'llm') { const r2 = patientReduce(st, { type: 'LLM_RESULT', raw: JSON.stringify(sc.llm) }, ctx0()); st = r2.state; for (const g of r2.effects) if (g.type === 'speak') { line('nb', g.text); await speak(g.text, st.lang, { noBargeIn: true }); } }
        }
      };
      await run({ type: 'START' }); await run({ type: 'LANG_CHOSEN', lang: sc.lang, token: db.tokenCounter + 1 }); await run({ type: 'WHO_CHOSEN', who: sc.who });
      for (const u of sc.utterances) { line('pt', u); await speak(u, sc.lang, { pitch: 1.35, noBargeIn: true }); await run({ type: 'UTTERANCE', text: u, confidence: 0.9 }); }
      await run({ type: 'SUBMIT' });
    }
    btn.disabled = false; saveDb();
  };
  return [h('h2', {}, 'Demo'), h('p', { class: 'muted' }, 'Plays the fever patient, "Pet mein dard hai, khoon nahi" (no flag) and "Papa ko seene mein dard hai, saans phool rahi hai" (flag). Results appear in Queue and Nurse like real patients.'), btn,
    h('button', { onclick: () => { db.patients = db.patients.filter(p => !p.demo); saveDb(); rerender(); } }, 'Remove demo patients'), log];
}

start();
