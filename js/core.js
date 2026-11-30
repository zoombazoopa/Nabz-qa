// Pure logic for Nabz. Imports only from data.js. No DOM, no network, no storage.
import { HI_SPOKEN,
  LANGS, RED_FLAG_SEEDS, NEGATORS, UNSURE_MARKERS, CLAUSE_WORDS, FILLER_WORDS, STR, LANG_MARKERS, SCRIPT_LANG,
  TOPIC_KEYWORDS, OPEN_QUESTION, OPEN_ROW_LABEL, NONE_WORDS, LANG_SYNONYMS, WHO_SYNONYMS, SUBMIT_SYNONYMS, READBACK_SYNONYMS, ERASE_SYNONYMS, BANK_SEED,
  YES_WORDS, NO_WORDS, DONT_KNOW, CHOICE_SYNONYMS, NUMBER_WORDS, EN_UNITS, EN_TENS, AGE_YOUNG_WORDS, AGE_OLD_WORDS, SKIP_PHRASES, NOISE_WORDS, NEUTRAL_WORDS, WRONG_WORDS, NOT_UNDERSTOOD, DIAGNOSIS_REQUESTS, WHY_WORDS, HOW_WORDS, KNOWN_MEDICINES, FILLER_ANSWER, YNK, AGE_BANDS, SEX_OPTIONS,
} from './data.js';

// =====================================================================
// Policy constants (error handling decisions live here, not in the UI)
// =====================================================================
export const ERROR_POLICY = {
  silenceTimeoutMs: 8000,   // no answer in 8 seconds
  noAnswerReasks: 1,        // ask once more, then mark "not asked"
  maxFailedTries: 2,        // noise / silence / low confidence: after 2 tries show a text box
  minConfidence: 0.5,
  wisprMaxFailures: 2,      // then fall back to Web Speech without losing the transcript
  wisprRetries: 1, wisprTimeoutMs: 15000,
  llmRetries: 1, llmTimeoutMs: 20000,
  maxQuestions: 6,
  maxRecordMs: 20000,
  endOfSpeechMs: 1500,      // keep listening this long after the last speech result (slow, elderly speakers)
};
export const NURSE_ACTIONS = ['see_earlier', 'keep_in_queue', 'send_to_emergency'];
export const NURSE_ACTION_INFO = {
  see_earlier: { label: 'See earlier', hint: 'Call this patient before their turn.' },
  keep_in_queue: { label: 'Keep in queue', hint: 'Checked, safe to wait in token order.' },
  send_to_emergency: { label: 'Send to emergency', hint: 'Take this patient out of the OPD queue to emergency care.' },
};

// =====================================================================
// Text helpers
// =====================================================================
export function fmt(s, vars) {
  return String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
}
function cleanBase(text) {
  return String(text == null ? '' : text).normalize('NFC').toLowerCase()
    .replace(/['’`]/g, '').replace(/[-_\/()"“”]/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\s,.;!?।|:]/gu, ' ');
}
function words(text) { return cleanBase(text).replace(/[,.;!?।|:]/g, ' ').split(/\s+/).filter(Boolean); }
function phraseIn(tokens, phrase) { // contiguous exact match of a (multi-word) phrase
  const seq = phrase.split(' ');
  for (let s = 0; s + seq.length <= tokens.length; s++) {
    let k = 0; while (k < seq.length && tokens[s + k] === seq[k]) k++;
    if (k === seq.length) return s;
  }
  return -1;
}
function hasPhrase(text, list) { const t = words(text); return list.some(p => phraseIn(t, p) >= 0); }

// =====================================================================
// Flash-card matching. ONE matcher for every step that shows cards or keys (language, who, age, sex,
// choice, yes/no, read-back, row pick, submit, erase). A card = { id, labels, synonyms, noTokens? }:
// labels is a string, a list or { lang: string }; synonyms is a list ('*' inside a phrase = any word or words).
// A card matches when (a) a synonym phrase, a whole label or a label word appears in the utterance (case-, diacritic- and
// script-agnostic), or (b) a word-by-word fuzzy match is close enough (edit distance / length <= 0.3: "hindee", "mahela").
// Returns { id, score, via: 'exact' | 'fuzzy', ambiguous } for the best card (a tie goes to the earlier card, flagged ambiguous), or null.
// =====================================================================
const foldLatin = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
const cardTokens = text => words(foldLatin(text));
const cpLen = w => Array.from(w).length;
const phon = w => /^[a-z]+$/.test(w) ? w.replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1') : w; // hindee = hindi, lagataar = lagatar
const GAP_OK = ['hai', 'hain', 'he', 'ji', 'toh', 'bhi', 'ka', 'ki', 'ke', 'ho']; // one of these may sit between the words of a phrase
const LABEL_STOP = ['hai', 'hain', 'hoon', 'main', 'mein', 'the', 'and', 'for', 'karein', 'से', 'है', 'हैं', 'में', 'का', 'की', 'के', 'आहे', 'आहेत', 'ఉంది', 'ఉందా', 'আছে', 'কি', 'না'];
const cardTexts = o => o == null ? [] : typeof o === 'string' ? [o] : Array.isArray(o) ? o.filter(Boolean) : Object.keys(o).map(k => o[k]).filter(Boolean);
function fuzzyRatio(a, b) { // 0 = same, null = too different or too short to fuzz
  if (a === b) return 0;
  const x = phon(a), y = phon(b);
  if (x === y) return 0;
  if (cpLen(x) < 5 || cpLen(y) < 5) return null;
  const r = editDistance(x, y) / Math.max(cpLen(x), cpLen(y));
  return r <= 0.3 ? r : null;
}
function findSeq(toks, seq, from) {
  for (let s = from; s < toks.length; s++) {
    if (toks[s] !== seq[0]) continue;
    let i = s, k = 1;
    while (k < seq.length) {
      if (toks[i + 1] === seq[k]) { i++; k++; }
      else if (GAP_OK.indexOf(toks[i + 1]) >= 0 && toks[i + 2] === seq[k]) { i += 2; k++; }
      else break;
    }
    if (k === seq.length) return { s, e: i };
  }
  return null;
}
function exactScore(toks, raw) { // 0 = no match; a longer phrase scores higher
  const str = String(raw), parts = str.split('*').map(cardTokens).filter(p => p.length);
  if (!parts.length) return 0;
  let from = 0, n = 0, end = -1;
  for (let i = 0; i < parts.length; i++) {
    const m = findSeq(toks, parts[i], i === 0 ? 0 : end + 2); // a '*' needs at least one word
    if (!m) return 0;
    end = m.e; n += parts[i].length;
  }
  if (/\*\s*$/.test(str) && end + 1 >= toks.length) return 0;
  return 10 + n + cardTokens(str).join('').length / 100;
}
function fuzzyScore(toks, raw) {
  if (String(raw).indexOf('*') >= 0) return 0;
  const seq = cardTokens(raw);
  let best = 0;
  for (let s = 0; seq.length && s + seq.length <= toks.length; s++) {
    let sum = 0, ok = true;
    for (let i = 0; i < seq.length && ok; i++) { const r = fuzzyRatio(toks[s + i], seq[i]); if (r == null) ok = false; else sum += r; }
    if (ok) best = Math.max(best, seq.length - sum + 0.01);
  }
  return best;
}
const labelWord = w => LABEL_STOP.indexOf(w) < 0 && cpLen(w) >= (/^[a-z]+$/.test(w) ? 4 : 3);
export function matchCard(utterance, cards, lang) {
  const toks = cardTokens(utterance);
  if (!toks.length || !cards || !cards.length) return null;
  const res = [];
  cards.forEach((c, ci) => {
    let best = 0, via = '';
    const take = (sc, v) => { if (sc > best) { best = sc; via = v; } };
    const labelsByLang = c.labels && typeof c.labels === 'object' && !Array.isArray(c.labels) ? c.labels : {};
    cardTexts(c.labels).concat(cardTexts(c.synonyms)).forEach(p => {
      const e = exactScore(toks, p);
      if (e) take(e + (lang && labelsByLang[lang] === p ? 0.005 : 0), 'exact'); else take(fuzzyScore(toks, p), 'fuzzy');
    });
    if (!c.noTokens) cardTexts(c.labels).forEach(l => cardTokens(l).filter(labelWord).forEach(w => {
      const e = exactScore(toks, w); if (e) take(8 + w.length / 100, 'exact'); else take(fuzzyScore(toks, w) * 0.8, 'fuzzy');
    }));
    if (best > 0) res.push({ id: c.id, score: best, via, ci });
  });
  if (!res.length) return null;
  res.sort((a, b) => b.score - a.score || a.ci - b.ci);
  return { id: res[0].id, score: res[0].score, via: res[0].via, ambiguous: res.length > 1 && Math.abs(res[0].score - res[1].score) < 1e-6 };
}
// Web Speech with continuous=true returns many results: join them (finals plus a trailing interim) into one utterance.
export function joinSpeechResults(list) {
  const parts = (list || []).filter(r => r && String(r.transcript || '').trim()), confs = parts.map(r => r.confidence).filter(c => typeof c === 'number' && c > 0);
  return { text: parts.map(r => String(r.transcript).trim()).join(' ').replace(/\s+/g, ' ').trim(), confidence: confs.length ? Math.min(...confs) : undefined };
}

// =====================================================================
// RED FLAGS  (code only; runs on every utterance before any LLM call)
// =====================================================================
function splitClauses(text) {
  const out = [];
  cleanBase(text).split(/[,.;!?।|:\n]+/).forEach(part => {
    let cur = [];
    part.split(/\s+/).filter(Boolean).forEach(tok => {
      if (CLAUSE_WORDS.indexOf(tok) >= 0) { if (cur.length) out.push(cur); cur = []; } else cur.push(tok);
    });
    if (cur.length) out.push(cur);
  });
  return out;
}
function matchSeq(tokens, seq) { // allows one filler word between phrase words
  for (let s = 0; s < tokens.length; s++) {
    if (tokens[s] !== seq[0]) continue;
    let i = s, k = 1, good = true;
    while (k < seq.length) {
      const n = i + 1;
      if (tokens[n] === seq[k]) { i = n; k++; continue; }
      if (FILLER_WORDS.indexOf(tokens[n]) >= 0 && tokens[n + 1] === seq[k]) { i = n + 1; k++; continue; }
      good = false; break;
    }
    if (good) return { start: s, end: i };
  }
  return null;
}
function unsureMask(tokens) {
  const mask = new Set();
  UNSURE_MARKERS.forEach(m => {
    const seq = m.split(' ');
    for (let s = 0; s + seq.length <= tokens.length; s++) {
      let k = 0; while (k < seq.length && tokens[s + k] === seq[k]) k++;
      if (k === seq.length) for (let j = 0; j < seq.length; j++) mask.add(s + j);
    }
  });
  return mask;
}
// A negator only counts inside the clause that holds the phrase. Unsure => always flag.
export function detectRedFlags(text, phrases) {
  const list = phrases || RED_FLAG_SEEDS;
  const clauses = splitClauses(text);
  const masks = clauses.map(unsureMask);
  const pureMarker = clauses.map((c, i) => c.length > 0 && masks[i].size === c.length);
  const hits = [];
  clauses.forEach((tokens, ci) => {
    list.forEach(ph => {
      for (const term of ph.terms) {
        const m = matchSeq(tokens, cleanBase(term).trim().split(/\s+/));
        if (!m) continue;
        let negated = false;
        tokens.forEach((t, i) => { if ((i < m.start || i > m.end) && !masks[ci].has(i) && NEGATORS.indexOf(t) >= 0) negated = true; });
        const unsure = masks[ci].size > 0 || (ci > 0 && pureMarker[ci - 1]) || (ci + 1 < clauses.length && pureMarker[ci + 1]);
        hits.push({ phraseId: ph.id, label: ph.label, term, clause: tokens.join(' '), negated, unsure, flag: !negated || unsure });
        break;
      }
    });
  });
  return { flagged: hits.some(h => h.flag), hits };
}
export function isRedFlag(text, phrases) { return detectRedFlags(text, phrases).flagged; }
export function addRedFlagPhrase(phrases, p) {
  const id = p.id || ('custom' + (phrases.length + 1));
  return phrases.concat([{ id, label: p.label, terms: p.terms.map(t => cleanBase(t).trim()) }]);
}
// Nurse "Missed red flag": the missed words become a proposal the doctor must approve.
export function proposeMissedRedFlag(wordsText, label) {
  const t = cleanBase(wordsText).replace(/[,.;!?।|:]/g, ' ').trim().replace(/\s+/g, ' ');
  return { status: 'proposed', label: label || 'Missed: ' + t, terms: [t] };
}
export function approveRedFlagProposal(phrases, proposal) {
  if (!proposal || proposal.status !== 'proposed') return phrases;
  return addRedFlagPhrase(phrases, { label: proposal.label, terms: proposal.terms });
}
// The LLM can never clear a flag: code flags are kept as-is; LLM may only add.
export function mergeFlags(codeFlags, llmFlags) {
  const out = (codeFlags || []).slice();
  (Array.isArray(llmFlags) ? llmFlags : []).forEach(f => {
    if (f && f.phraseId && !out.some(o => o.phraseId === f.phraseId && o.quote === f.quote)) out.push({ ...f, source: 'llm' });
  });
  return out;
}

// =====================================================================
// QUOTE CHECK
// =====================================================================
function quoteNorm(s) { return words(s).join(' '); }
export function verifyQuote(quote, transcript) {
  const q = quoteNorm(quote);
  if (!q) return false;
  return (' ' + quoteNorm(transcript) + ' ').indexOf(' ' + q + ' ') >= 0;
}

// =====================================================================
// Question text helpers
// =====================================================================
const SUBJ = { hi: ['Aapko', 'Unhe'], mr: ['तुम्हाला', 'त्यांना'], te: ['మీకు', 'వారికి'], bn: ['আপনার', 'ওনার'], en: ['you', 'they'] };
export function questionText(q, lang, who) {
  let t = q.text;
  if (t && typeof t === 'object') t = t[lang] || t.en || t.hi || Object.values(t)[0] || '';
  const subj = ((q.subject && q.subject[lang]) || SUBJ[lang] || SUBJ.en)[who === 'family' ? 1 : 0];
  return fmt(t, { S: subj });
}
export function simplerQuestion(q, lang, who) {
  const s = q.simple && q.simple[lang];
  return (STR[lang] || STR.hi).simplerLead + ' ' + (s || questionText(q, lang, who));
}
function baseText(q) { return questionText(q, 'en', 'self'); }
// ---- Question kinds: 'yesno' | 'choice' | 'open'. Unknown AI questions are open (no buttons that could nudge an answer). ----
export function questionKind(q) { return q && q.kind ? q.kind : (q && (q.source === 'ai' || q.tag === 'AI-suggested') ? 'open' : 'yesno'); }
const planItem = q => ({ id: q.id, bankId: q.id, text: q.text, simple: q.simple, tag: null, source: 'bank', kind: questionKind(q), ...(q.options ? { options: q.options } : {}) });
// The answer buttons for a question: data only, the UI draws them. text = what is sent as the patient's answer.
export function answerOptions(question, lang) {
  if (!question) return [];
  const kind = questionKind(question);
  if (kind === 'yesno') { const y = YNK[lang] || YNK.hi; return [['yes', y[0]], ['no', y[1]], ['dont_know', y[2]]].map(([id, label]) => ({ id, label, text: label })); }
  if (kind === 'choice') return (question.options || []).map(o => { const label = o.label[lang] || o.label.en || o.label.hi; return { id: o.id, label, text: label }; });
  return [];
}
export function readbackOptions(lang) { const F = STR[lang] || STR.hi; return [{ id: 'confirm', label: F.rbConfirm }, { id: 'change', label: F.rbChange }]; }
// A prescription is only visible to the patient once the doctor has released it for this token.
export function releasedPrescription(rx, token) {
  if (!rx || token == null) return null;
  const r = rx[String(token)];
  return r && canReleasePrescription(r).ok ? r : null;
}
export function progressOf(st) { return st && st.step === 'questions' && st.plan.length ? { current: Math.min(st.idx + 1, st.plan.length), total: st.plan.length } : null; }

// ---- Optional age band and sex ----
const SKIP_WORDS = ['skip', 'skipp', 'chhodna', 'chhorna', 'chhodiye', 'chhodo', 'chhod', 'chodo', 'pass', 'वगळा', 'छोड़िए', 'छोड़ो', 'వదిలేయండి', 'এড়িয়ে'];
const UP_WORDS = ['upar', 'ऊपर', 'plus', 'above', 'over', 'zyada', 'jyada', 'adhik', 'se', 'zyaada'];
const DOWN_WORDS = ['kam', 'neeche', 'niche', 'below', 'under', 'less'];
const SMALL_UNITS = ['mahine', 'mahina', 'month', 'months', 'hafte', 'hafta', 'week', 'weeks', 'din', 'days', 'day', 'महीने', 'महिने'];
// First spoken number in the utterance: digits, Hindi/Hinglish words (Roman + Devanagari), English words. Returns { n, i } or null.
function spokenNumber(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (/^\d+$/.test(w)) return { n: Number(w), i };
    if (EN_TENS[w] != null) { const u = EN_UNITS[tokens[i + 1]]; return { n: EN_TENS[w] + (u && u < 10 ? u : 0), i }; }
    if (EN_UNITS[w] != null) return { n: EN_UNITS[w], i };
    if (NUMBER_WORDS[w] != null) {
      if ((w === 'saath' || w === 'sath' || w === 'साठ') && !(tokens.length === 1 || ['saal', 'sal', 'varsh', 'year', 'years', 'se', 'ka', 'ki', 'ke', 'साल'].indexOf(tokens[i + 1]) >= 0 || UP_WORDS.indexOf(tokens[i + 1]) >= 0)) continue; // "mere saath" = "with me"
      return { n: NUMBER_WORDS[w], i };
    }
  }
  return null;
}
const bandOf = n => n < 5 ? 'u5' : n <= 17 ? 'a5_17' : n <= 40 ? 'a18_40' : n <= 60 ? 'a41_60' : 'a60p';
// null = skipped on purpose, undefined = could not be understood.
const SKIP_CARD = { id: 'skip', labels: [], synonyms: SKIP_WORDS.concat(SKIP_PHRASES, DONT_KNOW), noTokens: true };
const isSkip = (text, t) => t.some(w => SKIP_WORDS.indexOf(w) >= 0) || hasPhrase(text, DONT_KNOW) || hasPhrase(text, SKIP_PHRASES) || !!matchCard(text, [SKIP_CARD]);
const AGE_WORD_CARDS = [{ id: 'a60p', labels: [], synonyms: AGE_OLD_WORDS, noTokens: true }, { id: 'u5', labels: [], synonyms: AGE_YOUNG_WORDS, noTokens: true }]; // old first, as before
export function parseAgeBand(text) {
  const t = words(digitsToAscii(text));
  if (isSkip(text, t)) return null;
  const num = spokenNumber(t);
  if (num) {
    let n = num.n;
    if (n > 120) return undefined;
    const rest = t.slice(num.i + 1), plus = /\d\s*\+/.test(digitsToAscii(text));
    if (rest.some(w => SMALL_UNITS.indexOf(w) >= 0) && !rest.some(w => ['saal', 'sal', 'year', 'years', 'varsh', 'साल'].indexOf(w) >= 0)) return 'u5'; // "6 mahine"
    if (plus || rest.some(w => UP_WORDS.indexOf(w) >= 0 && (w !== 'se' || rest.some(x => ['upar', 'ऊपर', 'zyada', 'jyada', 'adhik', 'zyaada'].indexOf(x) >= 0)))) n += 1;
    else if (rest.some(w => DOWN_WORDS.indexOf(w) >= 0)) n -= 1;
    return bandOf(n);
  }
  const m = matchCard(text, AGE_WORD_CARDS);
  return m ? m.id : undefined;
}
const SEX_WORDS = { M: ['m', 'male', 'man', 'gents', 'gent', 'gentleman', 'boy', 'purush', 'mard', 'aadmi', 'admi', 'ladka', 'bhai', 'bete', 'beta', 'पुरुष', 'आदमी', 'मर्द', 'लड़का', 'भाई', 'पुरुष', 'పురుషుడు', 'পুরুষ'],
  F: ['f', 'female', 'woman', 'ladies', 'lady', 'girl', 'mahila', 'aurat', 'stri', 'stree', 'ladki', 'behen', 'behan', 'beti', 'didi', 'bahan', 'औरत', 'लड़की', 'बहन', 'स्त्री', 'महिला', 'స్త్రీ', 'মহিলা', 'মেয়ে'],
  O: ['other', 'anya', 'transgender', 'itar', 'इतर', 'अन्य', 'ఇతర', 'অন্য'] };
const sexCards = () => SEX_OPTIONS.map(o => ({ id: o.id, labels: o.label, synonyms: SEX_WORDS[o.id] || [] })); // M, F, Other: a tie goes to the first
export function parseSex(text) {
  if (isSkip(text, words(text))) return null;
  const m = matchCard(text, sexCards());
  return m ? m.id : undefined;
}
export function sexLabel(p) { const o = SEX_OPTIONS.find(x => x.id === (p && p.sex)); return o ? o.short : ''; } // 'M' | 'F' | 'Other' | ''
export function ageLabel(p) { const a = AGE_BANDS.find(b => b.id === (p && p.age)); return a ? a.label : ''; }
export function ageSexLabel(p) {
  const a = AGE_BANDS.find(b => b.id === (p && p.age)), s = SEX_OPTIONS.find(o => o.id === (p && p.sex));
  return [a && a.label, s && s.short].filter(Boolean).join(' \u00b7 ');
}
export function waitingMinutes(submittedAt, now) { return submittedAt == null ? null : Math.max(0, Math.floor(((now != null ? now : Date.now()) - submittedAt) / 60000)); }

// =====================================================================
// LLM request / guard / question plan
// =====================================================================
export function buildLlmRequest({ patientId, transcript, bank, lang }) {
  const approved = (bank || []).filter(q => q.status === 'approved').map(q => ({ id: q.id, topic: q.topic, question: baseText(q) }));
  const system = 'You extract structured intake data from a patient transcript for a doctor. Reply with JSON only: ' +
    '{"complaints":[string],"answered":[{"bankId":string,"status":"said"|"denied"|"dont_know","quote":string}],' +
    '"questions":[{"bankId":string}|{"text":string}]}. "quote" MUST be copied exactly, word for word, from the transcript, in the language it was spoken. ' +
    'Do not translate or correct words; keep mixed languages as spoken. "answered" lists bank questions the patient already answered. ' +
    '"questions" lists what to ask next: use bankId for the doctor\'s approved questions that are relevant to the complaint; add at most 2 new {"text"} questions only if essential, ' +
    'written in the patient\'s language as a short question. NEVER give a diagnosis, advice, or any field other than these three. Never decide whether something is an emergency.';
  return { patientId, lang, system, user: JSON.stringify({ patientId, language: lang, transcript, bank: approved }) };
}
export function assertNoName(payload, name) {
  if (name && JSON.stringify(payload).toLowerCase().indexOf(String(name).toLowerCase()) >= 0) throw new Error('patient name found in API payload');
  return true;
}
function parseJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  let s = String(raw == null ? '' : raw).trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
const DIAG_RE = /\b(diagnos|you (have|are suffering)|it is (malaria|dengue|typhoid|covid|cancer))/i;
export function guardLlmOutput(raw, ctx) {
  const o = parseJson(raw);
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, reason: 'invalid_json' };
  const bank = ctx.bank || [], transcript = ctx.transcript || '';
  const known = ['complaints', 'answered', 'questions'];
  const dropped = Object.keys(o).filter(k => known.indexOf(k) < 0);
  const approvedIds = bank.filter(q => q.status === 'approved').map(q => q.id);
  const complaints = (Array.isArray(o.complaints) ? o.complaints : []).filter(c => typeof c === 'string' && c.trim() && !DIAG_RE.test(c)).map(c => c.trim().slice(0, 120)).slice(0, 5);
  const seen = new Set(), answered = [];
  (Array.isArray(o.answered) ? o.answered : []).forEach(a => {
    if (!a || approvedIds.indexOf(a.bankId) < 0 || seen.has(a.bankId)) return;
    const status = ['said', 'denied', 'dont_know'].indexOf(a.status) >= 0 ? a.status : 'said';
    const quote = typeof a.quote === 'string' ? a.quote.trim() : '';
    seen.add(a.bankId);
    answered.push({ bankId: a.bankId, status, quote, quoteOk: verifyQuote(quote, transcript) });
  });
  const wanted = new Set(), invented = [];
  const bankTexts = bank.map(q => quoteNorm(baseText(q).replace(/\byou\b/g, '')));
  (Array.isArray(o.questions) ? o.questions : []).forEach(q => {
    if (typeof q === 'string') q = approvedIds.indexOf(q) >= 0 ? { bankId: q } : { text: q };
    if (!q || typeof q !== 'object') return;
    if (q.bankId) { if (approvedIds.indexOf(q.bankId) >= 0) wanted.add(q.bankId); return; }
    if (typeof q.text === 'string') {
      let t = q.text.trim();
      if (t.length < 3 || t.length > 140 || DIAG_RE.test(t)) return;
      if (!/[?？]$/.test(t)) t += '?';
      const n = quoteNorm(t);
      if (bankTexts.indexOf(n) >= 0 || invented.some(i => quoteNorm(i.text) === n)) return;
      invented.push({ text: t, tag: 'AI-suggested' });
    }
  });
  const bankIds = approvedIds.filter(id => wanted.has(id));
  return { ok: true, complaints, answered, bankIds, invented, dropped };
}
// ---- Topics: the initial complaint decides which bank topics are asked. Nothing else is ever asked from the bank. ----
const LATIN_WORD = /^[a-z]+$/;
function topicHit(tokens, kws) {
  return kws.some(k => k.indexOf(' ') >= 0 ? phraseIn(tokens, k) >= 0 : LATIN_WORD.test(k) ? tokens.indexOf(k) >= 0 : tokens.some(w => w.indexOf(k) === 0));
}
// Bank topics (in bank order) whose keywords appear in the complaint. [] when none is recognised (then only "General" questions are asked).
export function detectTopics(complaintText, bank) {
  const t = words(Array.isArray(complaintText) ? complaintText.join(' ') : complaintText), order = [];
  (bank || BANK_SEED).forEach(q => { if (q.topic && order.indexOf(q.topic) < 0) order.push(q.topic); });
  return order.filter(topic => TOPIC_KEYWORDS[topic] && topicHit(t, TOPIC_KEYWORDS[topic]));
}
export function detectTopic(text) { const t = detectTopics(text); return t.length === 1 ? t[0] : null; }
const asTopics = topics => Array.isArray(topics) ? topics : topics ? [topics] : [];
// Approved questions that may be asked for these topics ("General" when no topic was detected).
export function topicPool(bank, topics) {
  const ts = asTopics(topics), want = ts.length ? ts : ['General'];
  return (bank || []).filter(q => q.status === 'approved' && want.indexOf(q.topic) >= 0);
}
// Bank order inside each topic; with several topics the topics take turns (f1, s1, f2, s2 ...) so every one is asked about.
function interleave(qs, topics) {
  const ts = asTopics(topics), order = ts.length ? ts : ['General'], groups = order.map(t => qs.filter(q => q.topic === t)), out = [];
  for (let i = 0; groups.some(g => i < g.length); i++) groups.forEach(g => { if (i < g.length) out.push(g[i]); });
  return out;
}
export const openPlanItem = () => ({ id: OPEN_QUESTION.id, bankId: null, text: OPEN_QUESTION.text, simple: OPEN_QUESTION.simple, label: OPEN_QUESTION.label, tag: null, source: 'open', kind: 'open' });
// The open question is always the last thing asked.
export const withOpenQuestion = plan => (plan || []).filter(p => p.source !== 'open').concat([openPlanItem()]);
// Bank ids of the detected topics only, answered ones skipped, invented ones tagged and last, max 6 (the open question is added after).
// topics undefined = no topic filter (older callers); topics [] = General only.
export function buildQuestionPlan(bank, guarded, max, topics) {
  const limit = max || ERROR_POLICY.maxQuestions;
  const answered = new Set((guarded.answered || []).map(a => a.bankId)), filter = topics !== undefined;
  const pool = filter ? new Set(topicPool(bank, topics).map(q => q.id)) : null;
  const ids = (guarded.bankIds || []).filter(id => !answered.has(id) && (!pool || pool.has(id)));
  const invented = guarded.invented || [];
  if (!ids.length && !invented.length) return fallbackPlan(bank, Array.from(answered), limit, filter ? topics : undefined);
  let qs = bank.filter(q => ids.indexOf(q.id) >= 0);
  if (filter) qs = interleave(qs, topics);
  const items = qs.map(planItem);
  invented.forEach((q, i) => items.push({ id: 'ai' + (i + 1), bankId: null, text: q.text, tag: 'AI-suggested', source: 'ai', kind: 'open' }));
  return items.slice(0, limit);
}
export function fallbackPlan(bank, answeredIds, max, topics) {
  const done = new Set(answeredIds || []);
  const pool = topicPool(bank, topics).filter(q => !done.has(q.id));
  return interleave(pool, topics).slice(0, max || ERROR_POLICY.maxQuestions).map(planItem);
}
// No-LLM extraction: bank questions the complaint already answers. Every quote is an exact substring of the text.
const DUR_RE = /\b(?:ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|\d+)\s+(?:din|dino|hafte|hafta|mahine|mahina)\s+se\b/i;
const DUR_RE_DEV = /(?:एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ|दस|[0-9०-९]+)\s+(?:दिन|दिनों|हफ्ते|हफ़्ते|हफ्ता|हफ़्ता|महीने|महीना)\s+से/; // Chrome's Hindi recognition writes Devanagari
export function keywordAnswers(text, bank, onlyTopics) { // onlyTopics (array): answer only questions of those topics (the patient flow always passes it)
  const src = String(text || ''), out = [], topics = detectTopics(src, bank), allowed = onlyTopics ? new Set(topicPool(bank, onlyTopics).map(q => q.id)) : null;
  const ids = new Set((bank || []).filter(q => q.status === 'approved' && (!allowed || allowed.has(q.id))).map(q => q.id));
  const add = (bankId, status, re) => {
    if (!ids.has(bankId) || out.some(o => o.bankId === bankId)) return;
    const m = src.match(re); if (!m) return;
    out.push({ bankId, status, quote: m[0], quoteOk: verifyQuote(m[0], src) });
  };
  // "khoon nahi" = no blood. Not when it is the red-flag phrase "khoon nahi ruk raha / band nahi".
  add('s5', 'denied', /\bkhoon\s+(?:nahi|nahin|nhi)(?:\s+aaya)?(?!\s+(?:ruk|ruka|band|beh|bah))/i);
  add('s5', 'denied', /खून\s+नहीं(?:\s+आया)?(?!\s+(?:रुक|बंद))/);
  const topic = topics.length === 1 ? topics[0] : null;
  if (topic === 'Stomach pain') { add('s2', 'said', DUR_RE); add('s2', 'said', DUR_RE_DEV); }
  if (topic === 'Fever') { add('f1', 'said', DUR_RE); add('f1', 'said', DUR_RE_DEV); }
  if (topic === 'Chest / breathing') { add('c1', 'said', DUR_RE); add('c1', 'said', DUR_RE_DEV); }
  add('f2', 'said', /\bkabhi\s+aata(?:\s+hai)?[\s,-]+(?:kabhi\s+)?jaata(?:\s+hai)?/i);
  return out;
}

// Tokens: ONE persisted counter, one allocator. Never decreases, so numbers are unique forever.
export function allocateToken(db) {
  db.tokenCounter = (Number(db.tokenCounter) || 0) + 1;
  return db.tokenCounter;
}

// =====================================================================
// CLINIC SYNC: merging two copies of the db (this device and the clinic server).
// Rules (mirrored in sync/server.py; keep them identical):
//   patients: union by id, later updatedAt wins.  nurseLog: union by (patientId, action, at), sorted by at.
//   rx: per token, later updatedAt wins.  bank / phrases(+proposals): the side with the later bankUpdatedAt / phrasesUpdatedAt.
//   tokenCounter: max.  Equal stamps break ties by canonical JSON, so merge(a,b) equals merge(b,a).
// =====================================================================
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
// Deletes must survive a merge with a stale copy: a tombstone (deleted.patients[id] = ms) beats any patient not changed after it,
// and resetAt (clinic-wide "delete all") drops every patient, nurse-log entry and rx last touched at or before it.
export function deletePatient(db, id, now) {
  const t = now != null ? now : Date.now();
  return { ...db, patients: (db.patients || []).filter(p => p.id !== id), deleted: { ...(db.deleted || {}), patients: { ...((db.deleted || {}).patients || {}), [id]: t } } };
}
export function resetDb(db, now) { // keeps tokenCounter (and the bank/phrases) so token numbers never repeat
  return { ...db, patients: [], nurseLog: [], rx: {}, resetAt: now != null ? now : Date.now() };
}
export function touchStamp(obj, now) { obj.updatedAt = now != null ? now : Date.now(); return obj; }
function newer(x, y) { // true when x should win over y
  const sx = Number(x && x.updatedAt) || 0, sy = Number(y && y.updatedAt) || 0;
  return sx !== sy ? sx > sy : canonical(x) >= canonical(y);
}
function pickSide(a, b, ak, bk, stamp) { // whole-section choice by stamp; a missing section always loses
  if (a[ak] == null) return b; if (b[ak] == null) return a;
  const sa = Number(a[stamp]) || 0, sb = Number(b[stamp]) || 0;
  return sa !== sb ? (sa > sb ? a : b) : (canonical(a[ak]) >= canonical(b[ak]) ? a : b);
}
export function mergeDb(a, b) {
  if (!a) return b ? JSON.parse(JSON.stringify(b)) : b;
  if (!b) return JSON.parse(JSON.stringify(a));
  a = JSON.parse(JSON.stringify(a)); b = JSON.parse(JSON.stringify(b));
  const out = { ...b, ...a };
  const byId = new Map();
  (a.patients || []).concat(b.patients || []).forEach(p => { const cur = byId.get(p.id); byId.set(p.id, !cur || newer(p, cur) ? p : cur); });
  out.patients = Array.from(byId.values()).sort((x, y) => (String(x.id) < String(y.id) ? -1 : String(x.id) > String(y.id) ? 1 : 0));
  const logKey = l => [l.patientId, l.action, l.at].join('|'), seen = new Map();
  (a.nurseLog || []).concat(b.nurseLog || []).forEach(l => { if (!seen.has(logKey(l))) seen.set(logKey(l), l); });
  out.nurseLog = Array.from(seen.entries()).sort((x, y) => (Number(x[1].at) - Number(y[1].at)) || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).map(e => e[1]);
  out.rx = {};
  Object.keys(a.rx || {}).concat(Object.keys(b.rx || {})).forEach(k => {
    const x = (a.rx || {})[k], y = (b.rx || {})[k];
    out.rx[k] = x === undefined ? y : y === undefined ? x : (newer(x, y) ? x : y);
  });
  const bs = pickSide(a, b, 'bank', 'bank', 'bankUpdatedAt'), ps = pickSide(a, b, 'phrases', 'phrases', 'phrasesUpdatedAt');
  out.bank = bs.bank; out.bankUpdatedAt = Math.max(Number(a.bankUpdatedAt) || 0, Number(b.bankUpdatedAt) || 0);
  out.phrases = ps.phrases; out.proposals = ps.proposals || []; out.phrasesUpdatedAt = Math.max(Number(a.phrasesUpdatedAt) || 0, Number(b.phrasesUpdatedAt) || 0);
  out.tokenCounter = Math.max(Number(a.tokenCounter) || 0, Number(b.tokenCounter) || 0);
  const tomb = {}, ta = (a.deleted || {}).patients || {}, tb = (b.deleted || {}).patients || {};
  Object.keys(ta).concat(Object.keys(tb)).forEach(k => { tomb[k] = Math.max(Number(ta[k]) || 0, Number(tb[k]) || 0); });
  const resetAt = Math.max(Number(a.resetAt) || 0, Number(b.resetAt) || 0);
  if (Object.keys(tomb).length) out.deleted = { ...(b.deleted || {}), ...(a.deleted || {}), patients: tomb }; else delete out.deleted;
  if (resetAt) out.resetAt = resetAt; else delete out.resetAt;
  out.patients = out.patients.filter(p => !(p.id in tomb && tomb[p.id] >= (Number(p.updatedAt) || 0)) && !(resetAt && (Number(p.updatedAt) || 0) <= resetAt));
  if (resetAt) {
    out.nurseLog = out.nurseLog.filter(l => (Number(l.at) || 0) > resetAt);
    Object.keys(out.rx).forEach(k => { if ((Number(out.rx[k] && out.rx[k].updatedAt) || 0) <= resetAt) delete out.rx[k]; });
  }
  return out;
}

// =====================================================================
// MEDICINES: extraction, translation check, "Needs check"
// =====================================================================
const RX_MARKERS = ['tab', 'tablet', 'tabs', 'cap', 'capsule', 'syp', 'syrup', 'inj', 'injection', 'drops', 'oint', 'ointment'];
const SPEECH_MARKERS = ['goli', 'dawai', 'dawa', 'tablet', 'tab', 'syrup', 'syp'];
const MED_CANON = {};
KNOWN_MEDICINES.forEach(m => { MED_CANON[m.name] = m.name; m.aliases.forEach(a => { if (!MED_CANON[a.toLowerCase()]) MED_CANON[a.toLowerCase()] = m.name; }); });
function canonMed(tok) { return MED_CANON[tok] || null; }
function digitsToAscii(s) {
  return String(s).replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x0966))
    .replace(/[০-৯]/g, c => String(c.charCodeAt(0) - 0x09E6)).replace(/[౦-౯]/g, c => String(c.charCodeAt(0) - 0x0C66));
}
export function extractNumbers(text) { return (digitsToAscii(text).match(/\d+(?:\.\d+)?/g) || []).sort(); }
function candidateMeds(text) { // names that follow tab/syp/... markers, plus every known medicine
  const t = words(text), out = new Set();
  t.forEach((tok, i) => {
    const c = canonMed(tok); if (c) out.add(c);
    if (RX_MARKERS.indexOf(tok) >= 0 && t[i + 1] && /^[a-z]{3,}$/.test(t[i + 1]) && RX_MARKERS.indexOf(t[i + 1]) < 0) out.add(canonMed(t[i + 1]) || t[i + 1]);
  });
  return Array.from(out);
}
export function extractMedicines(text) { return candidateMeds(text).sort(); }
export function checkTranslation(original, translated) {
  const om = extractMedicines(original), tm = extractMedicines(translated);
  const missing = om.filter(m => tm.indexOf(m) < 0), added = tm.filter(m => om.indexOf(m) < 0);
  const on = extractNumbers(original), tn = extractNumbers(translated);
  const numbersOk = JSON.stringify(on) === JSON.stringify(tn);
  const ok = !missing.length && !added.length && numbersOk;
  return { ok, missing, added, numbersOk, reason: ok ? '' : (missing.length ? 'medicine dropped' : added.length ? 'medicine added' : 'numbers changed') };
}
// If the translation adds, drops or changes a medicine name or number, read the original.
export function chooseSpokenPrescription(original, translated) {
  if (!translated || !String(translated).trim()) return { text: original, usedOriginal: true, check: { ok: false, reason: 'no translation' } };
  const check = checkTranslation(original, translated);
  return check.ok ? { text: translated, usedOriginal: false, check } : { text: original, usedOriginal: true, check };
}
function editDistance(a, b) {
  const dp = []; for (let i = 0; i <= a.length; i++) { dp[i] = [i]; }
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
// Unknown / possibly misheard medicine names (shown as "Needs check" to the doctor).
export function medicineNeedsCheck(text) {
  const t = words(text), out = new Set();
  t.forEach((tok, i) => {
    if (RX_MARKERS.indexOf(tok) >= 0 && t[i + 1] && /^[a-z]{3,}$/.test(t[i + 1]) && RX_MARKERS.indexOf(t[i + 1]) < 0 && !canonMed(t[i + 1])) out.add(t[i + 1]);
    if (SPEECH_MARKERS.indexOf(t[i + 1]) >= 0 && /^[a-z]{5,}$/.test(tok) && !canonMed(tok) &&
      KNOWN_MEDICINES.some(m => m.name.length >= 5 && editDistance(m.name, tok) <= 3)) out.add(tok);
  });
  return Array.from(out);
}

// =====================================================================
// MEDICINE QUESTIONS: answer ONLY by quoting the prescription / explanation
// =====================================================================
const MED_REFS = ['dawai', 'dawa', 'dava', 'goli', 'gooli', 'tablet', 'tablets', 'tab', 'syrup', 'syp', 'medicine', 'medicines', 'capsule', 'yeh', 'ye', 'ise', 'isko', 'this', 'these', 'dose',
  'leni', 'lena', 'khani', 'khana', 'lun', 'औषध', 'दवा', 'दवाई', 'गोली', 'यह', 'ये', 'इसे', 'गोळी', 'ही', 'हे', 'మందు', 'మాత్ర', 'ఇది', 'ওষুধ', 'এটা'];
function frame(lang) { return STR[lang] || STR.hi; }
export function answerMedicineQuestion(question, rec, lang) {
  const F = frame(lang || 'hi');
  const raw = String(question || '').trim();
  const clauses = raw.split(/[?,;.।]+|\s(?:aur|and)\s/i).map(s => s.trim()).filter(Boolean);
  const answers = [], saved = [];
  const rxParts = String(rec.text || '').split(/\n|;|\.(?=\s|$)/).map(s => s.trim()).filter(Boolean);
  (clauses.length ? clauses : [raw]).forEach(c => {
    const t = words(c);
    const why = WHY_WORDS.some(w => phraseIn(t, w) >= 0), how = HOW_WORDS.some(w => phraseIn(t, w) >= 0);
    const meds = extractMedicines(rec.text || '');
    const mentioned = meds.filter(m => t.indexOf(m) >= 0);
    const about = t.some(w => MED_REFS.indexOf(w) >= 0) || mentioned.length > 0;
    if (about && why && rec.explanation && String(rec.explanation).trim()) answers.push(F.doctorSaid + ' ' + String(rec.explanation).trim());
    else if (about && how && rec.text && String(rec.text).trim()) {
      const part = mentioned.length ? rxParts.filter(p => mentioned.some(m => words(p).indexOf(m) >= 0)) : [];
      answers.push(F.doctorWrote + ' ' + (part.length ? part.join('. ') : String(rec.text).trim()));
    } else saved.push(c + '?');
  });
  const uniq = answers.filter((a, i) => answers.indexOf(a) === i);
  if (!uniq.length) return { kind: 'refer', text: F.askDoctor, saveForDoctor: saved.length ? saved : [raw], quotes: [] };
  const text = uniq.join('\n') + (saved.length ? '\n' + F.askDoctor : '');
  return { kind: saved.length ? 'mixed' : 'quote', text, saveForDoctor: saved, quotes: uniq };
}
export function canReleasePrescription(rec) {
  const missing = [];
  if (!rec || !String(rec.text || '').trim()) missing.push('text');
  if (!rec || !String(rec.explanation || '').trim()) missing.push('explanation');
  if (!rec || !rec.doctorConsent) missing.push('doctorConsent');
  if (!rec || !rec.patientConsent) missing.push('patientConsent');
  return { ok: missing.length === 0, missing };
}

// =====================================================================
// DOCTOR SETUP: add a question by voice, approve proposed
// =====================================================================
const TOPIC_ALIAS = { fever: 'Fever', bukhar: 'Fever', jwar: 'Fever', 'stomach pain': 'Stomach pain', 'pet dard': 'Stomach pain', 'pet mein dard': 'Stomach pain', stomach: 'Stomach pain', pet: 'Stomach pain', chest: 'Chest / breathing', 'chest pain': 'Chest / breathing', seena: 'Chest / breathing', seene: 'Chest / breathing', 'seene mein dard': 'Chest / breathing', dil: 'Chest / breathing', heart: 'Chest / breathing', saans: 'Chest / breathing', breathing: 'Chest / breathing' };
const ASK_RE = /^(.+?)\s+(?:mein|me|main|ke liye|ke saath|ke sath)\s+(.+?)\s+(?:bhi\s+)?(?:poochho|puchho|pucho|poochiye|puchiye|poochna|puchna|pooch|puch|ask)\s*$/;
const ASK_EN = /^(?:please\s+)?ask\s+(?:about\s+)?(.+?)\s+(?:in|for|under)\s+(.+?)\s*$/;
export function parseDoctorQuestion(utterance) {
  const t = cleanBase(utterance).replace(/[,.;!?।|:]/g, ' ').trim().replace(/\s+/g, ' ');
  let m = t.match(ASK_RE), topicRaw, subject;
  if (m) { topicRaw = m[1]; subject = m[2]; }
  else if ((m = t.match(ASK_EN))) { subject = m[1]; topicRaw = m[2]; }
  else return null;
  const topic = TOPIC_ALIAS[topicRaw] || topicRaw.replace(/\b\w/g, c => c.toUpperCase());
  const s = subject.replace(/^(kya|any)\s+/, '');
  const text = 'Any ' + s + '?';
  return { topic, subject: s, text, raw: utterance };
}
export function addQuestionToBank(bank, p) {
  const n = bank.filter(q => /^d\d+$/.test(q.id)).length + 1;
  const item = { id: 'd' + n, topic: p.topic, source: 'doctor', status: 'pending', text: p.text, kind: 'yesno' };
  let at = -1; bank.forEach((q, i) => { if (q.topic === p.topic) at = i; });
  const out = bank.slice(); out.splice(at < 0 ? out.length : at + 1, 0, item); return out;
}
export function confirmQuestion(bank, id) { return bank.map(q => q.id === id ? { ...q, status: 'approved' } : q); }
export function approveProposed(bank, id) { return bank.map(q => q.id === id && q.status === 'proposed' ? { ...q, status: 'approved' } : q); }
export function rejectProposed(bank, id) { return bank.filter(q => !(q.id === id && (q.status === 'proposed' || q.status === 'pending'))); }

// =====================================================================
// VIEWS: doctor queue + summary, nurse alerts
// =====================================================================
// Order is by token, always. waitingMin is for display only and is never used to sort.
export function buildDoctorQueue(patients, now, rx) {
  return (patients || []).filter(p => p.submitted).slice().sort((a, b) => a.token - b.token)
    .map(p => ({ id: p.id, token: p.token, flagged: !!(p.flags && p.flags.length), seen: !!p.seen, ageSex: ageSexLabel(p), age: ageLabel(p), sex: sexLabel(p), rxReleased: !!(rx && rx[String(p.token)] && canReleasePrescription(rx[String(p.token)]).ok), waitingMin: waitingMinutes(p.submittedAt, now) }));
}
function transcriptText(p) { return (p.transcript || []).map(t => (t && t.text != null ? t.text : t)).join('\n'); }
const CHIPS = { denied: 'Denied', dont_know: "Don't know", not_asked: 'Not asked', none: 'None' }; // a plain answer (said) needs no label
export function buildSummary(patient, bank) {
  const tx = transcriptText(patient), answers = patient.answers || {}, plan = patient.plan || [];
  const planIds = new Set(plan.map(p => p.id)), inc = patient.incorrect || {};
  const mk = (key, question, a, extra, qtext) => {
    const status = a ? a.status : 'not_asked';
    const quote = a && a.quote ? a.quote : '';
    const quoteOk = quote ? verifyQuote(quote, tx) : null;
    const medCheck = quote ? medicineNeedsCheck(quote).length > 0 : false;
    const needsCheck = (quote && !quoteOk) || medCheck || false;
    const isOpen = extra && extra.source === 'open'; // the open question is shown as said, never trimmed
    const cleaned = status === 'none' ? 'none' : !quote ? '' : isOpen ? quote.replace(/[\s.,;!?।]+$/, '') : answerLine(cleanAnswer(qtext, quote, patient.lang || 'hi'), 'en');
    return { key, question, status, chip: CHIPS[status] || '', answer: quote, quote, quoteOk, cleaned, needsCheck, badge: needsCheck ? 'Needs check' : '', incorrect: !!inc[key], ...extra };
  };
  const lines = [];
  (bank || []).forEach(q => {
    if (answers[q.id] || planIds.has(q.id)) lines.push(mk(q.id, baseText(q), answers[q.id], { source: 'bank', aiTag: '' }, questionText(q, patient.lang || 'hi', patient.who)));
  });
  plan.filter(p => p.source === 'open').forEach(p => lines.push(mk(p.id, OPEN_ROW_LABEL, answers[p.id], { source: 'open', aiTag: '' }, questionText(p, patient.lang || 'hi', patient.who)))); // the open question: its own row, exact quote
  plan.filter(p => p.tag === 'AI-suggested' || p.source === 'ai').forEach(p => lines.push(mk(p.id, typeof p.text === 'string' ? p.text : baseText(p), answers[p.id], { source: 'ai', aiTag: 'not from your list' }, typeof p.text === 'string' ? p.text : questionText(p, patient.lang || 'hi', patient.who))));
  const gaps = { notAsked: lines.filter(l => l.status === 'not_asked').map(l => l.key), dontKnow: lines.filter(l => l.status === 'dont_know').map(l => l.key),
    needsCheck: lines.filter(l => l.needsCheck).map(l => l.key) };
  return { token: patient.token, ageSex: ageSexLabel(patient), age: ageLabel(patient), sex: sexLabel(patient), asked: (patient.savedForDoctor || []).slice(), complaints: (patient.complaints || []).slice(), gaps, lines };
}
export function markLineIncorrect(patient, key) {
  const inc = { ...(patient.incorrect || {}) };
  if (inc[key]) delete inc[key]; else inc[key] = true;
  return { ...patient, incorrect: inc };
}
export function consistencyNote(patient, flag) {
  let affirm = 0, denied = 0, unsure = 0;
  (patient.transcript || []).forEach(t => {
    detectRedFlags(t && t.text != null ? t.text : t).hits.filter(h => h.phraseId === flag.phraseId).forEach(h => {
      if (h.unsure) unsure++; else if (h.negated) denied++; else affirm++;
    });
  });
  if (denied && (affirm || unsure)) return 'Another statement denies this symptom - please check with the patient.';
  if (unsure && !affirm) return 'Patient was unsure - treat as possible.';
  if (affirm >= 2) return 'Repeated in ' + affirm + ' statements.';
  return 'Mentioned once; no other statement about it.';
}
export function buildNurseAlerts(patients, log, now) {
  const handled = new Set((log || []).map(l => l.patientId));
  return (patients || []).filter(p => p.flags && p.flags.length && !handled.has(p.id)).slice().sort((a, b) => a.token - b.token)
    .map(p => {
      const matched = p.flags.map(f => f.label).filter((l, i, a) => l && a.indexOf(l) === i);
      return { patientId: p.id, token: p.token, quote: p.flags[0].quote, quotes: p.flags.map(f => f.quote), label: p.flags[0].label,
        matched, matchedText: matched.length ? 'Matched: ' + matched.join(' + ') : '',
        unsure: p.flags.every(f => !!f.unsure), // every hit came through an unsure marker: still alerts, only tagged
        ageSex: ageSexLabel(p), age: ageLabel(p), sex: sexLabel(p), waitingMin: waitingMinutes(p.submittedAt, now),
        consistencyNote: consistencyNote(p, p.flags[0]), actions: NURSE_ACTIONS.slice(), actionInfo: NURSE_ACTIONS.map(id => ({ id, ...NURSE_ACTION_INFO[id] })) };
    });
}
export function recordNurseAction(log, entry) {
  if (NURSE_ACTIONS.indexOf(entry.action) < 0) throw new Error('unknown nurse action: ' + entry.action);
  return (log || []).concat([{ ...entry, at: entry.at != null ? entry.at : Date.now() }]);
}

// =====================================================================
// WISPR FLOW (REST): WAV encoding, request builder, response parser
// =====================================================================
export const WISPR_PATH = '/wispr/api/v1/dash/api';
export const WISPR_LANGS = ['hi', 'mr', 'te', 'bn', 'en'];
export function downsampleBuffer(buf, inRate, outRate) {
  if (!outRate || outRate >= inRate) return buf;
  const ratio = inRate / outRate, n = Math.floor(buf.length / ratio), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { // average the source samples that fall in each output slot
    const a = Math.floor(i * ratio), b = Math.min(buf.length, Math.floor((i + 1) * ratio));
    let sum = 0; for (let j = a; j < b; j++) sum += buf[j];
    out[i] = b > a ? sum / (b - a) : 0;
  }
  return out;
}
export function encodeWav(samples, sampleRate) {
  const n = samples.length, out = new Uint8Array(44 + n * 2), dv = new DataView(out.buffer);
  const tag = (o, t) => { for (let i = 0; i < 4; i++) out[o + i] = t.charCodeAt(i); };
  tag(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); tag(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, samples[i])); dv.setInt16(44 + i * 2, x < 0 ? Math.round(x * 32768) : Math.round(x * 32767), true); }
  return out;
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2], n = (a << 16) | ((b || 0) << 8) | (c || 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return s;
}
// The API key is added by the caller as an Authorization header; it is never part of this object.
export function buildWisprRequest(audioB64, lang) {
  return { url: WISPR_PATH, method: 'POST', body: { audio: audioB64, language: [WISPR_LANGS.indexOf(lang) >= 0 ? lang : 'hi'] } };
}
export function parseWisprResponse(raw) {
  let j = raw;
  if (typeof raw === 'string') { try { j = JSON.parse(raw); } catch (e) { j = null; } }
  if (!j || typeof j !== 'object') return { ok: false, text: '', detectedLang: null, error: 'bad response' };
  if (j.detail && !j.text) return { ok: false, text: '', detectedLang: null, error: typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail) };
  const text = typeof j.text === 'string' ? j.text.trim() : '';
  if (!text) return { ok: false, text: '', detectedLang: null, error: 'empty transcript' };
  return { ok: true, text, detectedLang: typeof j.detected_language === 'string' ? j.detected_language.toLowerCase().slice(0, 2) : null };
}

// =====================================================================
// SPEECH / ANSWER INTERPRETATION + ERROR HANDLING DECISIONS
// =====================================================================
export function classifyTranscript(r) {
  const text = String((r && r.text) || '').trim();
  if (!text) return 'silence';
  if (r.multipleSpeakers) return 'noise';
  if (!/[\p{L}\p{N}]/u.test(text)) return 'noise';
  if (r.confidence != null && r.confidence < ERROR_POLICY.minConfidence) return 'low_confidence';
  return 'ok';
}
export function nextAfterFailedTry(failCount) {
  return failCount >= ERROR_POLICY.maxFailedTries ? { action: 'show_textbox' } : { action: 'retry', promptKey: 'retry' };
}
export function handleNoAnswer(count) { return count < ERROR_POLICY.noAnswerReasks ? { action: 'reask' } : { action: 'mark_not_asked' }; }
export function chooseSttEngine(o) {
  if (o.wisprConfigured && (o.wisprFailures || 0) < ERROR_POLICY.wisprMaxFailures) return 'wispr';
  if (o.webSpeechAvailable && (o.webSpeechFailures || 0) < ERROR_POLICY.maxFailedTries) return 'webspeech';
  return 'typing';
}
export function shouldRetry(kind, attempts) {
  const max = kind === 'wispr' ? ERROR_POLICY.wisprRetries : kind === 'llm' ? ERROR_POLICY.llmRetries : 0;
  return attempts < max;
}
export function timeoutFor(kind) { return kind === 'wispr' ? ERROR_POLICY.wisprTimeoutMs : kind === 'llm' ? ERROR_POLICY.llmTimeoutMs : ERROR_POLICY.silenceTimeoutMs; }

export function detectLanguage(text) {
  const s = String(text || '');
  for (const sl of SCRIPT_LANG) if (sl.re.test(s)) return { lang: sl.lang, confidence: 1, score: 3 };
  const t = words(s), score = {};
  let total = 0;
  Object.keys(LANG_MARKERS).forEach(l => { score[l] = t.filter(w => LANG_MARKERS[l].indexOf(w) >= 0).length; total += score[l]; });
  let best = null; Object.keys(score).forEach(l => { if (score[l] > 0 && (!best || score[l] > score[best])) best = l; });
  if (!best) return { lang: null, confidence: 0, score: 0 };
  return { lang: best, confidence: score[best] / total, score: score[best] };
}
function langObj(code) { return LANGS.find(l => l.code === code); }
export function languageMismatchPrompt(chosen, detected) {
  const d = langObj(detected), L = (chosen === 'hi' || chosen === 'en') ? d.name : d.native;
  return fmt(frame(chosen).mismatch, { L });
}
export function isLanguageMismatch(chosen, text) {
  const d = detectLanguage(text);
  if (!d.lang || d.lang === chosen || d.lang === 'en') return null;
  return d.confidence >= 0.8 && d.score >= 2 || (d.confidence === 1 && d.score >= 3) ? d.lang : null;
}
const languageCards = () => LANGS.map(l => ({ id: l.code, labels: [l.name, l.native], synonyms: l.aliases.concat(LANG_SYNONYMS[l.code] || []) }));
export function parseLanguageChoice(text) {
  const m = matchCard(text, languageCards());
  if (m) return m.id;
  const t = String(text || '').toLowerCase(); // "hindimein", "हिंदीमें": the name inside a longer word
  const l = LANGS.find(x => x.aliases.some(a => t.indexOf(a.toLowerCase()) >= 0));
  return l ? l.code : null;
}
// No card matched but they just started talking: pick the language they are speaking (needs real evidence, not one common word).
export function languageFromSpeech(text) { const d = detectLanguage(text); return d.lang && d.score >= 2 ? d.lang : null; }
const whoCards = () => [{ id: 'family', labels: LANGS.map(l => (STR[l.code] || {}).whoFamily), synonyms: WHO_SYNONYMS.family }, { id: 'self', labels: LANGS.map(l => (STR[l.code] || {}).whoSelf), synonyms: WHO_SYNONYMS.self }]; // family first: "main papa ke liye bol raha hoon" is family
export function parseWho(text, lang) { const m = matchCard(text, whoCards(), lang); return m ? m.id : null; }
let YN_CARDS = null;
const yesNoCards = () => YN_CARDS || (YN_CARDS = [
  { id: 'yes', labels: Object.keys(YNK).map(k => YNK[k][0]), synonyms: YES_WORDS, noTokens: true },
  { id: 'no', labels: Object.keys(YNK).map(k => YNK[k][1]), synonyms: NO_WORDS.concat(['nai', 'nahee']), noTokens: true },
  { id: 'dont_know', labels: Object.keys(YNK).map(k => YNK[k][2]), synonyms: DONT_KNOW, noTokens: true }]);
export function interpretAnswer(text) {
  const t = words(text);
  if (hasPhrase(text, NOT_UNDERSTOOD)) return { kind: 'not_understood' };
  if (hasPhrase(text, DIAGNOSIS_REQUESTS)) return { kind: 'diagnosis_request' };
  if (hasPhrase(text, DONT_KNOW)) return { kind: 'dont_know' };
  if (t.length <= 2 && t.length > 0 && NO_WORDS.indexOf(t[0]) >= 0) return { kind: 'denied' };
  if (t.length > 0 && t.length <= 3) { // a short reply is a card press said aloud: tolerate mishearing ("nahin", "pata nahee")
    const dk = matchCard(text, yesNoCards().slice(2)); // "pata nahee" is a don't-know, not a no
    if (dk) return { kind: 'dont_know' };
    const m = matchCard(text, yesNoCards().slice(0, 2));
    if (m && !m.ambiguous && m.id === 'no' && t.length <= 2) return { kind: 'denied' };
  }
  return { kind: 'said' };
}
// ---- Natural-speech helpers: a noise-only utterance is not an answer; a choice is matched by synonyms, never by the button's exact words. ----
export function isNoiseOnly(text) { const t = words(text); return t.length > 0 && t.every(w => NOISE_WORDS.indexOf(w) >= 0); }
// Which option of a choice question did the patient name? Returns the option id or null (then the words are still accepted as said).
export function matchChoice(question, text) {
  const opts = (question && question.options) || [];
  if (!opts.length) return null;
  const syn = (CHOICE_SYNONYMS[question.id] || {});
  const m = matchCard(text, opts.map(o => ({ id: o.id, labels: o.label, synonyms: syn[o.id] || [] })));
  return m && !m.ambiguous ? m.id : null;
}
const YES_EXTRA = ['sab', 'sabhi', 'correct', 'right', 'perfect', 'done', 'sure', 'pakka', 'ekdum', 'bhej', 'bhejo', 'submit', 'kar', 'karo', 'kijiye', 'dijiye', 'send', 'सब'];
const NO_EXTRA = ['na', 'mat', 'dont', 'galat', 'ghalat', 'wrong', 'incorrect', 'gadbad', 'नका', 'వద్దు'];
// 'yes' | 'no' | null for a natural reply ("haan theek hai", "sab sahi", "nahi galat hai"). Any negation wins.
export function yesNoIntent(text, extraYes, extraNo) {
  const t = words(text);
  if (t.some(w => NO_WORDS.indexOf(w) >= 0 || NO_EXTRA.indexOf(w) >= 0 || (extraNo || []).indexOf(w) >= 0)) return 'no';
  if (t.some(w => YES_WORDS.indexOf(w) >= 0 || YES_EXTRA.indexOf(w) >= 0 || (extraYes || []).indexOf(w) >= 0)) return 'yes';
  return null;
}
export function interpretReadbackReply(text) {
  const t = words(text);
  if (!t.length) return { kind: 'unclear' };
  const neutral = w => NEUTRAL_WORDS.indexOf(w) >= 0, yes = w => YES_WORDS.indexOf(w) >= 0 || YES_EXTRA.indexOf(w) >= 0, wrong = w => WRONG_WORDS.indexOf(w) >= 0;
  if (t.some(wrong) && t.length <= 6) return { kind: 'deny' }; // "galat hai", "nahi galat hai"
  if (t.every(w => yes(w) || neutral(w)) && t.some(yes)) return { kind: 'confirm' }; // "haan theek hai", "sab sahi", "bilkul"
  if (YES_WORDS.indexOf(t[0]) >= 0 && t.length <= 3 && !t.some(w => NO_WORDS.indexOf(w) >= 0)) return { kind: 'confirm' };
  if (yes(t[0]) && t.length <= 4 && t.slice(1).some(w => NO_WORDS.indexOf(w) >= 0) && t.slice(1).every(w => NO_WORDS.indexOf(w) >= 0 || neutral(w))) return { kind: 'deny' }; // "theek nahi hai"
  if (NO_WORDS.indexOf(t[0]) >= 0) {
    const rest = String(text).replace(/^\s*[\p{L}\p{M}]+[\s,.;:!\-।]*/u, '').trim();
    if (!rest || words(rest).every(w => neutral(w) || yes(w) || NO_WORDS.indexOf(w) >= 0)) return { kind: 'deny' }; // "nahi", "nahi theek hai"
    return { kind: 'correct', replacement: rest };
  }
  const m = t.length <= 5 ? matchCard(text, readbackCards()) : null; // "Badlo", "होय, बरोबर आहे", "sahee hai": the key's own words, or close to them
  if (m && !m.ambiguous) return { kind: m.id === 'confirm' ? 'confirm' : 'deny' };
  return { kind: 'unclear' };
}
const readbackCards = () => [
  { id: 'confirm', labels: LANGS.map(l => (STR[l.code] || {}).rbConfirm), synonyms: READBACK_SYNONYMS.confirm },
  { id: 'change', labels: LANGS.map(l => (STR[l.code] || {}).rbChange), synonyms: READBACK_SYNONYMS.change }];
const submitCards = () => [
  { id: 'submit', labels: LANGS.map(l => (STR[l.code] || {}).submit), synonyms: SUBMIT_SYNONYMS.submit },
  { id: 'dont', labels: LANGS.map(l => (STR[l.code] || {}).dontSubmit), synonyms: SUBMIT_SYNONYMS.dont }];
const eraseCards = () => [
  { id: 'yes', labels: Object.keys(YNK).map(k => YNK[k][0]), synonyms: ERASE_SYNONYMS.yes, noTokens: true },
  { id: 'no', labels: Object.keys(YNK).map(k => YNK[k][1]), synonyms: ERASE_SYNONYMS.no, noTokens: true }];
// The submit and erase keys, spoken. Any "no" signal wins, so a half-heard answer never sends or deletes anything.
function cardIntent(text, cards, yesId, extraYes, extraNo) {
  const v = yesNoIntent(text, extraYes, extraNo);
  if (v === 'no') return 'no';
  const m = matchCard(text, cards);
  const c = m && !m.ambiguous ? (m.id === yesId ? 'yes' : 'no') : null;
  return c === 'no' ? 'no' : v || c;
}
export const submitIntent = text => cardIntent(text, submitCards(), 'submit', ['bhejo'], ['delete']);
export const eraseIntent = text => cardIntent(text, eraseCards(), 'yes', ['delete', 'mita', 'mitao', 'mita do'], []);
// Rows of the read-back are keys too: saying a row's label picks it.
export function matchRow(text, entries, lang) {
  const m = matchCard(text, (entries || []).map(e => ({ id: e.key, labels: [e.label], noTokens: true })), lang);
  return m && !m.ambiguous ? m.id : null;
}
// ---- Clean answers: the patient's own words, minus yes/no/filler/repeats/words already in the question. Never adds a word. ----
export function questionLabel(q, lang, who) {
  const l = q && q.label && typeof q.label === 'object' ? q.label[lang] : '';
  return l || questionText(q, lang, who);
}
const KEEP_YES = ['ho', 'sahi', 'सही']; // too ambiguous mid-sentence to drop
export function cleanAnswer(question, answerText, lang) {
  const qtext = typeof question === 'string' ? question : questionText(question, lang || 'hi', 'self');
  const sk = n => n.replace(/(.)\1+/g, '$1'); // khaane = khane: spelling varies in Roman Hindi
  const qset = new Set(words(qtext.replace(/\{S\}/g, ' ')).map(sk));
  const toks = (String(answerText == null ? '' : answerText).normalize('NFC').match(/[\p{L}\p{M}\p{N}'’]+(?:\.\p{N}+)?/gu) || [])
    .map(w => ({ w, n: w.toLowerCase().replace(/['’]/g, '') }));
  let cur = toks.filter((t, i) => i === 0 || t.n !== toks[i - 1].n); // immediate repeats
  let dk = interpretAnswer(answerText).kind === 'dont_know';
  DONT_KNOW.forEach(p => {
    const n = p.split(' ').length; let i;
    while ((i = phraseIn(cur.map(t => t.n), p)) >= 0) { cur = cur.slice(0, i).concat(cur.slice(i + n)); dk = true; }
  });
  const fill = n => FILLER_ANSWER.indexOf(n) >= 0, yes = n => YES_WORDS.indexOf(n) >= 0, no = n => NO_WORDS.indexOf(n) >= 0;
  let status = dk ? 'dont_know' : 'said';
  if (!dk) {
    const lead = cur.find(t => !fill(t.n) || (yes(t.n) && KEEP_YES.indexOf(t.n) < 0));
    if (lead && yes(lead.n) && KEEP_YES.indexOf(lead.n) < 0) status = 'yes'; else if (lead && no(lead.n)) status = 'no';
    else { const last = cur.slice().reverse().find(t => !fill(t.n) || yes(t.n)); if (last && yes(last.n) && KEEP_YES.indexOf(last.n) < 0) status = 'yes'; }
  }
  let leading = true; let kept = [];
  cur.forEach(t => {
    if (fill(t.n) || (yes(t.n) && KEEP_YES.indexOf(t.n) < 0)) return;
    if (no(t.n) && leading) return;
    leading = false;
    kept.push(t);
  });
  // Drop words echoed from the question only at the edges ("raat ko thand lagti hai" -> "raat ko"), never inside ("Brufen li thi").
  const whole = kept.slice();
  while (kept.length && qset.has(sk(kept[0].n))) kept.shift();
  while (kept.length && qset.has(sk(kept[kept.length - 1].n))) kept.pop();
  if (!kept.length && status === 'said') kept = whole; // the answer is the question's own words (e.g. picking "kabhi aata kabhi jaata"): keep them
  if (status === 'said' && kept.length && kept.every(t => no(t.n))) return { status: 'no', detail: '' };
  return { status, detail: kept.map(t => t.w).join(' ') };
}
export function answerLine(clean, lang) {
  const y = YNK[lang] || YNK.hi, st = clean.status === 'yes' ? y[0] : clean.status === 'no' ? y[1] : clean.status === 'dont_know' ? y[2] : '';
  return st && clean.detail ? st + ', ' + clean.detail : st || clean.detail || '';
}
// One read-back row: { key, label, line, skipped }. The complaint is shown as said; other rows are cleaned (falls back to the exact words).
export function readbackRows(entries, lang) {
  return (entries || []).map(e => {
    if (e.status === 'not_asked' || (!e.quote && !e.complaint)) return { key: e.key, label: e.label, line: '', skipped: true };
    const line = e.complaint ? e.quote : e.status === 'none' ? frame(lang).none : e.asSaid ? e.quote : (answerLine(cleanAnswer(e.qtext || '', e.quote, lang), lang) || e.quote);
    return { key: e.key, label: e.label, line, skipped: false };
  });
}
export function buildReadback(entries, lang, who) {
  const F = frame(lang), rows = readbackRows(entries, lang).filter(r => !r.skipped);
  if (!rows.length) return '';
  return (who === 'family' ? F.readbackFamily : F.readbackSelf) + ' ' + rows.map(r => r.label + ', ' + r.line + '.').join(' ') + ' ' + F.readbackAsk;
}

// =====================================================================
// PATIENT FLOW (pure reducer). Effects are executed by the UI.
// =====================================================================
const DURATION_WORDS = ['din', 'dino', 'hafte', 'hafta', 'mahine', 'mahina', 'ghante', 'ghanta', 'saal', 'day', 'days', 'week', 'weeks', 'month', 'months', 'hour', 'hours', 'year', 'दिन', 'आठवडे', 'महिने', 'दिवस'];
const STOP = ['se', 'ko', 'ka', 'ki', 'ke', 'hai', 'ho', 'the', 'a', 'is', 'and'];

export function initPatientState(o) {
  return { id: o.id, token: null, step: 'language', lang: null, who: null, transcript: [], complaintText: [], complaints: [], answers: {}, plan: [], idx: 0,
    failCount: 0, noAnswerCount: 0, textbox: false, topics: [], flags: [], pending: null, langDismissed: false, savedForDoctor: [], submitted: false, incorrect: {}, readbackEntries: [],
    age: null, sex: null, submittedAt: null, reaskKey: null, phase: 'idle', optFails: 0, waitTap: false };
}
export function stepListens(st) { return ['language', 'who', 'age', 'sex', 'complaint', 'questions', 'readback', 'pickrow', 'reask', 'submit', 'confirm_delete'].indexOf(st.step) >= 0; }
const TILE_STEPS = ['language', 'who', 'age', 'sex']; // answered by tapping a tile: a text box is never offered here
const say = (st, key, vars) => fmt((STR[st.lang || 'hi'] || STR.hi)[key], vars);
const sp = (text, extra) => ({ type: 'speak', text, ...(extra || {}) });
const note = (text, kind) => sp(text, { kind, note: true }); // a transient line: shown under the current question, never in place of it
function complaintPrompt(st) { return say(st, st.who === 'family' ? 'complaintFamily' : 'complaintSelf'); }
function askQ(st, fx, q, simpler, extra) {
  if (simpler) fx.push(sp(simplerQuestion(q, st.lang, st.who), { kind: 'question', qid: q.id, simpler: true, ...(extra || {}) }));
  else fx.push(sp(questionText(q, st.lang, st.who), { kind: 'question', qid: q.id, tag: q.tag, ...(extra || {}) }));
}
function askCurrent(st, fx, simpler) { askQ(st, fx, st.plan[st.idx], simpler, { progress: { current: st.idx + 1, total: st.plan.length } }); }
const findQuestion = (st, bank, key) => st.plan.find(p => p.id === key) || (bank || []).find(q => q.id === key);
function toAge(st, fx) { st.step = 'age'; st.optFails = 0; st.waitTap = false; fx.push(sp(say(st, 'agePrompt'), { kind: 'age' })); }
function toSex(st, fx) { st.step = 'sex'; st.optFails = 0; st.waitTap = false; fx.push(sp(say(st, 'sexPrompt'), { kind: 'sex' })); }
function toComplaint(st, fx) { st.step = 'complaint'; fx.push(sp(complaintPrompt(st), { kind: 'complaint' })); }
function readbackEntries(st, bank) {
  const e = [], who = st.who, lang = st.lang;
  if (st.complaintText.length) e.push({ key: 'complaint', label: say(st, 'complaintLabel'), quote: st.complaintText[0], complaint: true });
  const add = q => {
    const a = st.answers[q.id];
    if (!a) return;
    if (a.status === 'not_asked' || !a.quote) { e.push({ key: q.id, label: questionLabel(q, lang, who), qtext: questionText(q, lang, who), status: 'not_asked' }); return; }
    e.push({ key: q.id, label: questionLabel(q, lang, who), qtext: questionText(q, lang, who), quote: a.quote, status: a.status, ...(q.source === 'open' ? { asSaid: true } : {}) });
  };
  (bank || []).forEach(add);
  st.plan.filter(p => p.source === 'ai' || p.source === 'open').forEach(add);
  return e;
}
function readbackFx(st) {
  const F = STR[st.lang || 'hi'] || STR.hi;
  return sp(buildReadback(st.readbackEntries, st.lang, st.who), { kind: 'readback', header: st.who === 'family' ? F.readbackFamily : F.readbackSelf, ask: F.readbackAsk, rows: readbackRows(st.readbackEntries, st.lang) });
}
function toReadback(st, fx, ctx) {
  st.readbackEntries = readbackEntries(st, ctx.bank);
  if (!st.readbackEntries.some(x => x.quote)) { st.step = 'submit'; fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' })); return; }
  st.step = 'readback'; st.textbox = false;
  if (st.who === 'family') fx.push(sp(say(st, 'familyCue'), { kind: 'familycue' }));
  fx.push(readbackFx(st));
}
function startQuestions(st, fx, ctx) {
  st.idx = 0; st.noAnswerCount = 0; st.textbox = false;
  if (!st.plan.length) { toReadback(st, fx, ctx); return; }
  st.step = 'questions';
  fx.push(sp(say(st, 'questionsLeft', { n: st.plan.length }), { kind: 'count', n: st.plan.length })); // said once, at the first question
  askCurrent(st, fx);
}
function nextQuestion(st, fx, ctx) {
  st.idx++; st.noAnswerCount = 0; st.textbox = false;
  if (st.idx >= st.plan.length) toReadback(st, fx, ctx); else askCurrent(st, fx);
}
// Age and sex are optional and never time out: one hint, then silence until a tap ("Bolna hai" listens again).
function optMiss(st, fx) {
  st.optFails++;
  if (st.optFails === 1) fx.push(note(say(st, st.step === 'age' ? 'ageHint' : 'sexHint'), 'hint'));
  else st.waitTap = true;
}
function failTry(st, fx) {
  if (st.step === 'age' || st.step === 'sex') { optMiss(st, fx); return; }
  st.failCount++;
  if (TILE_STEPS.indexOf(st.step) >= 0) { // tiles are on screen: just ask again, never a text box
    if (st.step === 'language') fx.push(sp(STR.hi.langPrompt, { kind: 'language' })); else fx.push(note(say(st, 'retry'), 'retry'));
    return;
  }
  const r = nextAfterFailedTry(st.failCount);
  if (r.action === 'show_textbox') { st.textbox = true; fx.push({ type: 'show_textbox' }); fx.push(note(say(st, 'retry2'), 'retry2')); } // 2nd failure: different line, points at the buttons
  else fx.push(note(say(st, 'retry'), 'retry'));
}
function backToReadback(st, fx, ctx) { st.step = 'readback'; st.reaskKey = null; st.readbackEntries = readbackEntries(st, ctx.bank); fx.push(readbackFx(st)); }
function confirmDelete(st, fx) { st.step = 'confirm_delete'; fx.push(sp(say(st, 'eraseConfirm'), { kind: 'eraseConfirm' })); }
const toSubmit = (st, fx) => { st.step = 'submit'; fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' })); };
function pickCorrectionTarget(entries, replacement) {
  const rt = words(replacement).filter(w => STOP.indexOf(w) < 0), dur = rt.some(w => DURATION_WORDS.indexOf(w) >= 0);
  let best = null, bs = 0;
  entries.filter(e => e.quote).sort((a, b) => (a.complaint ? 1 : 0) - (b.complaint ? 1 : 0)).forEach(e => { // the complaint only wins on a strictly better match
    const et = words(e.quote);
    let s = rt.filter(w => et.indexOf(w) >= 0).length;
    if (dur && et.some(w => DURATION_WORDS.indexOf(w) >= 0)) s += 2;
    if (s > bs) { bs = s; best = e; }
  });
  return best;
}
// "nahi", "bas", "kuch nahi" at the open question mean there is nothing else: the row shows "none" (the quote is still kept).
export function isNoneAnswer(text) {
  const t = words(text);
  return t.length > 0 && t.every(w => NONE_WORDS.indexOf(w) >= 0 || NEUTRAL_WORDS.indexOf(w) >= 0) && t.some(w => NONE_WORDS.indexOf(w) >= 0 && w !== 'aur' && w !== 'koi' && w !== 'kuch' && w !== 'hi');
}
function answerStatus(q, text, it) {
  if (q && q.source === 'open' && isNoneAnswer(text)) return 'none';
  return it.kind === 'dont_know' ? 'dont_know' : it.kind === 'denied' && !(q && q.source === 'open') ? 'denied' : 'said';
}
const atOpenQuestion = st => (st.step === 'questions' && st.plan[st.idx] && st.plan[st.idx].source === 'open') || (st.step === 'reask' && st.reaskKey === OPEN_QUESTION.id);
function startReask(st, fx, ctx, key) { // one read-back row is asked again (a tap on the row, or its label spoken)
  const q = key === 'complaint' ? null : findQuestion(st, ctx.bank, key);
  if (key !== 'complaint' && !q) return false;
  st.step = 'reask'; st.reaskKey = key; st.noAnswerCount = 0;
  if (!q) fx.push(sp(complaintPrompt(st), { kind: 'complaint', reask: true })); else askQ(st, fx, q, false, { reask: true });
  return true;
}
function handleContent(st, fx, text, ctx) {
  const it = interpretAnswer(text);
  if (st.step === 'language') {
    const l = parseLanguageChoice(text) || languageFromSpeech(text); // a name on a card, or they simply started talking in a language
    if (l) { st.lang = l; st.step = 'who'; fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' })); }
    else fx.push(sp(STR.hi.langPrompt, { kind: 'language' }));
    return;
  }
  if (st.step === 'who') {
    const who = parseWho(text, st.lang);
    if (who) { st.who = who; toAge(st, fx); }
    else fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' }));
    return;
  }
  if (st.step === 'age') {
    const b = parseAgeBand(text);
    if (b === undefined) optMiss(st, fx); else { st.age = b; toSex(st, fx); }
    return;
  }
  if (st.step === 'sex') {
    const x = parseSex(text);
    if (x === undefined) optMiss(st, fx); else { st.sex = x; toComplaint(st, fx); }
    return;
  }
  if (st.step === 'complaint') {
    if (it.kind === 'not_understood') { fx.push(sp(say(st, 'simplerLead') + ' ' + complaintPrompt(st), { kind: 'complaint', simpler: true })); return; }
    if (it.kind === 'diagnosis_request') { st.savedForDoctor.push(text); fx.push(note(say(st, 'deflect'), 'deflect')); fx.push(sp(complaintPrompt(st), { kind: 'complaint' })); return; }
    st.complaintText.push(text); st.step = 'thinking';
    st.topics = detectTopics(st.complaintText, ctx.bank); // only these topics' questions are asked (the LLM is shown only them)
    fx.push({ type: 'llm', request: buildLlmRequest({ patientId: st.id, transcript: st.transcript.map(t => t.text).join('\n'), bank: topicPool(ctx.bank, st.topics), lang: st.lang }) });
    return;
  }
  if (st.step === 'questions') {
    const q = st.plan[st.idx];
    if (it.kind === 'not_understood') { askCurrent(st, fx, true); return; }
    if (it.kind === 'diagnosis_request') { st.savedForDoctor.push(text); fx.push(note(say(st, 'deflect'), 'deflect')); askCurrent(st, fx); return; }
    const choice = questionKind(q) === 'choice' ? matchChoice(q, text) : null; // no match is fine: the words are kept as said
    st.answers[q.id] = { status: answerStatus(q, text, it), text, quote: text, quoteOk: true, tag: q.tag, source: 'ask', ...(choice ? { choice } : {}) };
    nextQuestion(st, fx, ctx); return;
  }
  if (st.step === 'reask') { // one row is being asked again after "Badlo" + a tap
    if (it.kind === 'not_understood' && st.reaskKey !== 'complaint') { askQ(st, fx, findQuestion(st, ctx.bank, st.reaskKey), true, { reask: true }); return; }
    if (it.kind === 'diagnosis_request') { st.savedForDoctor.push(text); fx.push(note(say(st, 'deflect'), 'deflect')); backToReadback(st, fx, ctx); return; }
    if (st.reaskKey === 'complaint') st.complaintText[0] = text;
    else {
      const q = findQuestion(st, ctx.bank, st.reaskKey);
      st.answers[q.id] = { status: answerStatus(q, text, it), text, quote: text, quoteOk: true, tag: q.tag, source: 'correction' };
    }
    backToReadback(st, fx, ctx); return;
  }
  if (st.step === 'readback' || st.step === 'pickrow') {
    if (st.step === 'pickrow') { const key = matchRow(text, st.readbackEntries, st.lang); if (key && startReask(st, fx, ctx, key)) return; } // the row's own label, spoken
    const r = interpretReadbackReply(text);
    if (r.kind === 'confirm') { toSubmit(st, fx); return; }
    if (r.kind === 'deny' && st.step === 'readback') { st.step = 'pickrow'; fx.push(sp(say(st, 'pickRow'), { kind: 'pickrow', rows: readbackRows(st.readbackEntries, st.lang) })); return; }
    if (r.kind === 'correct') {
      const target = pickCorrectionTarget(st.readbackEntries, r.replacement);
      if (target) {
        if (target.key === 'complaint') st.complaintText[0] = r.replacement;
        else st.answers[target.key] = { ...(st.answers[target.key] || {}), status: 'said', text: r.replacement, quote: r.replacement, quoteOk: true, source: 'correction' };
        st.readbackEntries = st.readbackEntries.map(e => e === target ? { ...e, quote: r.replacement, status: 'said' } : e);
      }
    }
    if (st.step === 'pickrow' && r.kind !== 'correct') fx.push(sp(say(st, 'pickRow'), { kind: 'pickrow' })); else { st.step = 'readback'; fx.push(readbackFx(st)); }
    return;
  }
  if (st.step === 'submit') {
    const v = submitIntent(text);
    if (v === 'no') return confirmDelete(st, fx); // a spoken "nahi" never deletes by itself
    if (v === 'yes') return finish(st, fx, 'SUBMIT', ctx);
    fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' }));
    return;
  }
  if (st.step === 'confirm_delete') {
    const v = eraseIntent(text);
    if (v === 'no') return toSubmit(st, fx);
    if (v === 'yes') return finish(st, fx, 'DISCARD', ctx);
    fx.push(sp(say(st, 'eraseConfirm'), { kind: 'eraseConfirm' }));
  }
}
function finish(st, fx, kind, ctx) {
  if (kind === 'SUBMIT') {
    if (!st.token) st.token = ctx && ctx.allocToken ? ctx.allocToken() : (ctx && ctx.nextToken) || null; // the one place a token is allocated
    st.submitted = true; st.step = 'done'; st.submittedAt = ctx && ctx.now ? ctx.now() : Date.now();
    fx.push(sp(say(st, 'doneNote'), { kind: 'doneNote' })); fx.push(sp(say(st, 'token', { n: st.token }), { kind: 'token' })); fx.push({ type: 'save' }); return; }
  const lang = st.lang;
  Object.assign(st, initPatientState({ id: st.id }), { step: 'discarded', lang });
  fx.push({ type: 'delete_all' }); fx.push(sp(say(st, 'discarded'), { kind: 'discarded' }));
}
function applyKeywordFallback(st, fx, ctx) {
  const tx = st.transcript.map(t => t.text).join('\n');
  const topics = st.topics || [], got = keywordAnswers(st.complaintText.join(' '), ctx.bank, topics);
  got.forEach(a => { st.answers[a.bankId] = { status: a.status, text: a.quote, quote: a.quote, quoteOk: a.quoteOk, source: 'keyword' }; });
  applyPlan(st, fallbackPlan(ctx.bank, got.map(a => a.bankId), null, topics), fx, ctx);
}
function applyPlan(st, plan, fx, ctx) { st.plan = withOpenQuestion(plan); startQuestions(st, fx, ctx); }

export function patientReduce(state, ev, ctx) {
  ctx = ctx || {};
  const st = { ...state, transcript: state.transcript.slice(), flags: state.flags.slice(), answers: { ...state.answers }, savedForDoctor: state.savedForDoctor.slice(),
    complaintText: state.complaintText.slice(), plan: state.plan.slice(), incorrect: { ...state.incorrect } };
  const fx = [];
  switch (ev.type) {
    case 'START': st.step = 'language'; fx.push(sp(STR.hi.langPrompt, { kind: 'language' })); break;
    case 'LANG_CHOSEN': st.lang = ev.lang; st.step = 'who'; fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' })); break;
    case 'WHO_CHOSEN': st.who = ev.who; toAge(st, fx); break;
    case 'AGE_CHOSEN': st.age = ev.band || null; toSex(st, fx); break;
    case 'SEX_CHOSEN': st.sex = ev.sex || null; toComplaint(st, fx); break;
    case 'SPEECH_STARTED': st.phase = 'speaking'; return { state: st, effects: fx };
    case 'SPEECH_ENDED': case 'LISTEN_ENDED': st.phase = 'idle'; return { state: st, effects: fx };
    case 'LISTEN_STARTED': st.phase = 'listening'; return { state: st, effects: fx };
    case 'READBACK_CHANGE': if (st.step === 'readback') { st.step = 'pickrow'; fx.push(sp(say(st, 'pickRow'), { kind: 'pickrow', rows: readbackRows(st.readbackEntries, st.lang) })); } break;
    case 'READBACK_CONFIRM': if (st.step === 'readback' || st.step === 'pickrow') toSubmit(st, fx); break;
    case 'ROW_PICKED': {
      if (st.step !== 'pickrow' && st.step !== 'readback') break;
      startReask(st, fx, ctx, ev.key);
      break;
    }
    case 'RESTART': { const keep = st.demo; Object.assign(st, initPatientState({ id: st.id }), keep ? { demo: true } : {}); fx.push(sp(STR.hi.langPrompt, { kind: 'language' })); break; }
    case 'BARGE_IN': st.waitTap = false; fx.push({ type: 'stop_speaking' }); fx.push({ type: 'listen' }); break;
    case 'STT_FAILED': fx.push({ type: 'switch_engine', from: ev.engine }); break;
    case 'TIMEOUT': {
      if (st.step === 'questions') {
        const r = handleNoAnswer(st.noAnswerCount);
        if (r.action === 'reask') { // 1st silence: a different line that points at the buttons, then the question again
          st.noAnswerCount++; st.textbox = true; fx.push({ type: 'show_textbox' });
          fx.push(note(say(st, 'retry2'), 'retry2')); askCurrent(st, fx);
        } else { // 2nd silence: kind goodbye, this row stays "not asked" for the doctor
          const q = st.plan[st.idx]; st.answers[q.id] = { status: 'not_asked', tag: q.tag };
          fx.push(note(say(st, 'giveUp'), 'giveup')); nextQuestion(st, fx, ctx);
        }
      } else if (st.step === 'age' || st.step === 'sex') optMiss(st, fx); // never advances on its own
      else if (st.step === 'reask') backToReadback(st, fx, ctx);
      else if (['language', 'who', 'complaint', 'readback', 'pickrow', 'submit', 'confirm_delete'].indexOf(st.step) >= 0) failTry(st, fx);
      break;
    }
    case 'UTTERANCE': case 'TEXT_ENTERED': {
      const text = String(ev.text || '').trim();
      // 1. Red flags: every utterance, before anything else (and before any LLM call).
      if (text) {
        detectRedFlags(text, ctx.phrases || RED_FLAG_SEEDS).hits.filter(h => h.flag).forEach(h => {
          if (!st.flags.some(f => f.phraseId === h.phraseId && f.quote === text))
            st.flags.push({ phraseId: h.phraseId, label: h.label, term: h.term, quote: text, unsure: h.unsure, at: st.step });
        });
      }
      let quality = ev.type === 'TEXT_ENTERED' ? (text ? 'ok' : 'silence') : classifyTranscript({ text, confidence: ev.confidence, multipleSpeakers: ev.multipleSpeakers });
      // Natural speech scores lower: a real sentence at a question is kept (the read-back is the safety net). Fillers alone are not an answer.
      if (quality === 'low_confidence' && (st.step === 'questions' || st.step === 'reask') && words(text).length >= 2) quality = 'ok';
      if (quality === 'ok' && ['complaint', 'questions', 'reask'].indexOf(st.step) >= 0 && isNoiseOnly(text) && !(atOpenQuestion(st) && isNoneAnswer(text))) quality = 'noise'; // "bas" is noise, except as the answer to the open question
      if (quality !== 'ok') { if (st.step !== 'thinking' && st.step !== 'done') failTry(st, fx); break; }
      st.failCount = 0; st.transcript.push({ text, at: ev.at || 0, engine: ev.engine || '' });
      if (st.step === 'thinking' || st.step === 'done' || st.step === 'discarded') break;
      if (st.pending && st.pending.type === 'lang') {
        const it = interpretAnswer(text), yes = words(text).some(w => YES_WORDS.indexOf(w) >= 0) && it.kind !== 'denied';
        const stored = st.pending.utterance;
        if (yes) st.lang = st.pending.lang; else st.langDismissed = true;
        st.pending = null;
        handleContent(st, fx, stored, ctx); break;
      }
      if ((st.step === 'complaint' || st.step === 'questions') && !st.langDismissed) {
        const dl = ev.detectedLang && ev.detectedLang !== 'en' && ev.detectedLang !== st.lang && LANGS.some(l => l.code === ev.detectedLang) ? ev.detectedLang : null;
        const mm = ev.detectedLang ? dl : isLanguageMismatch(st.lang, text);
        if (mm) { st.pending = { type: 'lang', lang: mm, utterance: text }; fx.push(note(languageMismatchPrompt(st.lang, mm), 'mismatch')); break; }
      }
      handleContent(st, fx, text, ctx);
      break;
    }
    case 'LLM_RESULT': {
      if (st.step !== 'thinking') break;
      const g = guardLlmOutput(ev.raw, { bank: ctx.bank, transcript: st.transcript.map(t => t.text).join('\n') });
      if (!g.ok) { applyKeywordFallback(st, fx, ctx); break; }
      st.complaints = g.complaints;
      const pool = new Set(topicPool(ctx.bank, st.topics).map(q => q.id)); // answers for other topics are never recorded
      g.answered.filter(a => pool.has(a.bankId)).forEach(a => { st.answers[a.bankId] = { status: a.status, text: a.quote, quote: a.quote, quoteOk: a.quoteOk, source: 'llm' }; });
      applyPlan(st, buildQuestionPlan(ctx.bank, g, null, st.topics || []), fx, ctx); // note: g carries no flags; code flags stay as they are
      break;
    }
    case 'LLM_FAILED': if (st.step === 'thinking') applyKeywordFallback(st, fx, ctx); break;
    case 'SUBMIT': if (!st.submitted) finish(st, fx, 'SUBMIT', ctx); break;
    case 'DISCARD': if (!st.submitted && st.step !== 'confirm_delete') confirmDelete(st, fx); break; // the button asks first
    case 'ERASE_CONFIRMED': if (st.step === 'confirm_delete') finish(st, fx, 'DISCARD', ctx); break;
    case 'ERASE_CANCELLED': if (st.step === 'confirm_delete') toSubmit(st, fx); break;
    default: break;
  }
  st.phase = fx.some(f => f.type === 'speak') ? 'speaking' : 'idle';
  return { state: st, effects: fx };
}

// ---- Spoken text: Hindi voices read Devanagari far better than Roman Hindi. Screen text is unchanged. ----
export function spokenText(text, lang) {
  if (lang !== 'hi' || !text) return text;
  return String(text).replace(/[A-Za-z]+/g, w => HI_SPOKEN[w.toLowerCase()] || w);
}

// ---- Voice choice: never fall back to a voice that cannot read the script (Chrome's default voice garbles Bengali and Devanagari). ----
export function chooseVoice(voices, langCode) {
  const norm = s => String(s || '').replace('_', '-').toLowerCase(), vs = voices || [];
  const pick = code => {
    const exact = vs.filter(v => norm(v.lang) === code), near = vs.filter(v => norm(v.lang).slice(0, 2) === code.slice(0, 2));
    const google = v => /google/i.test(v.name);
    return exact.find(google) || exact[0] || near.find(google) || near[0] || null;
  };
  const want = norm(langCode);
  if (!want) return null;
  return pick(want) || (want.slice(0, 2) === 'mr' ? pick('hi-in') : null);
}
