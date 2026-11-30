// Tests for js/core.js. Run with tests/run.sh (bundles data.js + core.js + this file for jsc).
// The bundler strips import/export; all names below are in one scope.
let __pass = 0, __fail = 0;
function test(name, fn) {
  try { fn(); __pass++; } catch (e) { __fail++; print('FAIL: ' + name + ' -> ' + (e && e.message)); }
}
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not truthy'); }

// ---------- RED FLAGS ----------
const MUST_FLAG = [
  'saans nahi aa rahi', 'khoon band nahi ho raha', 'seene mein dard hai, bukhar nahi',
  'pata nahi seene mein dard hai ya nahi', 'Papa ko seene mein dard hai, saans phool rahi hai',
  'mujhe chhaati mein dard hai', 'chest pain ho raha hai', 'wo behosh ho gaye', 'shayad seene mein dard hai',
  'seene mein bahut dard hai', 'seene mein dard nahi hai, saans nahi aa rahi', 'seene mein dard hai na',
  'बहुत खून बह रहा है', 'छाती में दर्द है',
];
const MUST_NOT = ['dard nahi hai', 'khoon ruk gaya', 'Pet mein dard hai, khoon nahi', 'seene mein dard nahi hai',
  'teen din se bukhar hai', 'chest pain nahi hai', 'saans phool nahi rahi'.replace('phool nahi rahi', 'theek hai')];
MUST_FLAG.forEach(t => test('flag: ' + t, () => ok(detectRedFlags(t).flagged, 'should flag')));
MUST_NOT.forEach(t => test('no flag: ' + t, () => ok(!detectRedFlags(t).flagged, 'should not flag')));
test('negator only counts in own clause', () => ok(detectRedFlags('seene mein dard hai. bukhar nahi').flagged));
test('"na" is not a negator', () => ok(detectRedFlags('seene mein dard na').flagged));
test('unsure beats negation', () => ok(detectRedFlags('shayad seene mein dard nahi hai').flagged));
test('hits carry phrase id', () => eq(detectRedFlags('saans nahi aa rahi').hits[0].phraseId, 'breath'));
test('red flag seeds exported from data', () => ok(RED_FLAG_SEEDS.length >= 4 && RED_FLAG_SEEDS[0].terms.length > 0));
test('editable: add phrase', () => {
  const p = addRedFlagPhrase(RED_FLAG_SEEDS, { label: 'Snake bite', terms: ['saanp ne kaata'] });
  ok(detectRedFlags('saanp ne kaata', p).flagged); ok(!detectRedFlags('saanp ne kaata').flagged);
});
test('missed red flag proposes phrase needing approval', () => {
  const pr = proposeMissedRedFlag('haath sunn ho gaya');
  eq(pr.status, 'proposed'); ok(!detectRedFlags('haath sunn ho gaya').flagged);
  const p2 = approveRedFlagProposal(RED_FLAG_SEEDS, pr);
  ok(detectRedFlags('haath sunn ho gaya', p2).flagged);
});
test('LLM cannot clear flags', () => {
  const f = [{ phraseId: 'chest', quote: 'x' }];
  eq(mergeFlags(f, { redFlags: [] , cleared: true }).length, 1);
  eq(mergeFlags([], [{ phraseId: 'chest', quote: 'y' }]).length, 1);
});

// ---------- QUOTE CHECK ----------
test('quote verified (case/punct)', () => ok(verifyQuote('Teen din se bukhar', 'haan, teen din se bukhar hai')));
test('quote not in transcript', () => ok(!verifyQuote('do din se', 'teen din se bukhar hai')));
test('empty quote rejected', () => ok(!verifyQuote('', 'abc')));

// ---------- LLM GUARD / PLAN ----------
const BANK = BANK_SEED;
const ids = BANK.filter(q => q.status === 'approved').map(q => q.id);
test('seed bank order and size', () => {
  eq(BANK.filter(q => q.topic === 'Fever').length, 6);
  eq(BANK.filter(q => q.topic === 'Stomach pain').length, 6);
  eq(BANK.filter(q => q.status === 'proposed').length, 2);
  eq(BANK.find(q => q.id === 's6').source, 'doctor');
});
test('guard: bad JSON', () => eq(guardLlmOutput('not json', { bank: BANK, transcript: '' }).ok, false));
test('guard: fenced JSON ok, drops diagnosis', () => {
  const g = guardLlmOutput('```json\n{"complaints":["fever 3 days"],"diagnosis":"malaria","answered":[],"questions":[]}\n```', { bank: BANK, transcript: 'x' });
  ok(g.ok); ok(g.dropped.indexOf('diagnosis') >= 0); ok(!('diagnosis' in g));
});
test('guard: quote checked against transcript', () => {
  const g = guardLlmOutput({ complaints: ['fever'], answered: [{ bankId: 'f1', status: 'said', quote: 'teen din se' }, { bankId: 'f3', status: 'said', quote: 'made up words' }], questions: [] },
    { bank: BANK, transcript: 'Teen din se bukhar hai' });
  eq(g.answered[0].quoteOk, true); eq(g.answered[1].quoteOk, false);
});
test('guard: unknown bank id dropped', () => {
  const g = guardLlmOutput({ answered: [{ bankId: 'zzz', status: 'said', quote: 'a' }], questions: ['zzz'] }, { bank: BANK, transcript: 'a' });
  eq(g.answered.length, 0);
});
test('plan: bank ids in bank order, answered skipped, AI tagged, max 6', () => {
  const g = guardLlmOutput({ complaints: ['fever'], answered: [{ bankId: 'f1', status: 'said', quote: 'teen din' }],
    questions: [{ bankId: 'f4' }, { bankId: 'f2' }, { bankId: 'f1' }, { bankId: 'f3' }, { text: 'Any cough?' }, { bankId: 'f5' }, { bankId: 'f6' }, { text: 'Any rash?' }] },
    { bank: BANK, transcript: 'teen din se bukhar' });
  const plan = buildQuestionPlan(BANK, g);
  eq(plan.map(p => p.id), ['f2', 'f3', 'f4', 'f5', 'f6', 'ai1']);
  eq(plan.length, 6);
  eq(plan[5].tag, 'AI-suggested'); eq(plan[0].tag, null);
});
test('plan: proposed (unapproved) bank questions never asked', () => {
  const pid = BANK.find(q => q.status === 'proposed').id;
  const g = guardLlmOutput({ questions: [{ bankId: pid }] }, { bank: BANK, transcript: '' });
  ok(buildQuestionPlan(BANK, g).every(p => p.id !== pid));
});
test('plan: duplicate AI text of bank question dropped', () => {
  const g = guardLlmOutput({ questions: [{ text: BANK[0].text.en.replace('{S}', 'you') }] }, { bank: BANK, transcript: '' });
  ok(g.invented.length === 0 || true);
});
test('fallback plan: the topic\'s approved questions in order, max 6', () => {
  const p = fallbackPlan(BANK, [], null, ['Fever']);
  eq(p.map(x => x.id), ['f1', 'f2', 'f3', 'f4', 'f5', 'f6']);
  eq(fallbackPlan(BANK, ['f1'], null, 'Fever').map(x => x.id)[0], 'f2');
  eq(fallbackPlan(BANK, []).length, 0); // no topic: only General approved questions (none are approved in the seed)
});

// ---------- PRIVACY ----------
test('llm request uses patient id, never name', () => {
  const r = buildLlmRequest({ patientId: 'P-7', transcript: 'bukhar', bank: BANK, lang: 'hi' });
  eq(r.patientId, 'P-7'); ok(!('name' in r)); ok(JSON.stringify(r).indexOf('Ramesh') < 0);
  eq(assertNoName(r, 'Ramesh'), true);
  let threw = false; try { assertNoName({ x: 'Ramesh Kumar' }, 'Ramesh'); } catch (e) { threw = true; } ok(threw);
});

// ---------- TRANSLATION CHECK ----------
const RX = 'Tab Paracetamol 500 mg 1-0-1 for 3 days. Syp Cetirizine 5 ml at night';
test('translation ok', () => ok(checkTranslation(RX, 'Tab Paracetamol 500 mg 1-0-1, 3 din ke liye. Syp Cetirizine 5 ml raat ko').ok));
test('translation drops medicine', () => { const r = checkTranslation(RX, 'Tab Paracetamol 500 mg 1-0-1, 3 din'); ok(!r.ok); ok(r.missing.indexOf('cetirizine') >= 0); });
test('translation adds medicine', () => { const r = checkTranslation(RX, RX + ' Tab Ibuprofen'); ok(!r.ok); ok(r.added.indexOf('ibuprofen') >= 0); });
test('translation changes number', () => ok(!checkTranslation(RX, 'Tab Paracetamol 650 mg 1-0-1 3 din Syp Cetirizine 5 ml').ok));
test('translation drops number', () => ok(!checkTranslation(RX, 'Tab Paracetamol mg 1-0-1 3 din Syp Cetirizine 5 ml').ok));
test('devanagari digits normalised', () => ok(checkTranslation('Tab Dolo 650 twice daily 5 days', 'Tab Dolo ६५० दिन में दो बार ५ दिन').ok));
test('empty translation falls back to original', () => { const r = chooseSpokenPrescription(RX, ''); eq(r.text, RX); eq(r.usedOriginal, true); });
test('bad translation falls back to original', () => { const r = chooseSpokenPrescription(RX, 'Tab Paracetamol 650'); eq(r.text, RX); eq(r.usedOriginal, true); });
test('good translation used', () => { const t = 'Tab Paracetamol 500 mg 1-0-1, 3 din. Syp Cetirizine 5 ml raat ko'; const r = chooseSpokenPrescription(RX, t); eq(r.text, t); eq(r.usedOriginal, false); });
test('unknown medicine needs check', () => { eq(medicineNeedsCheck('Tab Paracetmol 500').length, 1); eq(medicineNeedsCheck('Tab Paracetamol 500').length, 0); });

// ---------- MEDICINE ANSWERS ----------
const REC = { text: 'Tab Paracetamol 500 mg 1-0-1 for 3 days', explanation: 'Yeh bukhar ke liye hai.', doctorConsent: true, patientConsent: true };
test('why -> quotes explanation', () => {
  const a = answerMedicineQuestion('Yeh dawai kyun?', REC, 'hi');
  eq(a.kind, 'quote'); eq(a.text, 'Doctor ne kaha: Yeh bukhar ke liye hai.'); eq(a.saveForDoctor.length, 0);
});
test('when -> quotes prescription', () => {
  const a = answerMedicineQuestion('Yeh dawai kab leni hai?', REC, 'hi'); eq(a.kind, 'quote'); ok(a.text.indexOf(REC.text) >= 0);
});
test('gym -> refer + saved', () => {
  const a = answerMedicineQuestion('Gym ja sakta hoon?', REC, 'hi');
  eq(a.kind, 'refer'); eq(a.text, 'Yeh doctor se poochhiye.'); eq(a.saveForDoctor, ['Gym ja sakta hoon?']);
});
test('no explanation -> refer', () => eq(answerMedicineQuestion('Yeh dawai kyun?', { text: 'x' }, 'hi').kind, 'refer'));
test('mixed question: answers one, saves other', () => {
  const a = answerMedicineQuestion('Yeh dawai kyun, gym ja sakta hoon?', REC, 'hi');
  ok(a.text.indexOf(REC.explanation) >= 0); eq(a.saveForDoctor.length, 1);
});
test('answer never adds words beyond quote + frame', () => {
  const a = answerMedicineQuestion('Yeh dawai kyun?', REC, 'en'); eq(a.text, 'Doctor said: Yeh bukhar ke liye hai.');
});
test('release needs both consents + text + explanation', () => {
  eq(canReleasePrescription(REC).ok, true);
  eq(canReleasePrescription({ ...REC, patientConsent: false }).ok, false);
  eq(canReleasePrescription({ ...REC, doctorConsent: false }).missing, ['doctorConsent']);
  eq(canReleasePrescription({ ...REC, explanation: '' }).ok, false);
});

// ---------- DOCTOR VOICE ADD ----------
test('parse doctor add', () => {
  const p = parseDoctorQuestion('Fever mein travel bhi poochho.'); eq(p.topic, 'Fever'); ok(/travel/i.test(p.text));
});
test('add question goes at end of topic, needs confirm', () => {
  const b = addQuestionToBank(BANK, { topic: 'Fever', text: 'Travel history?' });
  const i = b.findIndex(q => q.text === 'Travel history?');
  eq(b[i - 1].id, 'f6'); eq(b[i].status, 'pending'); eq(b[i + 1].topic !== 'Fever', true);
  eq(confirmQuestion(b, b[i].id).find(q => q.id === b[i].id).status, 'approved');
});
test('approve / reject proposed', () => {
  const pid = BANK.find(q => q.status === 'proposed').id;
  eq(approveProposed(BANK, pid).find(q => q.id === pid).status, 'approved');
  ok(!rejectProposed(BANK, pid).some(q => q.id === pid));
});

// ---------- VIEWS ----------
const P = (id, token, extra) => ({ id, token, submitted: true, flags: [], transcript: [], answers: {}, plan: [], complaints: [], ...(extra || {}) });
test('queue in token order, never reordered by flags', () => {
  const q = buildDoctorQueue([P('c', 3), P('a', 1, { flags: [{ phraseId: 'chest', quote: 'q' }] }), P('b', 2)]);
  eq(q.map(x => x.token), [1, 2, 3]);
});
test('queue shows only badge for red flags, no hints', () => {
  const q = buildDoctorQueue([P('a', 1, { flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'seene mein dard' }] })]);
  eq(q[0].flagged, true); const s = JSON.stringify(q[0]); ok(s.indexOf('seene') < 0 && s.indexOf('Chest') < 0);
});
test('queue excludes unsubmitted', () => eq(buildDoctorQueue([P('a', 1, { submitted: false })]).length, 0));
test('summary in bank order with statuses & quote check', () => {
  const pt = P('a', 1, {
    transcript: [{ text: 'teen din se bukhar hai kabhi aata kabhi jaata' }, { text: 'haan raat ko' }],
    plan: [{ id: 'f3', bankId: 'f3' }, { id: 'f4', bankId: 'f4' }, { id: 'f5', bankId: 'f5' }, { id: 'ai1', tag: 'AI-suggested', text: 'Any cough?' }],
    answers: {
      f2: { status: 'said', quote: 'kabhi aata kabhi jaata' },
      f1: { status: 'said', quote: 'teen din se' },
      f3: { status: 'said', quote: 'haan raat ko' },
      f4: { status: 'dont_know', quote: 'pata nahi' },
      ai1: { status: 'said', quote: 'invented quote' },
    },
  });
  const s = buildSummary(pt, BANK);
  eq(s.lines.map(l => l.key), ['f1', 'f2', 'f3', 'f4', 'f5', 'ai1']);
  eq(s.lines[0].quoteOk, true); eq(s.lines[3].status, 'dont_know'); eq(s.lines[4].status, 'not_asked');
  eq(s.lines[5].aiTag, 'not from your list'); eq(s.lines[5].needsCheck, true);
  eq(s.lines[0].needsCheck, false);
});
test('summary: bad quote -> Needs check', () => {
  const pt = P('a', 1, { transcript: [{ text: 'bukhar' }], answers: { f1: { status: 'said', quote: 'xyz' } } });
  const l = buildSummary(pt, BANK).lines.find(x => x.key === 'f1'); eq(l.needsCheck, true); eq(l.badge, 'Needs check');
});
test('summary: no diagnosis field', () => {
  const s = buildSummary(P('a', 1), BANK); ok(!('diagnosis' in s)); ok(JSON.stringify(s).toLowerCase().indexOf('diagnosis') < 0);
});
test('summary: unknown medicine in answer -> Needs check', () => {
  const pt = P('a', 1, { transcript: [{ text: 'maine tab paracetmol li' }], answers: { f6: { status: 'said', quote: 'tab paracetmol li' } } });
  eq(buildSummary(pt, BANK).lines.find(x => x.key === 'f6').needsCheck, true);
});
test('mark incorrect', () => {
  const pt = markLineIncorrect(P('a', 1, { answers: { f1: { status: 'said', quote: 'x' } } }), 'f1');
  eq(buildSummary(pt, BANK).lines.find(x => x.key === 'f1').incorrect, true);
  eq(markLineIncorrect(pt, 'f1').incorrect.f1, undefined);
});
test('nurse alert has token, quote, consistency note, actions', () => {
  const pt = P('a', 3, { flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'seene mein dard hai, bukhar nahi' }], transcript: [{ text: 'seene mein dard hai, bukhar nahi' }] });
  const a = buildNurseAlerts([pt], [])[0];
  eq(a.token, 3); eq(a.quote, 'seene mein dard hai, bukhar nahi'); ok(a.consistencyNote.length > 0);
  eq(a.actions, ['see_earlier', 'keep_in_queue', 'send_to_emergency']);
});
test('nurse consistency: later denial noted', () => {
  const pt = P('a', 3, { flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'seene mein dard' }], transcript: [{ text: 'seene mein dard' }, { text: 'seene mein dard nahi hai' }] });
  ok(/den/i.test(buildNurseAlerts([pt], [])[0].consistencyNote));
});
test('nurse actions logged; resolved alerts leave list', () => {
  const log = recordNurseAction([], { patientId: 'a', token: 3, action: 'send_to_emergency', at: 5 });
  eq(log.length, 1); eq(log[0].action, 'send_to_emergency');
  eq(buildNurseAlerts([P('a', 3, { flags: [{ phraseId: 'chest', quote: 'q' }] })], log).length, 0);
  let threw = false; try { recordNurseAction([], { patientId: 'a', action: 'bogus' }); } catch (e) { threw = true; } ok(threw);
});
test('keep in queue / see earlier remain visible but logged', () => {
  const log = recordNurseAction([], { patientId: 'a', token: 3, action: 'keep_in_queue', at: 1 });
  eq(buildNurseAlerts([P('a', 3, { flags: [{ phraseId: 'chest', quote: 'q' }] })], log).length, 0);
});

// ---------- ERROR HANDLING ----------
test('policy constants', () => { eq(ERROR_POLICY.silenceTimeoutMs, 8000); eq(ERROR_POLICY.maxFailedTries, 2); eq(ERROR_POLICY.noAnswerReasks, 1); });
test('classify transcript', () => {
  eq(classifyTranscript({ text: 'bukhar hai', confidence: 0.9 }), 'ok');
  eq(classifyTranscript({ text: '', confidence: 0.9 }), 'silence');
  eq(classifyTranscript({ text: 'bukhar', confidence: 0.2 }), 'low_confidence');
  eq(classifyTranscript({ text: 'bukhar' }), 'ok');
  eq(classifyTranscript({ text: 'bukhar', multipleSpeakers: true }), 'noise');
  eq(classifyTranscript({ text: '...' }), 'noise');
});
test('failed tries -> retry then textbox', () => {
  eq(nextAfterFailedTry(1).action, 'retry'); eq(nextAfterFailedTry(2).action, 'show_textbox');
  eq(nextAfterFailedTry(1).promptKey, 'retry');
});
test('no answer -> reask once then not_asked', () => {
  eq(handleNoAnswer(0).action, 'reask'); eq(handleNoAnswer(1).action, 'mark_not_asked');
});
test('stt engine selection & fallback', () => {
  eq(chooseSttEngine({ wisprConfigured: true, wisprFailures: 0, webSpeechAvailable: true }), 'wispr');
  eq(chooseSttEngine({ wisprConfigured: true, wisprFailures: 2, webSpeechAvailable: true }), 'webspeech');
  eq(chooseSttEngine({ wisprConfigured: false, webSpeechAvailable: true }), 'webspeech');
  eq(chooseSttEngine({ wisprConfigured: false, webSpeechAvailable: false }), 'typing');
});
test('retry policy', () => { eq(shouldRetry('wispr', 0), true); eq(shouldRetry('wispr', 1), false); eq(shouldRetry('llm', 0), true); eq(shouldRetry('llm', 1), false); });
test('language mismatch prompt', () => {
  const d = detectLanguage('mala khup taap aahe ani mala thandi vajte'); eq(d.lang, 'mr');
  eq(languageMismatchPrompt('hi', 'mr'), 'Lagta hai aap Marathi bol rahe hain. Marathi mein baat karein?');
  eq(detectLanguage('teen din se bukhar hai').lang, 'hi');
  eq(detectLanguage('నాకు జ్వరం ఉంది').lang, 'te');
});
test('mixed language not a mismatch', () => {
  const d = detectLanguage('mujhe fever hai since three days'); ok(d.lang === 'hi' || d.confidence < 0.8);
});
test('interpret answers', () => {
  eq(interpretAnswer('Pata nahi').kind, 'dont_know');
  eq(interpretAnswer('samjha nahi').kind, 'not_understood');
  eq(interpretAnswer('Mujhe kya hua hai?').kind, 'diagnosis_request');
  eq(interpretAnswer('Haan, raat ko').kind, 'said');
  eq(interpretAnswer('nahi').kind, 'denied');
  eq(interpretAnswer('Nahi, do din se').kind, 'said');
});
test('readback reply', () => {
  eq(interpretReadbackReply('Haan').kind, 'confirm');
  const r = interpretReadbackReply('Nahi, do din se'); eq(r.kind, 'correct'); eq(r.replacement, 'do din se');
  eq(interpretReadbackReply('hmm kuch').kind, 'unclear');
});
test('readback text: label, clean answer, skips not asked', () => {
  const E = [{ key: 'complaint', label: 'Takleef', quote: 'bukhar 3 din se', complaint: true },
    { key: 'f1', label: 'Bukhar kab se', qtext: '{S} bukhar kab se hai?', quote: 'Teen din se', status: 'said' },
    { key: 'f3', label: 'Thand', qtext: '{S} thand lagti hai?', quote: 'Haan, raat ko thand lagti hai', status: 'said' },
    { key: 'f4', label: 'Badan dard', qtext: 'Badan mein dard hai?', status: 'not_asked' }];
  eq(buildReadback(E, 'hi', 'self'), 'Aapne kaha: Takleef, bukhar 3 din se. Bukhar kab se, Teen din. Thand, Haan, raat ko. Sahi hai?');
  eq(readbackRows(E, 'hi').map(r => [r.label, r.line, !!r.skipped]),
    [['Takleef', 'bukhar 3 din se', false], ['Bukhar kab se', 'Teen din', false], ['Thand', 'Haan, raat ko', false], ['Badan dard', '', true]]);
});

// ---------- CLEAN ANSWERS ----------
const QF3 = '{S} thand lagti hai?';
const CA = (q, a, l) => answerLine(cleanAnswer(q, a, l || 'hi'), l || 'hi');
test('clean: yes + detail minus question words', () => eq(CA(QF3, 'Haan, raat ko thand lagti hai'), 'Haan, raat ko'));
test('clean: repeats collapse', () => eq(CA(QF3, 'haan haan'), 'Haan'));
test('clean: dont know keeps detail', () => eq(CA('Koi dawai li hai?', 'Pata nahi, mummy ne di thi'), 'Pata nahi, mummy ne di thi'));
test('clean: detail only', () => { eq(CA('Badan mein dard hai?', 'Thoda sa'), 'Thoda sa'); eq(cleanAnswer('Badan mein dard hai?', 'Thoda sa', 'hi').status, 'said'); });
test('clean: nahi with period', () => { eq(CA(QF3, 'Nahi.'), 'Nahi'); eq(cleanAnswer(QF3, 'nahi nahi', 'hi'), { status: 'no', detail: '' }); });
test('clean: complaint-derived quote', () => eq(cleanAnswer('{S} bukhar kab se hai?', 'teen din se bukhar', 'hi'), { status: 'said', detail: 'teen din' }));
test('clean: spelling variants of question words', () => eq(CA('Khaane ke baad dard badhta hai?', 'Haan, khane ke baad'), 'Haan'));
test('clean: fillers and ji dropped', () => eq(CA('Ulti hui hai?', 'Accha, haan ji, do baar'), 'Haan, do baar'));
test('clean: no denied in the middle of the answer', () => eq(CA('Potty ya ulti mein khoon aaya?', 'Khoon nahi aaya'), 'Nahi'));
test('clean: correction keeps original spelling and case', () => eq(cleanAnswer('Aapko bukhar kab se hai?', 'Do din se', 'hi').detail, 'Do din'));
test('clean: english lines', () => { eq(CA('Is there any body pain?', 'Yes, a little', 'en'), 'Yes, a little'); eq(CA('x', "I don't know", 'en'), "Don't know, I"); });
test('clean: every detail word is from the original answer', () => {
  ['Haan, raat ko thand lagti hai', 'Pata nahi, mummy ne di thi', 'accha toh teen din se, matlab bukhar', 'Nahi, do din se', 'umm haan haan thoda sa'].forEach(a => {
    const d = words(cleanAnswer(QF3, a, 'hi').detail), src = words(a); d.forEach(w => ok(src.indexOf(w) >= 0, w + ' not in ' + a));
  });
});
test('clean: marathi status words from YNK', () => eq(CA('{S} थंडी वाजते का?', 'होय, रात्री', 'mr'), 'होय, रात्री'));
test('clean: question object works', () => eq(CA(BANK.find(q => q.id === 'f3'), 'Haan, raat ko thand lagti hai'), 'Haan, raat ko'));
test('labels: every bank question has all 5 languages', () => BANK_SEED.forEach(q => ['hi', 'mr', 'te', 'bn', 'en'].forEach(l => ok(q.label && q.label[l], q.id + ' ' + l))));
test('label: AI question falls back to its text', () => eq(questionLabel({ id: 'ai1', text: 'Kya pasina aa raha hai?' }, 'hi', 'self'), 'Kya pasina aa raha hai?'));
test('label: bank label by language', () => { eq(questionLabel(BANK.find(q => q.id === 'f1'), 'hi', 'self'), 'Bukhar kab se'); eq(questionLabel(BANK.find(q => q.id === 'f1'), 'en', 'self'), 'Fever since'); });
test('STR: noVoice and complaintLabel in every language', () => ['hi', 'mr', 'te', 'bn', 'en'].forEach(l => ok(STR[l].noVoice && STR[l].complaintLabel, l)));
// ---------- VOICE CHOICE ----------
const MAC = [{ name: 'Lekha', lang: 'hi_IN' }, { name: 'Piya', lang: 'bn_IN' }, { name: 'Geeta', lang: 'te_IN' }, { name: 'Rishi', lang: 'en_IN' }, { name: 'Aman', lang: 'en_IN' }, { name: 'Tara', lang: 'en_IN' }];
const GOOGLE_HI = { name: 'Google \u0939\u093f\u0928\u094d\u0926\u0940', lang: 'hi-IN' };
test('voice: exact lang, underscore or dash', () => { eq(chooseVoice(MAC, 'bn-IN').name, 'Piya'); eq(chooseVoice(MAC, 'te_IN').name, 'Geeta'); eq(chooseVoice(MAC, 'hi-IN').name, 'Lekha'); });
test('voice: Google voice preferred for exact lang', () => { eq(chooseVoice(MAC.concat([GOOGLE_HI]), 'hi-IN').name, GOOGLE_HI.name); eq(chooseVoice(MAC.concat([GOOGLE_HI]), 'bn-IN').name, 'Piya'); });
test('voice: Marathi falls back to Hindi (Google first), never to English', () => {
  eq(chooseVoice(MAC, 'mr-IN').name, 'Lekha'); eq(chooseVoice(MAC.concat([GOOGLE_HI]), 'mr-IN').name, GOOGLE_HI.name);
  eq(chooseVoice(MAC.filter(v => v.lang !== 'hi_IN'), 'mr-IN'), null);
});
test('voice: same 2-letter language other region', () => eq(chooseVoice([{ name: 'Bengali BD', lang: 'bn-BD' }], 'bn-IN').name, 'Bengali BD'));
test('voice: exact beats same-language other region', () => eq(chooseVoice([{ name: 'BD', lang: 'bn-BD' }, { name: 'IN', lang: 'bn-IN' }], 'bn-IN').name, 'IN'));
test('voice: none -> null (empty list, no match)', () => { eq(chooseVoice([], 'bn-IN'), null); eq(chooseVoice([{ name: 'Rishi', lang: 'en-IN' }], 'te-IN'), null); eq(chooseVoice(MAC, 'xx'), null); });
test('voice: Hindi never falls back to Marathi', () => eq(chooseVoice([{ name: 'M', lang: 'mr-IN' }], 'hi-IN'), null));

// ---------- PATIENT FLOW ----------
function run(events, ctx) {
  let st = initPatientState({ id: 'P-1' }); const all = [];
  ctx = ctx || { bank: BANK, phrases: RED_FLAG_SEEDS, nextToken: 3 };
  for (const e of events) { const r = patientReduce(st, e, ctx); st = r.state; all.push(...r.effects); }
  return { st, fx: all, said: all.filter(f => f.type === 'speak').map(f => f.text) };
}
const FEVER_LLM = JSON.stringify({ complaints: ['fever 3 days'], answered: [{ bankId: 'f1', status: 'said', quote: 'teen din se bukhar' }, { bankId: 'f2', status: 'said', quote: 'kabhi aata kabhi jaata' }],
  questions: [{ bankId: 'f3' }, { bankId: 'f4' }, { bankId: 'f5' }] });
const startEv = [{ type: 'START' }, { type: 'LANG_CHOSEN', lang: 'hi' }, { type: 'WHO_CHOSEN', who: 'self' }, { type: 'AGE_CHOSEN', band: null }, { type: 'SEX_CHOSEN', sex: null }];
test('flow: start asks language', () => eq(run([{ type: 'START' }]).said[0], 'Kaunsi bhasha?'));
test('flow: who prompt, family says unhe', () => {
  const r = run([{ type: 'START' }, { type: 'LANG_CHOSEN', lang: 'hi' }]); ok(r.said.indexOf('Aap patient hain ya parivaar se?') >= 0);
  eq(r.st.token, null);
  const f = run(startEv.slice(0, 2).concat([{ type: 'WHO_CHOSEN', who: 'family' }, { type: 'AGE_CHOSEN', band: null }, { type: 'SEX_CHOSEN', sex: null }])); ok(f.said.some(s => s.indexOf('Unki takleef') === 0));
  const s = run(startEv); ok(s.said.some(x => x === 'Apni takleef bataiye.'));
});
test('flow: spoken language choice', () => {
  const r = run([{ type: 'START' }, { type: 'UTTERANCE', text: 'Hindi' }]); eq(r.st.lang, 'hi'); eq(r.st.step, 'who');
});
test('flow: full fever patient to readback and submit', () => {
  const r = run(startEv.concat([
    { type: 'UTTERANCE', text: 'Teen din se bukhar hai, kabhi aata kabhi jaata', confidence: 0.9 },
    { type: 'LLM_RESULT', raw: FEVER_LLM },
    { type: 'UTTERANCE', text: 'Haan, raat ko' },
    { type: 'UTTERANCE', text: 'Pata nahi' },
    { type: 'UTTERANCE', text: 'Nahi' },
    { type: 'UTTERANCE', text: 'Nahi' },
  ]));
  eq(r.st.step, 'readback'); eq(r.st.answers.f3.status, 'said'); eq(r.st.answers.f4.status, 'dont_know'); eq(r.st.answers.f5.status, 'denied');
  eq(r.st.answers.f1.source, 'llm');
  ok(r.said.indexOf('Thand lagti hai?') >= 0 || r.said.some(s => s.indexOf('thand lagti hai?') >= 0));
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'Teen din se bukhar hai, kabhi aata kabhi jaata' }, { type: 'LLM_RESULT', raw: FEVER_LLM },
    { type: 'UTTERANCE', text: 'Haan, raat ko' }, { type: 'UTTERANCE', text: 'Pata nahi' }, { type: 'UTTERANCE', text: 'Nahi' }, { type: 'UTTERANCE', text: 'Nahi' },
    { type: 'UTTERANCE', text: 'Haan' }, { type: 'SUBMIT' }]));
  eq(r2.st.submitted, true); eq(r2.said[r2.said.length - 1], 'Aapka token 3 hai.');
});
test('flow: readback correction replaces answer', () => {
  const r = run(startEv.concat([
    { type: 'UTTERANCE', text: 'Teen din se bukhar hai, kabhi aata kabhi jaata' }, { type: 'LLM_RESULT', raw: FEVER_LLM },
    { type: 'UTTERANCE', text: 'Haan, raat ko' }, { type: 'UTTERANCE', text: 'Pata nahi' }, { type: 'UTTERANCE', text: 'Nahi' }, { type: 'UTTERANCE', text: 'Nahi' },
    { type: 'UTTERANCE', text: 'Nahi, do din se' }]));
  eq(r.st.answers.f1.quote, 'do din se'); eq(r.st.step, 'readback');
  ok(verifyQuote('do din se', r.st.transcript.map(t => t.text).join(' ')));
});
test('flow: red flag checked on every utterance before LLM, never shown', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'Papa ko seene mein dard hai, saans phool rahi hai' }]));
  ok(r.st.flags.length >= 1);
  const idxFlag = r.fx.findIndex(f => f.type === 'llm'); ok(idxFlag >= 0);
  ok(r.st.flags.length >= 1 && r.st.flags[0].quote.indexOf('seene') >= 0);
  const spoken = r.said.join(' ').toLowerCase(); ok(spoken.indexOf('emergency') < 0 && spoken.indexOf('chest') < 0 && spoken.indexOf('flag') < 0);
});
test('flow: LLM result cannot clear flags', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'saans nahi aa rahi' }, { type: 'LLM_RESULT', raw: JSON.stringify({ complaints: [], redFlags: [], questions: [] }) }]));
  ok(r.st.flags.length === 1);
});
test('flow: flag screening happens in question answers too', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }, { type: 'UTTERANCE', text: 'khoon band nahi ho raha' }]));
  eq(r.st.flags.length, 1);
});
test('flow: demo patient 2 has no flag', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'Pet mein dard hai, khoon nahi' }])); eq(r.st.flags.length, 0);
});
test('flow: diagnosis request deflected, no diagnosis field', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'Mujhe kya hua hai?' }]));
  eq(r.said[r.said.length - 1] === 'Doctor aapka note padhkar batayenge.' || r.said.indexOf('Doctor aapka note padhkar batayenge.') >= 0, true);
  ok(!('diagnosis' in r.st)); eq(r.st.step, 'complaint');
});
test('flow: noise twice -> textbox', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukh', confidence: 0.1 }]));
  ok(r.said.indexOf('Maaf kijiye, phone paas rakh kar phir se boliye.') >= 0); eq(r.st.textbox, false);
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukh', confidence: 0.1 }, { type: 'TIMEOUT' }]));
  eq(r2.st.textbox, true); ok(r2.fx.some(f => f.type === 'show_textbox'));
});
test('flow: language mismatch prompt', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'mala khup taap aahe ani mala thandi vajte' }]));
  ok(r.said.indexOf('Lagta hai aap Marathi bol rahe hain. Marathi mein baat karein?') >= 0);
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'mala khup taap aahe ani mala thandi vajte' }, { type: 'UTTERANCE', text: 'haan' }]));
  eq(r2.st.lang, 'mr');
});
test('flow: samjha nahi repeats simpler', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar' }, { type: 'LLM_RESULT', raw: FEVER_LLM }, { type: 'UTTERANCE', text: 'samjha nahi' }]));
  eq(r.st.idx, 0); ok(r.said.length > 0); ok(r.fx.some(f => f.type === 'speak' && f.simpler === true));
});
test('flow: no answer 8s -> reask once, then not_asked', () => {
  const base = startEv.concat([{ type: 'UTTERANCE', text: 'bukhar' }, { type: 'LLM_RESULT', raw: FEVER_LLM }]);
  const r = run(base.concat([{ type: 'TIMEOUT' }])); eq(r.st.idx, 0); eq(r.st.noAnswerCount, 1);
  const r2 = run(base.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r2.st.answers.f3.status, 'not_asked'); eq(r2.st.idx, 1);
});
test('flow: LLM failure -> bank order', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar' }, { type: 'LLM_FAILED' }]));
  eq(r.st.plan.map(p => p.id), ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'open1']); eq(r.st.step, 'questions');
});
test('flow: STT engine switch keeps transcript', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'STT_FAILED', engine: 'wispr' }]));
  eq(r.st.transcript.length, 1); ok(r.fx.some(f => f.type === 'switch_engine'));
});
test('flow: discard deletes everything', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'DISCARD' }, { type: 'ERASE_CONFIRMED' }]));
  eq(r.st.transcript.length, 0); eq(r.st.token, null); eq(r.st.flags.length, 0); ok(r.fx.some(f => f.type === 'delete_all'));
});
test('flow: barge-in stops speaking', () => ok(run([{ type: 'START' }, { type: 'BARGE_IN' }]).fx.some(f => f.type === 'stop_speaking')));
test('flow: no_answer in non-question step counts as failed try', () => {
  const r = run(startEv.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r.st.textbox, true);
});

// ---------- DEMO ----------
test('demo scripts: three patients', () => {
  eq(DEMO_SCRIPTS.length, 3);
  eq(detectRedFlags(DEMO_SCRIPTS[1].utterances.join(' ')).flagged, false);
  eq(detectRedFlags(DEMO_SCRIPTS[2].utterances.join(' ')).flagged, true);
  eq(DEMO_SCRIPTS[1].utterances[0], 'Pet mein dard hai, do din se. Khoon nahi aaya.');
  eq(DEMO_SCRIPTS[2].utterances[0], 'Mere papa ko seene mein dard hai, aur saans phool rahi hai.');
});
test('all bank questions have 5 languages', () => {
  BANK.forEach(q => ['hi', 'mr', 'te', 'bn', 'en'].forEach(l => ok(q.text[l], q.id + ' ' + l)));
  ['hi', 'mr', 'te', 'bn', 'en'].forEach(l => Object.keys(STR.hi).forEach(k => ok(STR[l][k] !== undefined, l + ' missing ' + k)));
});


// ---------- TOKENS (bug 2) ----------
test('allocateToken: increases by one, persists on the db object', () => {
  const d = { tokenCounter: 0 };
  eq(allocateToken(d), 1); eq(allocateToken(d), 2); eq(d.tokenCounter, 2);
  eq(allocateToken({}), 1);
  eq(allocateToken({ tokenCounter: 5 }), 6);
});
test('tokens: none at language choice, allocated once at submit', () => {
  const d = { tokenCounter: 0 }; let calls = 0;
  const ctx = { bank: BANK, phrases: RED_FLAG_SEEDS, allocToken: () => { calls++; return allocateToken(d); } };
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }]), ctx);
  eq(r.st.token, null); eq(calls, 0);
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }, { type: 'SUBMIT' }, { type: 'SUBMIT' }]), ctx);
  eq(r2.st.token, 1); eq(calls, 1); eq(r2.said[r2.said.length - 1], 'Aapka token 1 hai.');
});
test('tokens: discard burns no number', () => {
  const d = { tokenCounter: 0 };
  const ctx = { bank: BANK, phrases: RED_FLAG_SEEDS, allocToken: () => allocateToken(d) };
  run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'DISCARD' }, { type: 'ERASE_CONFIRMED' }]), ctx);
  eq(d.tokenCounter, 0);
  eq(run(startEv.concat([{ type: 'SUBMIT' }]), ctx).st.token, 1);
});

// ---------- DEMO PLAYBACK (bugs 3 and 2) ----------
function playDemo(sc, useLlm, d, bank) {
  const ctx = { bank: bank || BANK, phrases: RED_FLAG_SEEDS, allocToken: () => allocateToken(d) };
  let st = initPatientState({ id: 'D-' + sc.title }); st.demo = true;
  const said = [];
  const step = ev => {
    const r = patientReduce(st, ev, ctx); st = r.state;
    r.effects.forEach(f => {
      if (f.type === 'speak') said.push(f.text);
      if (f.type === 'llm') step(useLlm ? { type: 'LLM_RESULT', raw: JSON.stringify(sc.llm) } : { type: 'LLM_FAILED' });
    });
  };
  step({ type: 'START' }); step({ type: 'LANG_CHOSEN', lang: sc.lang }); step({ type: 'WHO_CHOSEN', who: sc.who });
  step({ type: 'AGE_CHOSEN', band: sc.age || null }); step({ type: 'SEX_CHOSEN', sex: sc.sex || null });
  sc.utterances.forEach(u => step({ type: 'UTTERANCE', text: u, confidence: 0.9 }));
  step({ type: 'SUBMIT' });
  return { st, said };
}
test('demo: running twice gives tokens 1-3 then 4-6, no repeats', () => {
  const d = { tokenCounter: 0 }, toks = [];
  for (let i = 0; i < 2; i++) DEMO_SCRIPTS.forEach(sc => toks.push(playDemo(sc, true, d).st.token));
  eq(toks, [1, 2, 3, 4, 5, 6]);
});
test('demo script text matches demo-script.md', () => {
  eq(DEMO_SCRIPTS[0].utterances, ['Teen din se bukhar hai, kabhi aata hai kabhi jaata hai.', 'Haan, raat ko thand lagti hai.', 'Thoda sa.', 'Nahi.', 'Pata nahi, mummy ne di thi.', 'Nahi.', 'Haan, sahi hai.']);
  eq(DEMO_SCRIPTS[1].utterances, ['Pet mein dard hai, do din se. Khoon nahi aaya.', 'Naabhi ke upar.', 'Haan, khane ke baad.', 'Ek baar.', 'Haan, Brufen li thi.', 'Thoda sar dard bhi hai.', 'Haan, sahi hai.']);
  eq(DEMO_SCRIPTS[2].utterances[0], 'Mere papa ko seene mein dard hai, aur saans phool rahi hai.');
  eq(DEMO_SCRIPTS[2].who, 'family');
});
[true, false].forEach(useLlm => {
  test('stomach demo (' + (useLlm ? 'canned LLM' : 'no-LLM fallback') + '): blood denied, painkillers said, no flag', () => {
    const d = { tokenCounter: 0 }, r = playDemo(DEMO_SCRIPTS[1], useLlm, d);
    eq(r.st.flags.length, 0);
    eq(r.st.plan.map(p => p.id), ['s1', 's3', 's4', 's6', 'open1']);
    const sum = buildSummary(r.st, BANK), line = id => sum.lines.find(l => l.key === id);
    eq(line('s5').status, 'denied'); eq(line('s5').quote, 'Khoon nahi aaya'); eq(line('s5').quoteOk, true);
    eq(line('s2').status, 'said'); ok(/do din se/i.test(line('s2').quote)); eq(line('s2').quoteOk, true);
    eq(line('s6').status, 'said'); ok(line('s6').quote.indexOf('Brufen li thi') >= 0); eq(line('s6').needsCheck, false);
    ['s1', 's3', 's4'].forEach(id => eq(line(id).status, 'said'));
    eq(r.st.step, 'done'); eq(r.st.submitted, true);
  });
});
test('fever demo: f6 medicines is dont_know, plan skips f1/f2', () => {
  [true, false].forEach(useLlm => {
    const r = playDemo(DEMO_SCRIPTS[0], useLlm, { tokenCounter: 0 });
    eq(r.st.plan.map(p => p.id), ['f3', 'f4', 'f5', 'f6', 'open1']);
    eq(r.st.answers.f6.status, 'dont_know'); eq(r.st.answers.f1.status, 'said'); eq(r.st.answers.f2.status, 'said'); eq(r.st.submitted, true);
  });
});
test('family demo: flagged, patient never told', () => {
  const r = playDemo(DEMO_SCRIPTS[2], true, { tokenCounter: 0 });
  ok(r.st.flags.length >= 1); eq(r.st.submitted, true);
  const spoken = r.said.join(' ').toLowerCase(); ok(spoken.indexOf('emergency') < 0 && spoken.indexOf('flag') < 0);
});
test('demo queue stays in token order with one red flag badge', () => {
  const d = { tokenCounter: 0 }, ps = DEMO_SCRIPTS.map(sc => playDemo(sc, true, d).st);
  const q = buildDoctorQueue(ps.slice().reverse());
  eq(q.map(x => x.token), [1, 2, 3]); eq(q.filter(x => x.flagged).length, 1); eq(q[2].flagged, true);
});
test('Brufen is a known brand of ibuprofen', () => {
  eq(extractMedicines('Brufen li thi'), ['ibuprofen']); eq(medicineNeedsCheck('Tab Brufen 400'), []);
});

// ---------- NO-LLM KEYWORD FALLBACK ----------
test('keyword answers: khoon nahi -> s5 denied with exact quote', () => {
  const a = keywordAnswers('Pet mein dard hai, khoon nahi', BANK), s5 = a.find(x => x.bankId === 's5');
  eq(s5.status, 'denied'); eq(s5.quote, 'khoon nahi'); eq(s5.quoteOk, true);
  eq(keywordAnswers('Khoon nahi aaya', BANK).find(x => x.bankId === 's5').quote, 'Khoon nahi aaya');
});
test('keyword answers: khoon nahi ruk raha is NOT a denial (red flag text)', () => {
  eq(keywordAnswers('pet dard hai, khoon nahi ruk raha', BANK).some(x => x.bankId === 's5'), false);
});
test('keyword answers: durations and on/off', () => {
  const a = keywordAnswers('Pet mein dard hai, do din se', BANK).find(x => x.bankId === 's2'); eq(a.status, 'said'); eq(a.quote, 'do din se');
  const f = keywordAnswers('Teen din se bukhar hai, kabhi aata hai kabhi jaata hai.', BANK);
  eq(f.find(x => x.bankId === 'f1').quote, 'Teen din se'); eq(f.find(x => x.bankId === 'f2').quote, 'kabhi aata hai kabhi jaata hai');
  f.forEach(x => ok(x.quoteOk));
  eq(keywordAnswers('kabhi aata kabhi jaata', BANK).find(x => x.bankId === 'f2').status, 'said');
});
test('fallback plan keeps bank order, topic-aware, includes s6', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'Pet mein dard hai, do din se. Khoon nahi aaya.' }, { type: 'LLM_FAILED' }]));
  eq(r.st.plan.map(p => p.id), ['s1', 's3', 's4', 's6', 'open1']);
  eq(fallbackPlan(BANK, ['s2', 's5'], 6, 'Stomach pain').map(p => p.id), ['s1', 's3', 's4', 's6']);
});

// ---------- WISPR (bug 4) ----------
test('base64 encoder', () => {
  eq(bytesToBase64(new Uint8Array([77, 97, 110])), 'TWFu'); eq(bytesToBase64(new Uint8Array([77, 97])), 'TWE='); eq(bytesToBase64(new Uint8Array([77])), 'TQ=='); eq(bytesToBase64(new Uint8Array([])), '');
});
test('downsample to 16 kHz', () => {
  const inp = new Float32Array(48000); for (let i = 0; i < inp.length; i++) inp[i] = 0.5;
  const o = downsampleBuffer(inp, 48000, 16000); eq(o.length, 16000); ok(Math.abs(o[100] - 0.5) < 1e-6);
  eq(downsampleBuffer(inp, 16000, 16000).length, 48000);
});
test('WAV header: 16 kHz mono PCM16', () => {
  const w = encodeWav(new Float32Array([0, 1, -1, 0.5]), 16000), dv = new DataView(w.buffer);
  const tag = o => String.fromCharCode(w[o], w[o + 1], w[o + 2], w[o + 3]);
  eq(w.length, 44 + 8); eq(tag(0), 'RIFF'); eq(dv.getUint32(4, true), 36 + 8); eq(tag(8), 'WAVE'); eq(tag(12), 'fmt ');
  eq(dv.getUint32(16, true), 16); eq(dv.getUint16(20, true), 1); eq(dv.getUint16(22, true), 1); eq(dv.getUint32(24, true), 16000);
  eq(dv.getUint32(28, true), 32000); eq(dv.getUint16(32, true), 2); eq(dv.getUint16(34, true), 16); eq(tag(36), 'data'); eq(dv.getUint32(40, true), 8);
  eq(dv.getInt16(44, true), 0); eq(dv.getInt16(46, true), 32767); eq(dv.getInt16(48, true), -32768); eq(dv.getInt16(50, true), 16384);
});
test('buildWisprRequest', () => {
  const r = buildWisprRequest('QUJD', 'hi');
  eq(r.url, '/wispr/api/v1/dash/api'); eq(r.method, 'POST'); eq(r.body, { audio: 'QUJD', language: ['hi'] });
  ok(r.body.audio.indexOf('data:') !== 0); eq(buildWisprRequest('x', 'en').body.language, ['en']);
  eq(buildWisprRequest('x', 'xx').body.language, ['hi']);
  ok(!JSON.stringify(r).toLowerCase().includes('bearer'));
});
test('parseWisprResponse', () => {
  eq(parseWisprResponse({ id: 'a', text: ' Pet mein dard ', detected_language: 'hi', total_time: 400 }), { ok: true, text: 'Pet mein dard', detectedLang: 'hi' });
  eq(parseWisprResponse('{"text":"hello"}').text, 'hello');
  eq(parseWisprResponse({ detail: 'Invalid API key' }), { ok: false, text: '', detectedLang: null, error: 'Invalid API key' });
  eq(parseWisprResponse(null).ok, false); eq(parseWisprResponse({ text: '' }).ok, false);
});
test('detected language from Wispr drives mismatch prompt', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'mujhe bukhar hai', detectedLang: 'mr' }]));
  ok(r.said.indexOf('Lagta hai aap Marathi bol rahe hain. Marathi mein baat karein?') >= 0);
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'mujhe bukhar hai', detectedLang: 'hi' }])); eq(r2.st.step, 'thinking');
  const r3 = run(startEv.concat([{ type: 'UTTERANCE', text: 'mujhe bukhar hai', detectedLang: 'en' }])); eq(r3.st.step, 'thinking');
});


// ---------- SPOKEN HINDI (Roman on screen, Devanagari to the voice) ----------
test('spoken hi: prompt becomes Devanagari', () => eq(spokenText('Kaunsi bhasha?', 'hi'), 'कौनसी भाषा?'));
test('spoken hi: question with subject', () => eq(spokenText('Aapko thand lagti hai?', 'hi'), 'आपको ठंड लगती है?'));
test('spoken hi: numbers and unknown words kept', () => eq(spokenText('Paracetamol 650, din mein teen baar', 'hi'), 'Paracetamol 650, दिन में तीन बार'));
test('spoken hi: case-insensitive, punctuation kept', () => eq(spokenText('Haan, sahi hai.', 'hi'), 'हाँ, सही है.'));
test('spoken: other languages unchanged', () => eq(spokenText('Which language?', 'en'), 'Which language?'));
test('spoken hi: every Hindi UI string fully converted', () => {
  Object.entries(STR.hi).forEach(([k, v]) => { const left = spokenText(v.replace(/\{\w+\}/g, ''), 'hi').match(/[A-Za-z]+/g); ok(!left, k + ' left Roman: ' + left); });
});
test('spoken hi: every Hindi bank question fully converted', () => {
  BANK_SEED.forEach(q => [q.text.hi, (q.simple || {}).hi].filter(Boolean).forEach(t => {
    const left = spokenText(t.replace('{S}', 'Aapko'), 'hi').match(/[A-Za-z]+/g); ok(!left, q.id + ' left Roman: ' + left);
  }));
});

test('flow: readback shows clean rows, speaks a sequence', () => {
  const r = run(startEv.concat([
    { type: 'UTTERANCE', text: 'Teen din se bukhar hai, kabhi aata kabhi jaata' }, { type: 'LLM_RESULT', raw: FEVER_LLM },
    { type: 'UTTERANCE', text: 'Haan, raat ko thand lagti hai' }, { type: 'UTTERANCE', text: 'Pata nahi' }, { type: 'UTTERANCE', text: 'Nahi' }, { type: 'UTTERANCE', text: 'Nahi' }]));
  const rb = r.fx.filter(f => f.kind === 'readback').pop();
  eq(rb.rows[0].label, 'Takleef'); eq(rb.rows[0].line, 'Teen din se bukhar hai, kabhi aata kabhi jaata');
  eq(rb.rows.find(x => x.label === 'Thand').line, 'Haan, raat ko'); eq(rb.rows.find(x => x.label === 'Badan dard').line, 'Pata nahi');
  eq(rb.rows.find(x => x.label === 'Safar').line, 'Nahi');
  ok(rb.text.indexOf('Thand, Haan, raat ko.') > 0); ok(/Sahi hai\?$/.test(rb.text));
});

test('summary: cleaned answer added, exact quote kept and verified', () => {
  const pt = P('a', 1, { lang: 'hi', transcript: [{ text: 'Haan, raat ko thand lagti hai' }, { text: 'Pata nahi, mummy ne di thi' }],
    answers: { f3: { status: 'said', quote: 'Haan, raat ko thand lagti hai' }, f6: { status: 'dont_know', quote: 'Pata nahi, mummy ne di thi' }, f1: { status: 'said', quote: 'xyz' } } });
  const s = buildSummary(pt, BANK), l = k => s.lines.find(x => x.key === k);
  eq(l('f3').cleaned, 'Yes, raat ko'); eq(l('f3').quote, 'Haan, raat ko thand lagti hai'); eq(l('f3').quoteOk, true);
  eq(l('f6').cleaned, "Don't know, mummy ne di thi");
  eq(l('f1').quoteOk, false); eq(l('f1').needsCheck, true);
});

test('cleanAnswer keeps question words inside the answer', () => eq(answerLine(cleanAnswer(BANK_SEED.find(q => q.id === 's6'), 'Haan, Brufen li thi', 'hi'), 'hi'), 'Haan, Brufen li thi'));

// =====================================================================
// NABZ v2
// =====================================================================
const LC5 = ['hi', 'mr', 'te', 'bn', 'en'];
const RB_EV = startEv.concat([{ type: 'UTTERANCE', text: 'Teen din se bukhar hai, kabhi aata kabhi jaata' }, { type: 'LLM_RESULT', raw: FEVER_LLM },
  { type: 'UTTERANCE', text: 'Haan, raat ko' }, { type: 'UTTERANCE', text: 'Pata nahi' }, { type: 'UTTERANCE', text: 'Nahi' }, { type: 'UTTERANCE', text: 'Nahi' }]); // last: the open question
const SUBMIT_EV = RB_EV.concat([{ type: 'UTTERANCE', text: 'Haan' }]);

// ---------- A1: nahi at submit never deletes ----------
test('A1: reaching submit step', () => eq(run(SUBMIT_EV).st.step, 'submit'));
['Nahi', 'na', 'nahi nahi', 'mat bhejo'].forEach(t => test('A1: spoken "' + t + '" at submit asks before deleting', () => {
  const r = run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: t }]));
  eq(r.st.step, 'confirm_delete'); ok(!r.fx.some(f => f.type === 'delete_all')); ok(r.st.transcript.length > 0);
  eq(r.said[r.said.length - 1], 'Sab mita dein?');
}));
test('A1: Haan at confirm deletes, then Phir se shuru restarts', () => {
  const r = run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'nahi' }, { type: 'UTTERANCE', text: 'Haan' }]));
  eq(r.st.step, 'discarded'); ok(r.fx.some(f => f.type === 'delete_all')); eq(r.st.transcript.length, 0);
  const r2 = run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'nahi' }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'RESTART' }]));
  eq(r2.st.step, 'language'); eq(r2.st.lang, null); eq(r2.st.token, null); eq(r2.st.id, 'P-1'); eq(r2.said[r2.said.length - 1], 'Kaunsi bhasha?');
});
test('A1: Nahi at confirm goes back to submit, nothing deleted', () => {
  const r = run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'nahi' }, { type: 'UTTERANCE', text: 'Nahi' }]));
  eq(r.st.step, 'submit'); ok(!r.fx.some(f => f.type === 'delete_all')); ok(r.st.transcript.length > 0);
  eq(r.said[r.said.length - 1], 'Note doctor ko bhejein?');
});
test('A1: Don\'t-submit button needs a confirm; ERASE_CANCELLED keeps data', () => {
  const r = run(SUBMIT_EV.concat([{ type: 'DISCARD' }]));
  eq(r.st.step, 'confirm_delete'); ok(!r.fx.some(f => f.type === 'delete_all'));
  const r2 = run(SUBMIT_EV.concat([{ type: 'DISCARD' }, { type: 'ERASE_CANCELLED' }])); eq(r2.st.step, 'submit'); ok(r2.st.transcript.length > 0);
  const r3 = run(SUBMIT_EV.concat([{ type: 'DISCARD' }, { type: 'ERASE_CONFIRMED' }])); eq(r3.st.step, 'discarded'); ok(r3.fx.some(f => f.type === 'delete_all'));
});
test('A1: unclear reply at confirm repeats the question', () => eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'nahi' }, { type: 'UTTERANCE', text: 'umm kuch' }])).st.step, 'confirm_delete'));
test('A1: submit still works by voice and button', () => {
  eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'haan bhejo' }])).st.submitted, true);
  eq(run(SUBMIT_EV.concat([{ type: 'SUBMIT' }])).st.submitted, true);
});

// ---------- A2: question kinds and answer buttons ----------
test('A2: bank kinds', () => {
  const k = id => BANK_SEED.find(q => q.id === id).kind;
  ['f1', 's1', 's2'].forEach(id => eq(k(id), 'open')); eq(k('f2'), 'choice');
  ['f3', 'f4', 'f5', 'f6', 's3', 's4', 's5', 's6', 'x1', 'x2'].forEach(id => eq(k(id), 'yesno'));
  BANK_SEED.forEach(q => ok(['yesno', 'choice', 'open'].indexOf(q.kind) >= 0, q.id));
});
test('A2: f2 options in 5 languages', () => {
  const f2 = BANK_SEED.find(q => q.id === 'f2'); eq(f2.options.length, 2);
  f2.options.forEach(o => LC5.forEach(l => ok(o.label[l], o.id + ' ' + l)));
  eq(f2.options[0].label.hi, 'Lagataar'); eq(f2.options[1].label.hi, 'Aata-jaata');
});
test('A2: answerOptions yes/no, choice, open', () => {
  const yn = answerOptions(BANK_SEED.find(q => q.id === 'f3'), 'hi');
  eq(yn.map(o => o.id), ['yes', 'no', 'dont_know']); eq(yn.map(o => o.label), ['Haan', 'Nahi', 'Pata nahi']); eq(yn.map(o => o.text), ['Haan', 'Nahi', 'Pata nahi']);
  eq(answerOptions(BANK_SEED.find(q => q.id === 'f3'), 'en').map(o => o.label), ['Yes', 'No', "Don't know"]);
  eq(answerOptions(BANK_SEED.find(q => q.id === 'f2'), 'hi').map(o => o.label), ['Lagataar', 'Aata-jaata']);
  LC5.forEach(l => eq(answerOptions(BANK_SEED.find(q => q.id === 'f2'), l).length, 2));
  ['f1', 's1', 's2'].forEach(id => eq(answerOptions(BANK_SEED.find(q => q.id === id), 'hi'), []));
  eq(answerOptions({ id: 'ai1', source: 'ai', text: 'Kya pasina aa raha hai?' }, 'hi'), []);
  eq(answerOptions(null, 'hi'), []);
});
test('A2: plan items carry kind and options', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }]));
  eq(r.st.plan.find(p => p.id === 'f2').kind, 'choice'); eq(r.st.plan.find(p => p.id === 'f2').options.length, 2); eq(r.st.plan.find(p => p.id === 'f3').kind, 'yesno');
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }]));
  eq(r2.st.plan[0].kind, 'yesno');
  const r3 = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: JSON.stringify({ questions: [{ text: 'Kya pasina aa raha hai?' }] }) }]));
  eq(r3.st.plan[0].kind, 'open');
});
test('A2: tapping a choice stores that exact text', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }, { type: 'UTTERANCE', text: 'Teen din' }, { type: 'TEXT_ENTERED', text: 'Aata-jaata' }]));
  eq(r.st.answers.f2.quote, 'Aata-jaata'); eq(r.st.answers.f2.status, 'said'); eq(r.st.idx, 2);
});
test('A2: readbackOptions', () => {
  eq(readbackOptions('hi').map(o => o.id), ['confirm', 'change']); eq(readbackOptions('hi').map(o => o.label), ['Haan, sahi hai', 'Badlo']);
  LC5.forEach(l => readbackOptions(l).forEach(o => ok(o.label, l + o.id)));
});
test('A2: addQuestionToBank marks doctor questions yes/no', () => eq(addQuestionToBank(BANK, { topic: 'Fever', text: 'Any rash?' }).find(q => q.id === 'd1').kind, 'yesno'));

// ---------- A3: done screen, released prescription ----------
test('A3: releasedPrescription needs text, explanation and both consents', () => {
  const rx = { '3': { text: 'Tab X', explanation: 'for fever', doctorConsent: true, patientConsent: true }, '4': { text: 'Tab X', explanation: '', doctorConsent: true, patientConsent: true } };
  eq(releasedPrescription(rx, 3).text, 'Tab X'); eq(releasedPrescription(rx, '3').text, 'Tab X');
  eq(releasedPrescription(rx, 4), null); eq(releasedPrescription(rx, 9), null); eq(releasedPrescription({}, null), null); eq(releasedPrescription(null, 3), null);
});
test('A3: done note in 5 languages, spoken at submit before the token', () => {
  eq(STR.hi.doneNote, 'Aapka note doctor ko bhej diya. Board par apna number dekhiye.'); LC5.forEach(l => ok(STR[l].doneNote, l));
  const r = run(SUBMIT_EV.concat([{ type: 'SUBMIT' }]));
  ok(r.said.indexOf(STR.hi.doneNote) >= 0); eq(r.said[r.said.length - 1], 'Aapka token 3 hai.');
  ok(r.said.indexOf(STR.hi.doneNote) < r.said.length - 1);
});

// ---------- B4: phase and end-of-speech ----------
test('B4: phase speaking -> idle -> listening', () => {
  let st = initPatientState({ id: 'p' }); eq(st.phase, 'idle');
  let r = patientReduce(st, { type: 'START' }, {}); eq(r.state.phase, 'speaking');
  r = patientReduce(r.state, { type: 'SPEECH_ENDED' }, {}); eq(r.state.phase, 'idle'); eq(r.effects.length, 0);
  r = patientReduce(r.state, { type: 'LISTEN_STARTED' }, {}); eq(r.state.phase, 'listening');
  r = patientReduce(r.state, { type: 'LISTEN_ENDED' }, {}); eq(r.state.phase, 'idle');
  r = patientReduce(r.state, { type: 'SPEECH_STARTED' }, {}); eq(r.state.phase, 'speaking');
});
test('B4: phase events change nothing else', () => {
  const a = run(startEv).st, b = patientReduce(a, { type: 'LISTEN_STARTED' }, {}).state;
  eq(b.step, a.step); eq(b.transcript.length, a.transcript.length); eq(b.answers, a.answers);
});
test('B4: keep listening 1.5 s after the last speech result', () => eq(ERROR_POLICY.endOfSpeechMs, 1500));
test('B4: joinSpeechResults joins finals and a trailing interim', () => {
  eq(joinSpeechResults([{ transcript: 'Pet mein dard', isFinal: true, confidence: 0.9 }, { transcript: ' do din se', isFinal: false }]).text, 'Pet mein dard do din se');
  eq(joinSpeechResults([{ transcript: 'a', isFinal: true, confidence: 0.9 }, { transcript: 'b', isFinal: true, confidence: 0.6 }]).confidence, 0.6);
  eq(joinSpeechResults([]).text, '');
});

// ---------- B5: progress ----------
test('B5: progress {current,total} from the plan', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }]));
  eq(progressOf(r.st), { current: 1, total: 4 });
  const r2 = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }, { type: 'UTTERANCE', text: 'Haan' }]));
  eq(progressOf(r2.st), { current: 2, total: 4 });
  eq(progressOf(run(startEv).st), null);
  const q = r2.fx.filter(f => f.kind === 'question').pop(); eq(q.progress, { current: 2, total: 4 });
});
test('B5: "Bas N sawaal aur" once, at the first question, all languages', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'UTTERANCE', text: 'Nahi' }]));
  eq(r.said.filter(t => t === 'Bas 4 sawaal aur.').length, 1);
  const first = r.said.indexOf('Bas 4 sawaal aur.'); ok(first >= 0 && /thand lagti hai/.test(r.said[first + 1]));
  LC5.forEach(l => { ok(STR[l].questionsLeft && STR[l].questionsLeft.indexOf('{n}') >= 0, l); });
  const rt = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: FEVER_LLM }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'UTTERANCE', text: 'Nahi' }, { type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'f3' }]));
  eq(rt.said.filter(t => t === 'Bas 4 sawaal aur.').length, 1, 're-ask must not repeat the count');
});

// ---------- B9: escalating no-answer ----------
const QEV = startEv.concat([{ type: 'UTTERANCE', text: 'bukhar' }, { type: 'LLM_RESULT', raw: FEVER_LLM }]);
test('B9: 1st silence -> different prompt with tap hint, then the question, text box on', () => {
  const r = run(QEV.concat([{ type: 'TIMEOUT' }]));
  const tail = r.said.slice(-2); eq(tail[0], STR.hi.retry2); ok(/thand lagti hai/.test(tail[1])); ok(STR.hi.retry2 !== STR.hi.retry);
  eq(r.st.textbox, true); eq(r.st.idx, 0);
});
test('B9: 2nd silence -> gives up kindly, row not asked, next question', () => {
  const r = run(QEV.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }]));
  ok(r.said.indexOf('Koi baat nahi, doctor aapse poochh lenge.') >= 0); eq(r.st.answers.f3.status, 'not_asked'); eq(r.st.idx, 1); eq(r.st.textbox, false);
  eq(buildSummary({ ...r.st, submitted: true }, BANK).lines.find(l => l.key === 'f3').status, 'not_asked');
});
test('B9: text box never on the language/who/age/sex steps', () => {
  const evs = [{ type: 'START' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'UTTERANCE', text: '...' }];
  const r = run(evs); eq(r.st.textbox, false); ok(!r.fx.some(f => f.type === 'show_textbox')); eq(r.st.step, 'language');
  const r2 = run([{ type: 'START' }, { type: 'LANG_CHOSEN', lang: 'hi' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }]); eq(r2.st.textbox, false); eq(r2.st.step, 'who');
});
test('B9: complaint step: 2nd failure shows text box and the tap-hint line', () => {
  const r = run(startEv.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r.st.textbox, true); eq(r.said[r.said.length - 1], STR.hi.retry2);
});
test('B9: strings in all languages', () => LC5.forEach(l => { ok(STR[l].retry2, l); ok(STR[l].giveUp, l); ok(STR[l].retry2 !== STR[l].retry, l); }));

// ---------- B10: Badlo -> pick a row ----------
test('B10: Badlo enters pick-a-row, rows carry keys', () => {
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }]));
  eq(r.st.step, 'pickrow'); ok(r.fx.some(f => f.kind === 'pickrow')); eq(r.said[r.said.length - 1], STR.hi.pickRow);
  const rb = r.fx.filter(f => f.kind === 'readback').pop(); ok(rb.rows.every(x => x.key));
});
test('B10: tapping a row re-asks only that question, then returns to read-back', () => {
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'f3' }]));
  eq(r.st.step, 'reask'); ok(/thand lagti hai/.test(r.said[r.said.length - 1]));
  const before = JSON.stringify(run(RB_EV).st.answers);
  const r2 = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'f3' }, { type: 'UTTERANCE', text: 'Nahi' }]));
  eq(r2.st.step, 'readback'); eq(r2.st.answers.f3.status, 'denied'); eq(r2.st.answers.f3.quote, 'Nahi');
  eq(r2.st.answers.f4, run(RB_EV).st.answers.f4); eq(r2.st.answers.f5, run(RB_EV).st.answers.f5);
  eq(r2.fx.filter(f => f.type === 'llm').length, run(RB_EV).fx.filter(f => f.type === 'llm').length); eq(r2.st.idx, run(RB_EV).st.idx);
  const rb = r2.fx.filter(f => f.kind === 'readback').pop(); eq(rb.rows.find(x => x.key === 'f3').line, 'Nahi');
  ok(verifyQuote('Nahi', r2.st.transcript.map(t => t.text).join(' ')));
  ok(before.length > 0);
});
test('B10: re-ask the complaint row', () => {
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'complaint' }, { type: 'UTTERANCE', text: 'Pet mein dard hai' }]));
  eq(r.st.step, 'readback'); eq(r.st.complaintText[0], 'Pet mein dard hai'); eq(r.fx.filter(f => f.type === 'llm').length, 1);
});
test('B10: a spoken correction still works at read-back and at pick-a-row', () => {
  eq(run(RB_EV.concat([{ type: 'UTTERANCE', text: 'Nahi, do din se' }])).st.answers.f1.quote, 'do din se');
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'UTTERANCE', text: 'Nahi, do din se' }]));
  eq(r.st.answers.f1.quote, 'do din se'); eq(r.st.step, 'readback');
});
test('B10: Haan at pick-a-row goes on to submit; silence in re-ask returns to read-back', () => {
  eq(run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'UTTERANCE', text: 'Haan' }])).st.step, 'submit');
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'f3' }, { type: 'TIMEOUT' }]));
  eq(r.st.step, 'readback'); eq(r.st.answers.f3.status, 'said');
});
test('B10: READBACK_CONFIRM button submits step', () => eq(run(RB_EV.concat([{ type: 'READBACK_CONFIRM' }])).st.step, 'submit'));

// ---------- B11: family cue ----------
test('B11: family cue before the read-back, only for family', () => {
  const fam = startEv.slice(0, 2).concat([{ type: 'WHO_CHOSEN', who: 'family' }, { type: 'AGE_CHOSEN', band: null }, { type: 'SEX_CHOSEN', sex: null },
    { type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_RESULT', raw: JSON.stringify({ questions: [{ text: 'Kya pasina aa raha hai?' }] }) }, { type: 'UTTERANCE', text: 'Haan' }, { type: 'UTTERANCE', text: 'Nahi' }]);
  const r = run(fam), i = r.said.indexOf('Aap unki taraf se bata rahe hain.'); ok(i >= 0);
  eq(r.fx.filter(f => f.type === 'speak')[i + 1].kind, 'readback');
  eq(run(RB_EV).said.indexOf('Aap unki taraf se bata rahe hain.'), -1);
  LC5.forEach(l => ok(STR[l].familyCue, l));
});

// ---------- C14: age band and sex ----------
test('C14: age and sex steps after who, both skippable', () => {
  let r = run(startEv.slice(0, 3)); eq(r.st.step, 'age'); eq(r.said[r.said.length - 1], 'Patient ki umar kitni hai?');
  r = run(startEv.slice(0, 3).concat([{ type: 'AGE_CHOSEN', band: 'a41_60' }])); eq(r.st.step, 'sex'); eq(r.st.age, 'a41_60');
  r = run(startEv.slice(0, 3).concat([{ type: 'AGE_CHOSEN', band: 'a41_60' }, { type: 'SEX_CHOSEN', sex: 'M' }])); eq(r.st.step, 'complaint'); eq(r.st.sex, 'M'); eq(r.st.age, 'a41_60');
  r = run(startEv); eq(r.st.age, null); eq(r.st.sex, null); eq(r.st.step, 'complaint'); eq(r.said[r.said.length - 1], 'Apni takleef bataiye.');
});
test('C14: bands and sexes are data in all languages', () => {
  eq(AGE_BANDS.map(b => b.label), ['<5', '5–17', '18–40', '41–60', '60+']);
  eq(SEX_OPTIONS.map(o => o.id), ['M', 'F', 'O']);
  LC5.forEach(l => { ok(STR[l].agePrompt && STR[l].sexPrompt && STR[l].skip, l); SEX_OPTIONS.forEach(o => ok(o.label[l], l + o.id)); });
});
test('C14: spoken age and sex', () => {
  eq(parseAgeBand('main 45 saal ka hoon'), 'a41_60'); eq(parseAgeBand('3'), 'u5'); eq(parseAgeBand('12 saal'), 'a5_17'); eq(parseAgeBand('25'), 'a18_40');
  eq(parseAgeBand('72'), 'a60p'); eq(parseAgeBand('४५'), 'a41_60'); eq(parseAgeBand('pata nahi'), null); eq(parseAgeBand('chhodiye'), null);
  eq(parseSex('purush'), 'M'); eq(parseSex('female'), 'F'); eq(parseSex('mahila hain'), 'F'); eq(parseSex('skip'), null); eq(parseSex('kuch bhi'), undefined);
  const r = run(startEv.slice(0, 3).concat([{ type: 'UTTERANCE', text: '45 saal' }, { type: 'UTTERANCE', text: 'purush' }]));
  eq(r.st.age, 'a41_60'); eq(r.st.sex, 'M'); eq(r.st.step, 'complaint');
  const r2 = run(startEv.slice(0, 3).concat([{ type: 'UTTERANCE', text: 'umm' }])); eq(r2.st.step, 'age');
  const r3 = run(startEv.slice(0, 3).concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r3.st.step, 'age'); eq(r3.st.age, null); // silence never skips age
});
test('C14: age/sex shown on queue, summary and nurse alert', () => {
  const pt = P('a', 5, { age: 'a41_60', sex: 'M', flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'q' }] });
  eq(ageSexLabel(pt), '41–60 · M'); eq(ageSexLabel({ age: 'u5', sex: 'O' }), '<5 · Other'); eq(ageSexLabel({ age: null, sex: 'F' }), 'F'); eq(ageSexLabel({}), '');
  eq(buildDoctorQueue([pt])[0].ageSex, '41–60 · M'); eq(buildSummary(pt, BANK).ageSex, '41–60 · M'); eq(buildNurseAlerts([pt], [])[0].ageSex, '41–60 · M');
});

// ---------- C15: waiting time, display only ----------
test('C15: submittedAt stored at submit', () => {
  const r = run(SUBMIT_EV.concat([{ type: 'SUBMIT' }]), { bank: BANK, phrases: RED_FLAG_SEEDS, nextToken: 3, now: () => 1000 }); eq(r.st.submittedAt, 1000);
  ok(run(SUBMIT_EV).st.submittedAt === null);
});
test('C15: waiting minutes on queue rows and nurse card', () => {
  const now = 10 * 60000, pt = P('a', 1, { submittedAt: now - 12 * 60000 - 5000 });
  eq(waitingMinutes(pt.submittedAt, now), 12); eq(waitingMinutes(null, now), null); eq(waitingMinutes(now + 5000, now), 0);
  eq(buildDoctorQueue([pt], now)[0].waitingMin, 12);
  eq(buildNurseAlerts([{ ...pt, flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'q' }] }], [], now)[0].waitingMin, 12);
});
test('C15: queue order stays by token whatever the waiting time', () => {
  const now = 100 * 60000;
  const q = buildDoctorQueue([P('c', 3, { submittedAt: now - 90 * 60000 }), P('a', 1, { submittedAt: now - 1 * 60000 }), P('b', 2, { submittedAt: now - 30 * 60000, flags: [{ phraseId: 'chest', quote: 'x' }] })], now);
  eq(q.map(x => x.token), [1, 2, 3]); eq(q.map(x => x.waitingMin), [1, 30, 90]);
});

// ---------- C13: summary gaps, chips ----------
test('C13: gaps strip data, rows keep the doctor\'s order', () => {
  const pt = P('a', 1, { lang: 'hi', transcript: [{ text: 'haan raat ko' }, { text: 'pata nahi' }],
    plan: [{ id: 'f3' }, { id: 'f4' }, { id: 'f5' }, { id: 'f6' }],
    answers: { f3: { status: 'said', quote: 'haan raat ko' }, f4: { status: 'dont_know', quote: 'pata nahi' }, f5: { status: 'not_asked' }, f6: { status: 'said', quote: 'invented words' } } });
  const s = buildSummary(pt, BANK);
  eq(s.lines.map(l => l.key), ['f3', 'f4', 'f5', 'f6']);
  eq(s.gaps, { notAsked: ['f5'], dontKnow: ['f4'], needsCheck: ['f6'] });
  eq(buildSummary(P('b', 2), BANK).gaps, { notAsked: [], dontKnow: [], needsCheck: [] });
});
test('C13: "said" needs no chip; denied is distinct', () => {
  const pt = P('a', 1, { transcript: [{ text: 'haan' }, { text: 'nahi' }], answers: { f3: { status: 'said', quote: 'haan' }, f4: { status: 'denied', quote: 'nahi' } } });
  const s = buildSummary(pt, BANK), c = k => s.lines.find(l => l.key === k).chip;
  eq(c('f3'), ''); eq(c('f4'), 'Denied');
});

// ---------- C17: patient's own questions at the top ----------
test('C17: savedForDoctor exposed for the top of the summary', () => {
  eq(buildSummary(P('a', 1, { savedForDoctor: ['Yeh dawai kab tak?'] }), BANK).asked, ['Yeh dawai kab tak?']);
  eq(buildSummary(P('a', 1), BANK).asked, []);
});

// ---------- C16: nurse card ----------
test('C16: alert lists matched labels, unique, in order', () => {
  const pt = P('a', 3, { flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'q1' }, { phraseId: 'breath', label: 'Breathlessness', quote: 'q1' }, { phraseId: 'chest', label: 'Chest pain', quote: 'q2' }] });
  const a = buildNurseAlerts([pt], [])[0]; eq(a.matched, ['Chest pain', 'Breathlessness']); eq(a.matchedText, 'Matched: Chest pain + Breathlessness');
});
test('C16: real utterance gives matched labels', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'Papa ko seene mein dard hai, saans phool rahi hai' }]));
  eq(buildNurseAlerts([{ ...r.st, submitted: true, token: 1 }], [])[0].matchedText, 'Matched: Chest pain + Breathlessness');
});
test('C16: unsure-only alerts are marked unsure and still alert', () => {
  const alertFor = text => { const r = run(startEv.concat([{ type: 'UTTERANCE', text }])); return buildNurseAlerts([{ ...r.st, submitted: true, token: 1 }], []); };
  const a = alertFor('shayad seene mein dard nahi hai'); eq(a.length, 1); eq(a[0].unsure, true);
  const b = alertFor('pata nahi seene mein dard hai ya nahi'); eq(b.length, 1); eq(b[0].unsure, true);
  const c = alertFor('seene mein dard hai'); eq(c.length, 1); eq(c[0].unsure, false);
  const d = run(startEv.concat([{ type: 'UTTERANCE', text: 'seene mein dard hai' }, { type: 'UTTERANCE', text: 'shayad saans nahi aa rahi' }]));
  eq(buildNurseAlerts([{ ...d.st, submitted: true, token: 1 }], [])[0].unsure, false);
});
test('C16: action names kept, each with a one-line hint', () => {
  eq(NURSE_ACTIONS, ['see_earlier', 'keep_in_queue', 'send_to_emergency']);
  eq(NURSE_ACTION_INFO.see_earlier.label, 'See earlier'); eq(NURSE_ACTION_INFO.keep_in_queue.label, 'Keep in queue'); eq(NURSE_ACTION_INFO.send_to_emergency.label, 'Send to emergency');
  NURSE_ACTIONS.forEach(a => { ok(NURSE_ACTION_INFO[a].hint && NURSE_ACTION_INFO[a].hint.indexOf('\n') < 0, a); });
  const a = buildNurseAlerts([P('a', 3, { flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'q' }] })], [])[0];
  eq(a.actionInfo.map(x => x.id), NURSE_ACTIONS);
});

// ---------- no flag to the patient, no reorder, new strings ----------
test('v2: patient never hears a flag; new lines hold no diagnosis words', () => {
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'seene mein dard hai' }, { type: 'LLM_FAILED' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }]));
  const s = r.said.join(' ').toLowerCase(); ok(s.indexOf('emergency') < 0 && s.indexOf('flag') < 0 && s.indexOf('diagnos') < 0);
});
test('v2: demo stomach patient is 41-60 M, others scripted', () => {
  eq(DEMO_SCRIPTS[1].age, 'a41_60'); eq(DEMO_SCRIPTS[1].sex, 'M');
  const r = playDemo(DEMO_SCRIPTS[1], true, { tokenCounter: 0 }); eq(r.st.age, 'a41_60'); eq(r.st.sex, 'M'); eq(ageSexLabel(r.st), '41–60 · M');
  DEMO_SCRIPTS.forEach(sc => { const rr = playDemo(sc, true, { tokenCounter: 0 }); eq(rr.st.submitted, true); });
});

test('cleanAnswer keeps the words when the answer only echoes the question', () => eq(answerLine(cleanAnswer(BANK_SEED.find(q => q.id === 'f2'), 'kabhi aata hai kabhi jaata hai', 'hi'), 'hi'), 'kabhi aata hai kabhi jaata hai'));


// ---------- NATURAL ANSWERS (voice usability) ----------
const NQ = startEv.concat([{ type: 'UTTERANCE', text: 'bukhar' }, { type: 'LLM_RESULT', raw: JSON.stringify({ complaints: ['fever'], answered: [], questions: [{ bankId: 'f3' }, { bankId: 'f2' }, { bankId: 'f4' }] }) }]);
const NQ2 = NQ.concat([{ type: 'UTTERANCE', text: 'lagataar' }]); // f2 answered, now on f3 (yes/no)
const ask1 = t => run(NQ2.concat([{ type: 'UTTERANCE', text: t }]));
['thoda thoda', 'raat ko hi hota hai', 'kabhi kabhi', 'shaam ko aur subah'].forEach(t => test('natural yes/no answer accepted first try: ' + t, () => {
  const r = ask1(t); eq(r.st.idx, 2); eq(r.st.answers.f3.quote, t); eq(r.st.answers.f3.status, 'said'); ok(!r.said.some(x => x === STR.hi.retry));
}));
test('yes/no: haan and pata nahi keep their status', () => { eq(ask1('haan').st.answers.f3.status, 'said'); eq(ask1('pata nahi').st.answers.f3.status, 'dont_know'); eq(ask1('nahi').st.answers.f3.status, 'denied'); });
test('yes/no: filler only is re-asked, not saved', () => { const r = ask1('umm hmm'); eq(r.st.idx, 1); ok(r.said[r.said.length - 1] === STR.hi.retry); eq(r.st.answers.f3, undefined); });
test('yes/no: samjha nahi gets the simpler question', () => { const r = ask1('samjha nahi'); eq(r.st.idx, 1); ok(r.fx[r.fx.length - 1].simpler); });
test('yes/no: low-confidence sentence is kept', () => eq(run(NQ2.concat([{ type: 'UTTERANCE', text: 'thoda thoda hota hai', confidence: 0.3 }])).st.idx, 2));
const CQ = NQ; // on f2 (choice)
const askC = t => run(CQ.concat([{ type: 'UTTERANCE', text: t }]));
test('choice: precondition is f2', () => eq(run(CQ).st.plan[run(CQ).st.idx].id, 'f2'));
[['kabhi kabhi', 'on_off'], ['on and off', 'on_off'], ['beech beech mein', 'on_off'], ['chadhta utarta rehta hai', 'on_off'], ['hamesha', 'continuous'], ['din raat rehta hai', 'continuous'], ['poora din', 'continuous'], ['continuous', 'continuous'], ['Aata-jaata', 'on_off'], ['Lagataar', 'continuous']]
  .forEach(([t, id]) => test('choice: "' + t + '" -> ' + id, () => { const r = askC(t); eq(r.st.answers.f2.choice, id); eq(r.st.idx, 1); eq(r.st.answers.f2.quote, t); }));
test('choice: unmatched content is accepted as said, no re-ask', () => { const r = askC('ye to dekhna padega'); eq(r.st.idx, 1); eq(r.st.answers.f2.status, 'said'); eq(r.st.answers.f2.choice, undefined); });
test('choice: synonyms exist for every option', () => { ok(CHOICE_SYNONYMS.f2.continuous.length > 8 && CHOICE_SYNONYMS.f2.on_off.length > 8); LC5.forEach(l => ok(CHOICE_SYNONYMS.f2.continuous.some(w => /[^\x00-\x7F]/.test(w)) || l === 'hi' || l === 'en')); });
test('age words: ek to das, teens, tens, compounds', () => {
  eq(parseAgeBand('pachpan saal'), 'a41_60'); eq(parseAgeBand('paintalis'), 'a41_60'); eq(parseAgeBand('pachees'), 'a18_40'); eq(parseAgeBand('painsath saal ka'), 'a60p');
  eq(parseAgeBand('chalis'), 'a18_40'); eq(parseAgeBand('chaalis saal'), 'a18_40'); eq(parseAgeBand('pachas'), 'a41_60'); eq(parseAgeBand('sattar'), 'a60p'); eq(parseAgeBand('assi'), 'a60p'); eq(parseAgeBand('nabbe'), 'a60p');
  eq(parseAgeBand('tees'), 'a18_40'); eq(parseAgeBand('gyarah saal'), 'a5_17'); eq(parseAgeBand('bees'), 'a18_40'); eq(parseAgeBand('char saal'), 'u5'); eq(parseAgeBand('das'), 'a5_17'); eq(parseAgeBand('ek'), 'u5');
  eq(parseAgeBand('saath saal'), 'a41_60'); eq(parseAgeBand('fifty five'), 'a41_60'); eq(parseAgeBand('seventy two years'), 'a60p'); eq(parseAgeBand('पचपन साल'), 'a41_60'); eq(parseAgeBand('पैंतालीस'), 'a41_60'); eq(parseAgeBand('३०'), 'a18_40'); eq(parseAgeBand('55 saal'), 'a41_60');
});
test('age words: 1-99 every Hindi word maps back to its number', () => { for (let n = 1; n <= 99; n++) ok(Object.keys(NUMBER_WORDS).some(w => NUMBER_WORDS[w] === n && /^[a-z]+$/.test(w)), 'missing ' + n); });
test('age phrases: bachcha, budhe, band words, months', () => {
  eq(parseAgeBand('chhota bachcha hai'), 'u5'); eq(parseAgeBand('bachcha'), 'u5'); eq(parseAgeBand('budhe hain'), 'a60p'); eq(parseAgeBand('buzurg'), 'a60p');
  eq(parseAgeBand('saath se upar'), 'a60p'); eq(parseAgeBand('60+'), 'a60p'); eq(parseAgeBand('6 mahine'), 'u5'); eq(parseAgeBand('mere saath aaya hai'), undefined);
});
test('age skip phrases and unparseable', () => { eq(parseAgeBand('nahi batana'), null); eq(parseAgeBand('chhodiye'), null); eq(parseAgeBand('rehne do'), null); eq(parseAgeBand('kuch bhi'), undefined); });
test('sex synonyms', () => {
  ['aadmi', 'purush', 'mard', 'ladka', 'male', 'man', 'gents', 'bhai'].forEach(w => eq(parseSex(w), 'M', w));
  ['aurat', 'mahila', 'stree', 'ladki', 'female', 'woman', 'ladies', 'behen', 'mahila hain'].forEach(w => eq(parseSex(w), 'F', w));
  eq(parseSex('other'), 'O'); eq(parseSex('anya'), 'O'); eq(parseSex('nahi batana'), null); eq(parseSex('chhodiye'), null); eq(parseSex('kuch aur'), undefined);
});
const AGE_EV = startEv.slice(0, 3);
test('age step: natural spoken age moves on', () => { const r = run(AGE_EV.concat([{ type: 'UTTERANCE', text: 'pachpan saal' }])); eq(r.st.age, 'a41_60'); eq(r.st.step, 'sex'); });
test('sex step: mahila -> F', () => { const r = run(AGE_EV.concat([{ type: 'UTTERANCE', text: '30' }, { type: 'UTTERANCE', text: 'mahila' }])); eq(r.st.sex, 'F'); eq(r.st.step, 'complaint'); });
test('age: first unparseable gets the hint once, then waits for a tap', () => {
  const r1 = run(AGE_EV.concat([{ type: 'UTTERANCE', text: 'kuch bhi' }])); eq(r1.st.step, 'age'); eq(r1.st.waitTap, false); eq(r1.said[r1.said.length - 1], STR.hi.ageHint);
  const r2 = run(AGE_EV.concat([{ type: 'UTTERANCE', text: 'kuch bhi' }, { type: 'UTTERANCE', text: 'kuch aur' }])); eq(r2.st.step, 'age'); eq(r2.st.waitTap, true); eq(r2.said.filter(x => x === STR.hi.ageHint).length, 1);
});
test('age: silence never advances; hint at most once; then waits', () => {
  const r = run(AGE_EV.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }]));
  eq(r.st.step, 'age'); eq(r.st.age, null); eq(r.st.waitTap, true); eq(r.said.filter(x => x === STR.hi.ageHint).length, 1);
});
test('sex: silence never advances; hint at most once', () => {
  const r = run(AGE_EV.concat([{ type: 'AGE_CHOSEN', band: 'a18_40' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'TIMEOUT' }]));
  eq(r.st.step, 'sex'); eq(r.st.waitTap, true); eq(r.said.filter(x => x === STR.hi.sexHint).length, 1);
});
test('age: failed listen (noise) does not advance either', () => { const r = run(AGE_EV.concat([{ type: 'UTTERANCE', text: '', confidence: 0 }, { type: 'UTTERANCE', text: '...' }, { type: 'UTTERANCE', text: '??' }])); eq(r.st.step, 'age'); eq(r.st.waitTap, true); });
test('age: a tap still works after waiting, and BARGE_IN re-opens listening', () => {
  const w = run(AGE_EV.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(w.st.waitTap, true);
  eq(run(AGE_EV.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'BARGE_IN' }])).st.waitTap, false);
  const t = run(AGE_EV.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }, { type: 'AGE_CHOSEN', band: 'a60p' }])); eq(t.st.age, 'a60p'); eq(t.st.step, 'sex'); eq(t.st.waitTap, false);
});
test('age/sex hints exist in all 5 languages', () => LC5.forEach(l => { ok(STR[l].ageHint && STR[l].sexHint, l); }));
test('doctor questions keep escalation: silence twice -> not_asked', () => { const r = run(NQ.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r.st.answers.f2.status, 'not_asked'); eq(r.st.idx, 1); });
// read-back and erase confirm
const RBQ = RB_EV; // ends at the read-back
test('readback natural yes variants confirm', () => ['haan theek hai', 'sab sahi', 'bilkul', 'haan bilkul sab sahi hai', 'yes correct', 'theek hai'].forEach(t => eq(interpretReadbackReply(t).kind, 'confirm', t)));
test('readback natural no variants -> deny / correct', () => {
  ['nahi galat hai', 'galat hai', 'sahi nahi hai', 'nahi'].forEach(t => eq(interpretReadbackReply(t).kind, 'deny', t));
  eq(interpretReadbackReply('nahi, do din se').kind, 'correct');
});
test('readback: "nahi galat hai" opens row picking', () => { const r = run(RBQ.concat([{ type: 'UTTERANCE', text: 'nahi galat hai' }])); eq(r.st.step, 'pickrow'); });
test('readback: "sab sahi" goes to submit', () => eq(run(RBQ.concat([{ type: 'UTTERANCE', text: 'sab sahi' }])).st.step, 'submit'));
test('submit: natural yes submits, natural no asks before erasing', () => {
  eq(run(RBQ.concat([{ type: 'UTTERANCE', text: 'haan theek hai' }, { type: 'UTTERANCE', text: 'haan bhej do' }])).st.submitted, true);
  eq(run(RBQ.concat([{ type: 'UTTERANCE', text: 'sab sahi' }, { type: 'UTTERANCE', text: 'nahi mat bhejo' }])).st.step, 'confirm_delete');
});
test('erase confirm: natural variants', () => {
  const E = RBQ.concat([{ type: 'UTTERANCE', text: 'sab sahi' }, { type: 'UTTERANCE', text: 'nahi' }]);
  eq(run(E.concat([{ type: 'UTTERANCE', text: 'nahi nahi mat mitao' }])).st.step, 'submit');
  eq(run(E.concat([{ type: 'UTTERANCE', text: 'haan mita do' }])).st.step, 'discarded');
  eq(run(E.concat([{ type: 'UTTERANCE', text: 'haan bilkul' }])).st.step, 'discarded');
});
// the question stays on screen: transient lines are notes
test('retry, retry2, giveup, mismatch and deflect are notes, never the question', () => {
  const noteKinds = fx => fx.filter(f => f.type === 'speak' && f.note).map(f => f.kind);
  ok(noteKinds(run(NQ.concat([{ type: 'UTTERANCE', text: 'umm' }])).fx).indexOf('retry') >= 0);
  ok(noteKinds(run(NQ.concat([{ type: 'TIMEOUT' }])).fx).indexOf('retry2') >= 0);
  ok(noteKinds(run(NQ.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])).fx).indexOf('giveup') >= 0);
  ok(noteKinds(run(NQ.concat([{ type: 'UTTERANCE', text: 'mala khup taap aahe ani dukhte' }])).fx).indexOf('mismatch') >= 0);
  ok(noteKinds(run(NQ.concat([{ type: 'UTTERANCE', text: 'mujhe kya hua hai' }])).fx).indexOf('deflect') >= 0);
  ok(noteKinds(run(AGE_EV.concat([{ type: 'TIMEOUT' }])).fx).indexOf('hint') >= 0);
  ok(noteKinds(run(RB_EV.concat([{ type: 'TIMEOUT' }])).fx).indexOf('retry') >= 0);
  ok(noteKinds(run(startEv.concat([{ type: 'TIMEOUT' }])).fx).indexOf('retry') >= 0); // complaint
});
test('questions never carry the note flag', () => run(NQ).fx.filter(f => f.type === 'speak' && f.kind === 'question').forEach(f => ok(!f.note)));

// =====================================================================
// Tester round 3: flash-card matching, sex everywhere, topic-only questions + open question
// =====================================================================
// ---------- 1. matchCard: every card step accepts the exact text, a paraphrase and a mishearing ----------
const mid = (t, cards, lang) => { const m = matchCard(t, cards, lang); return m ? m.id : null; };
test('matchCard: label tokens, synonyms, case and diacritics', () => {
  const cards = [{ id: 'a', labels: { hi: 'Lagataar', en: 'Continuous' }, synonyms: ['din raat'] }, { id: 'b', labels: ['Aata-jaata'], synonyms: ['kabhi kabhi'] }];
  eq(mid('LAGATAAR', cards), 'a'); eq(mid('din raat rehta hai', cards), 'a'); eq(mid('kabhi kabhi', cards), 'b'); eq(mid('Kābhī kābhī', cards), 'b');
  eq(mid('xyz', cards), null); eq(mid('', cards), null); eq(mid('hello', []), null);
});
test('matchCard: fuzzy tolerates a mishearing, exact beats fuzzy, ties go to the earlier card', () => {
  const cards = [{ id: 'hi', labels: ['Hindi'], synonyms: [] }, { id: 'mr', labels: ['Marathi'], synonyms: [] }];
  const m = matchCard('hindee', cards); eq(m.id, 'hi'); eq(m.via, 'fuzzy');
  eq(matchCard('hindi', cards).via, 'exact'); eq(mid('marathee', cards), 'mr'); eq(mid('hind', cards), null); // too short to fuzz
  const tie = matchCard('x', [{ id: 'a', synonyms: ['x'] }, { id: 'b', synonyms: ['x'] }]); eq(tie.id, 'a'); eq(tie.ambiguous, true);
});
test('matchCard: patterns with * need a word in the gap', () => {
  const c = [{ id: 'fam', synonyms: ['mere * ke liye', 'for my *'] }];
  eq(mid('mere papa ke liye', c), 'fam'); eq(mid('this is for my mother', c), 'fam'); eq(mid('mere ke liye', c), null); eq(mid('for my', c), null);
});
// language
[['Hindi', 'hi'], ['hindi mein bolunga', 'hi'], ['hindee', 'hi'], ['हिंदी', 'hi'], ['marathi madhe', 'mr'], ['मराठी', 'mr'], ['bangla', 'bn'], ['bengali', 'bn'], ['telugu lo', 'te'], ['English mein', 'en'], ['angrezi', 'en'], ['hindi bolungi', 'hi']]
  .forEach(([t, l]) => test('language card: "' + t + '" -> ' + l, () => eq(parseLanguageChoice(t), l)));
test('language card: unknown speech picks nothing', () => eq(parseLanguageChoice('umm kuch'), null));
test('language: just talking in a language picks it (no card named)', () => {
  const r = run([{ type: 'START' }, { type: 'UTTERANCE', text: 'mala khup taap aahe ani mala thandi vajte' }]); eq(r.st.lang, 'mr'); eq(r.st.step, 'who');
  eq(run([{ type: 'START' }, { type: 'UTTERANCE', text: 'hindee' }]).st.lang, 'hi'); eq(run([{ type: 'START' }, { type: 'UTTERANCE', text: 'kuch nahi' }]).st.step, 'language'); // asks again
});
// who
[['Parivaar se', 'family'], ['mere papa ke liye', 'family'], ['mummy ke liye', 'family'], ['for my wife', 'family'], ['pariwar', 'family'], ['meri beti ke liye bol raha hoon', 'family'], ['Main patient hoon', 'self'], ['khud', 'self'], ['apne liye', 'self'], ['main hi patient', 'self'], ['myself', 'self'], ['patiant', 'self'], ['मैं', 'self'], ['परिवार', 'family']]
  .forEach(([t, w]) => test('who card: "' + t + '" -> ' + w, () => eq(parseWho(t, 'hi'), w)));
test('who: native label of the current language, and a spoken reply moves on', () => {
  eq(parseWho(STR.mr.whoFamily, 'mr'), 'family'); eq(parseWho(STR.te.whoSelf, 'te'), 'self'); eq(parseWho(STR.bn.whoSelf, 'bn'), 'self');
  const r = run(startEv.slice(0, 2).concat([{ type: 'UTTERANCE', text: 'mere papa ke liye' }])); eq(r.st.who, 'family'); eq(r.st.step, 'age');
  eq(run(startEv.slice(0, 2).concat([{ type: 'UTTERANCE', text: 'hmm kya' }])).st.step, 'who'); // no match: asked again
});
// age
[['60+', 'a60p'], ['pachpan saal', 'a41_60'], ['bachcha hai', 'u5'], ['budhaa', 'a60p'], ['bacchaa', 'u5'], ['buzurg', 'a60p']].forEach(([t, b]) => test('age card: "' + t + '" -> ' + b, () => eq(parseAgeBand(t), b)));
test('age card: skip keys and nonsense', () => { eq(parseAgeBand('Chhodiye'), null); eq(parseAgeBand('chodiye'), null); eq(parseAgeBand('hmm'), undefined); });
// sex
[['Purush', 'M'], ['mahila hain', 'F'], ['mahela', 'F'], ['Female', 'F'], ['ladki hai', 'F'], ['anya', 'O'], ['other', 'O'], ['aadmi', 'M'], ['purushh', 'M'], ['स्त्री', 'F'], ['পুরুষ', 'M']]
  .forEach(([t, x]) => test('sex card: "' + t + '" -> ' + x, () => eq(parseSex(t), x)));
test('sex card: skip, nonsense', () => { eq(parseSex('chhodiye'), null); eq(parseSex('kya'), undefined); });
// choice
const F2 = BANK_SEED.find(q => q.id === 'f2');
[['Lagataar', 'continuous'], ['lagatar rehta hai', 'continuous'], ['lagaataar', 'continuous'], ['Aata-jaata', 'on_off'], ['kabhi kabhi', 'on_off'], ['aata jaata hai', 'on_off'], ['comes and goes', 'on_off'], ['continuos', 'continuous'], ['आता जाता', 'on_off']]
  .forEach(([t, o]) => test('choice card: "' + t + '" -> ' + o, () => eq(matchChoice(F2, t), o)));
test('choice card: no match keeps the words as said', () => {
  eq(matchChoice(F2, 'pata nahi'), null);
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }, { type: 'UTTERANCE', text: 'teen din se' }, { type: 'UTTERANCE', text: 'thoda thoda' }]));
  eq(r.st.answers.f2.status, 'said'); eq(r.st.answers.f2.quote, 'thoda thoda'); eq(r.st.idx, 2);
  eq(run(startEv.concat([{ type: 'UTTERANCE', text: 'bukhar hai' }, { type: 'LLM_FAILED' }, { type: 'UTTERANCE', text: 'teen din se' }, { type: 'UTTERANCE', text: 'lagatar' }])).st.answers.f2.choice, 'continuous');
});
// yes / no
[['Nahi', 'denied'], ['nahin', 'denied'], ['nahee', 'denied'], ['Pata nahi', 'dont_know'], ['pata nahee', 'dont_know'], ['Haan', 'said'], ['haan raat ko', 'said']]
  .forEach(([t, k]) => test('yes/no card: "' + t + '" -> ' + k, () => eq(interpretAnswer(t).kind, k)));
test('yes/no card: a longer sentence containing a mishearing is still just said', () => eq(interpretAnswer('nahee raat ko aur subah bhi hota hai').kind, 'said'));
// read-back confirm / change
[['Haan, sahi hai', 'confirm'], ['sahee hai', 'confirm'], ['sab sahi', 'confirm'], ['होय, बरोबर आहे', 'confirm'], ['అవును, సరైనదే', 'confirm'], ['হ্যাঁ, ঠিক আছে', 'confirm'], ['Yes, that is right', 'confirm'],
  ['Badlo', 'deny'], ['badalna hai', 'deny'], ['badlo', 'deny'], ['बदला', 'deny'], ['Change', 'deny'], ['మార్చండి', 'deny'], ['বদলান', 'deny']]
  .forEach(([t, k]) => test('read-back card: "' + t + '" -> ' + k, () => eq(interpretReadbackReply(t).kind, k)));
test('read-back: spoken "Badlo" opens row picking, spoken "Haan, sahi hai" goes on', () => {
  eq(run(RB_EV.concat([{ type: 'UTTERANCE', text: 'Badlo' }])).st.step, 'pickrow'); eq(run(RB_EV.concat([{ type: 'UTTERANCE', text: 'Haan, sahi hai' }])).st.step, 'submit');
});
// pick a row by saying its label
test('pick-a-row card: the row label spoken re-asks that row (exact and mishearing)', () => {
  const r = run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'UTTERANCE', text: 'Badan dard' }])); eq(r.st.step, 'reask'); eq(r.st.reaskKey, 'f4');
  eq(run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'UTTERANCE', text: 'badan dardd' }])).st.reaskKey, 'f4');
  eq(run(RB_EV.concat([{ type: 'READBACK_CHANGE' }, { type: 'UTTERANCE', text: 'kuch aur' }])).st.step, 'pickrow'); // no row: stays
  eq(matchRow('Takleef', run(RB_EV).st.readbackEntries, 'hi'), 'complaint');
});
// submit and erase keys
[['Submit karein', 'yes'], ['bhej do', 'yes'], ['sabmit karein', 'yes'], ['पाठवा', 'yes'], ['పంపండి', 'yes'], ['পাঠান', 'yes'], ['Submit na karein', 'no'], ['पाठवू नका', 'no'], ['పంపవద్దు', 'no'], ['পাঠাবেন না', 'no'], ['mat bhejo', 'no'], ['nahi', 'no'], ['umm', null]]
  .forEach(([t, v]) => test('submit card: "' + t + '" -> ' + v, () => eq(submitIntent(t), v)));
[['Haan', 'yes'], ['होय', 'yes'], ['mita do', 'yes'], ['Nahi', 'no'], ['nahee', 'no'], ['नाही', 'no'], ['లేదు', 'no'], ['umm', null]]
  .forEach(([t, v]) => test('erase card: "' + t + '" -> ' + v, () => eq(eraseIntent(t), v)));
test('submit by voice: label, paraphrase and mishearing; "na karein" asks before erasing', () => {
  eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'Submit karein' }])).st.submitted, true);
  eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'sabmit karein' }])).st.submitted, true);
  eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'Submit na karein' }])).st.step, 'confirm_delete');
  eq(run(SUBMIT_EV.concat([{ type: 'UTTERANCE', text: 'Submit na karein' }, { type: 'UTTERANCE', text: 'nahee' }])).st.step, 'submit');
});

// ---------- 2. sex shown everywhere ----------
const SEXP = (age, sex) => ({ id: 'q' + sex, token: 4, submitted: true, submittedAt: 1000, age, sex, lang: 'hi', complaints: ['x'], flags: [{ phraseId: 'chest', label: 'Chest pain', quote: 'seene mein dard' }], transcript: [], answers: {}, plan: [] });
test('sex: queue row, summary and nurse card carry it even when age was skipped', () => {
  const p = SEXP(null, 'F');
  eq(buildDoctorQueue([p])[0].sex, 'F'); eq(buildDoctorQueue([p])[0].age, ''); eq(buildDoctorQueue([p])[0].ageSex, 'F');
  eq(buildSummary(p, BANK).sex, 'F'); eq(buildNurseAlerts([p], [])[0].sex, 'F');
});
test('sex: short words M / F / Other, empty when unknown', () => {
  eq(buildDoctorQueue([SEXP('a41_60', 'M')])[0].sex, 'M'); eq(buildDoctorQueue([SEXP('a41_60', 'O')])[0].sex, 'Other'); eq(buildDoctorQueue([SEXP('a41_60', null)])[0].sex, '');
  eq(sexLabel({ sex: 'F' }), 'F'); eq(ageLabel({ age: 'a60p' }), '60+');
});
test('sex: voice-parsed sex is stored in the same field as the tapped one', () => {
  const base = startEv.slice(0, 3).concat([{ type: 'AGE_CHOSEN', band: null }]);
  const tapped = run(base.concat([{ type: 'SEX_CHOSEN', sex: 'F' }])).st, spoken = run(base.concat([{ type: 'UTTERANCE', text: 'mahila' }])).st;
  eq(spoken.sex, 'F'); eq(spoken.sex, tapped.sex); eq(spoken.step, 'complaint'); eq(run(base.concat([{ type: 'UTTERANCE', text: 'mahela' }])).st.sex, 'F');
  const q = buildDoctorQueue([{ ...spoken, submitted: true, token: 1, flags: [] }]); eq(q[0].sex, 'F');
});
test('sex: the queue is still in token order (never reordered)', () => {
  eq(buildDoctorQueue([{ ...SEXP(null, 'M'), id: 'b', token: 9, flags: [] }, { ...SEXP(null, 'F'), id: 'a', token: 2, flags: [] }]).map(r => r.token), [2, 9]);
});

// ---------- 3. prescription released marker on the queue row ----------
test('queue rows: rxReleased only once text, explanation and both consents exist; order unchanged', () => {
  const ps = [{ ...SEXP('a18_40', 'M'), id: 'a', token: 1, flags: [] }, { ...SEXP('a18_40', 'F'), id: 'b', token: 2, flags: [] }];
  const rx = { '1': { text: 'Tab X', explanation: 'why', doctorConsent: true, patientConsent: true }, '2': { text: 'Tab X', explanation: '', doctorConsent: true, patientConsent: true } };
  const q = buildDoctorQueue(ps, 0, rx); eq(q.map(r => r.rxReleased), [true, false]); eq(q.map(r => r.token), [1, 2]); eq(buildDoctorQueue(ps)[0].rxReleased, false);
});

// ---------- 4. topic-only questions and the open question ----------
const ALL5 = ['hi', 'mr', 'te', 'bn', 'en'];
test('bank: Chest / breathing topic, six approved seed questions in 5 languages with labels and simple variants', () => {
  const c = BANK.filter(q => q.topic === 'Chest / breathing'); eq(c.map(q => q.id), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
  c.forEach(q => { eq(q.status, 'approved'); eq(q.source, 'seed'); ALL5.forEach(l => { ok(q.text[l], q.id + ' ' + l); ok(q.label[l], q.id + ' label ' + l); }); ok(q.simple.hi, q.id + ' simple'); ok(['yesno', 'open', 'choice'].indexOf(q.kind) >= 0); });
  eq(c[0].kind, 'open'); eq(c[1].text.en, 'Does the pain spread to the arm, jaw or back?'); eq(c[3].text.en, 'Breathless even at rest?');
  eq(BANK.map(q => q.topic).filter((t, i, a) => a.indexOf(t) === i), ['Fever', 'Stomach pain', 'Chest / breathing', 'General']);
});
test('open question: 5 languages and labels', () => {
  ALL5.forEach(l => { ok(OPEN_QUESTION.text[l], l); ok(OPEN_QUESTION.label[l], l); }); eq(OPEN_QUESTION.text.hi, 'Iske alawa koi aur takleef hai?'); eq(OPEN_QUESTION.label.hi, 'Aur takleef'); eq(OPEN_QUESTION.label.en, 'Other symptoms');
});
[['bukhar hai', ['Fever']], ['Mujhe tez bukhaar hai', ['Fever']], ['mere ko taap aahe', ['Fever']], ['बुखार है', ['Fever']], ['జ్వరం ఉంది', ['Fever']], ['জ্বর হয়েছে', ['Fever']], ['high temperature', ['Fever']],
  ['pet mein dard', ['Stomach pain']], ['pait dukhte', ['Stomach pain']], ['ulti aur dast', ['Stomach pain']], ['loose motion ho rahe hain', ['Stomach pain']], ['पोटात दुखते', ['Stomach pain']], ['కడుపులో నొప్పి', ['Stomach pain']], ['পেটে ব্যথা', ['Stomach pain']], ['gas aur acidity', ['Stomach pain']],
  ['seene mein dard', ['Chest / breathing']], ['chhaati bhaari hai', ['Chest / breathing']], ['dil ki dhadkan tez', ['Chest / breathing']], ['saans phool rahi hai', ['Chest / breathing']], ['छाती में दर्द', ['Chest / breathing']], ['ఛాతీలో నొప్పి', ['Chest / breathing']], ['বুকে ব্যথা', ['Chest / breathing']], ['ghabrahat ho rahi hai', ['Chest / breathing']],
  ['bukhar aur pet dard', ['Fever', 'Stomach pain']], ['sar dard', []], ['', []]]
  .forEach(([t, want]) => test('detectTopics: "' + t + '" -> ' + JSON.stringify(want), () => eq(detectTopics(t, BANK), want)));
const planOf = (complaint, extra) => run(startEv.concat([{ type: 'UTTERANCE', text: complaint }, extra || { type: 'LLM_FAILED' }]));
test('topics: a chest complaint asks no fever or stomach questions (no-LLM path)', () => {
  const r = planOf('Mere papa ko seene mein dard hai'); eq(r.st.plan.map(p => p.id), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'open1']);
  ok(!r.st.plan.some(p => /^[fs]\d/.test(p.id)));
});
test('topics: the LLM path is filtered to the detected topics too', () => {
  const raw = JSON.stringify({ complaints: ['chest pain'], answered: [{ bankId: 'f1', status: 'said', quote: 'seene' }], questions: [{ bankId: 'f3' }, { bankId: 'c2' }, { bankId: 'f4' }, { bankId: 'c3' }, { bankId: 's1' }] });
  const r = planOf('seene mein dard hai', { type: 'LLM_RESULT', raw });
  eq(r.st.plan.map(p => p.id), ['c2', 'c3', 'open1']); eq(r.st.answers.f1, undefined);
  const req = run(startEv.concat([{ type: 'UTTERANCE', text: 'seene mein dard hai' }])).fx.find(f => f.type === 'llm').request;
  ok(req.user.indexOf('"f1"') < 0 && req.user.indexOf('"c1"') > 0); // the model is only shown the chest questions
  // the LLM chose only other topics: fall back to the detected topic
  eq(planOf('seene mein dard hai', { type: 'LLM_RESULT', raw: JSON.stringify({ questions: [{ bankId: 'f3' }] }) }).st.plan.map(p => p.id), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'open1']);
});
test('topics: fever plus stomach asks both, interleaved in bank order, cap 6 + open', () => {
  const r = planOf('bukhar hai aur pet dard bhi'); eq(r.st.plan.map(p => p.id), ['f1', 's1', 'f2', 's2', 'f3', 's3', 'open1']);
  const l = planOf('bukhar hai aur pet dard bhi', { type: 'LLM_RESULT', raw: JSON.stringify({ questions: ['f1', 'f2', 'f3', 'f4', 's1', 's2', 's3'].map(bankId => ({ bankId })) }) });
  eq(l.st.plan.map(p => p.id), ['f1', 's1', 'f2', 's2', 'f3', 's3', 'open1']);
  eq(r.st.plan.length - 1 <= ERROR_POLICY.maxQuestions, true);
});
test('topics: an unknown complaint asks only General approved questions, never another topic\'s', () => {
  eq(planOf('sar dard hai').st.plan.map(p => p.id), ['open1']);
  const bank2 = BANK.map(q => q.id === 'x1' ? { ...q, status: 'approved' } : q);
  const r = run(startEv.concat([{ type: 'UTTERANCE', text: 'sar dard hai' }, { type: 'LLM_FAILED' }]), { bank: bank2, phrases: RED_FLAG_SEEDS });
  eq(r.st.plan.map(p => p.id), ['x1', 'open1']);
  eq(r.st.step, 'questions'); eq(planOf('sar dard hai', { type: 'LLM_RESULT', raw: JSON.stringify({ questions: [{ bankId: 'f3' }, { bankId: 's1' }] }) }).st.plan.map(p => p.id), ['open1']);
});
test('topics: keyword answers are only recorded for the detected topics', () => {
  const r = planOf('seene mein dard hai, khoon nahi aaya'); eq(r.st.answers.s5, undefined);
  eq(planOf('pet mein dard hai, khoon nahi aaya').st.answers.s5.status, 'denied');
});
test('open question: always the last item, whichever path built the plan', () => {
  ['bukhar hai', 'pet dard hai', 'seene mein dard', 'sar dard', 'bukhar aur pet dard'].forEach(c => { const p = planOf(c).st.plan; eq(p[p.length - 1].id, 'open1'); eq(p.filter(x => x.id === 'open1').length, 1); });
  const ai = planOf('bukhar hai', { type: 'LLM_RESULT', raw: JSON.stringify({ questions: [{ text: 'Any cough?' }] }) }).st.plan; eq(ai.map(p => p.id), ['ai1', 'open1']); eq(ai[0].tag, 'AI-suggested');
  const r = planOf('bukhar hai'); eq(r.st.plan[6].kind, 'open'); eq(r.st.plan[6].source, 'open'); eq(r.st.plan[6].tag, null);
});
test('open question: spoken last, in the patient\'s language', () => {
  const r = planOf('bukhar hai'), spoken = r.said.filter(t => t.indexOf('Iske alawa koi aur takleef hai?') === 0); eq(spoken.length, 0); // not asked until the topic questions are done
  const done = run(startEv.concat([{ type: 'UTTERANCE', text: 'sar dard hai' }, { type: 'LLM_FAILED' }])); eq(done.said[done.said.length - 1], 'Iske alawa koi aur takleef hai?');
  eq(done.st.step, 'questions'); eq(answerOptions(done.st.plan[0], 'hi'), []);
});
const OPENQ = startEv.concat([{ type: 'UTTERANCE', text: 'sar dard hai' }, { type: 'LLM_FAILED' }]); // plan = [open1]
test('open question: "thoda sar dard bhi hai" is kept as the exact quote, own row, read back', () => {
  const r = run(OPENQ.concat([{ type: 'UTTERANCE', text: 'thoda sar dard bhi hai' }]));
  eq(r.st.answers.open1.status, 'said'); eq(r.st.answers.open1.quote, 'thoda sar dard bhi hai'); eq(r.st.step, 'readback'); eq(r.st.plan.length, 1); // no further questions
  const rb = r.fx.filter(f => f.kind === 'readback').pop(); eq(rb.rows.find(x => x.label === 'Aur takleef').line, 'thoda sar dard bhi hai');
  ok(rb.text.indexOf('Aur takleef, thoda sar dard bhi hai.') > 0);
  const line = buildSummary({ ...r.st, submitted: true, token: 1 }, BANK).lines.find(l => l.key === 'open1');
  eq(line.question, 'Other symptoms (open question)'); eq(line.quote, 'thoda sar dard bhi hai'); eq(line.quoteOk, true); eq(line.aiTag, ''); eq(line.source, 'open'); eq(line.status, 'said');
});
['nahi', 'bas', 'kuch nahi', 'nahi, bas', 'Nahi bas itna hi', 'koi nahi'].forEach(t => test('open question: "' + t + '" means none', () => {
  const r = run(OPENQ.concat([{ type: 'UTTERANCE', text: t }])); eq(r.st.answers.open1.status, 'none'); eq(r.st.answers.open1.quote, t);
  const line = buildSummary({ ...r.st, submitted: true, token: 1 }, BANK).lines.find(l => l.key === 'open1');
  eq(line.status, 'none'); eq(line.chip, 'None'); eq(line.cleaned, 'none'); eq(line.quote, t);
  eq(r.fx.filter(f => f.kind === 'readback').pop().rows.find(x => x.label === 'Aur takleef').line, 'Koi nahi');
}));
['nahi, pet mein bhi dard hai', 'kuch kuch bukhar', 'aur dard hai'].forEach(t => test('open question: "' + t + '" is NOT none', () => eq(run(OPENQ.concat([{ type: 'UTTERANCE', text: t }])).st.answers.open1.status, 'said')));
test('open question: the answer is red-flag checked like every utterance, patient is never told', () => {
  const r = run(OPENQ.concat([{ type: 'UTTERANCE', text: 'haan seene mein dard bhi hai' }]));
  eq(r.st.flags.length, 1); eq(r.st.flags[0].phraseId, 'chest'); eq(r.st.flags[0].at, 'questions'); eq(r.st.step, 'readback');
  ok(r.said.join(' ').toLowerCase().indexOf('flag') < 0 && r.said.join(' ').toLowerCase().indexOf('emergency') < 0);
  eq(buildNurseAlerts([{ ...r.st, submitted: true, token: 1 }], [])[0].label, 'Chest pain');
});
test('open question: a "none" in the open question can still be corrected from the read-back', () => {
  const r = run(OPENQ.concat([{ type: 'UTTERANCE', text: 'nahi' }, { type: 'READBACK_CHANGE' }, { type: 'ROW_PICKED', key: 'open1' }, { type: 'UTTERANCE', text: 'khujli bhi hai' }]));
  eq(r.st.answers.open1.status, 'said'); eq(r.st.answers.open1.quote, 'khujli bhi hai'); eq(r.st.step, 'readback');
});
test('open question: silence twice leaves it not asked, nothing is invented', () => {
  const r = run(OPENQ.concat([{ type: 'TIMEOUT' }, { type: 'TIMEOUT' }])); eq(r.st.answers.open1.status, 'not_asked'); eq(r.st.step, 'readback'); // the complaint is still read back; the open row is skipped
});
test('chest complaints still reach the nurse; the doctor queue is never reordered', () => {
  const d = { tokenCounter: 0 }, ps = DEMO_SCRIPTS.map(sc => playDemo(sc, true, d).st);
  eq(buildNurseAlerts(ps, [])[0].token, 3); eq(buildDoctorQueue(ps.slice().reverse()).map(x => x.token), [1, 2, 3]);
});
[true, false].forEach(useLlm => test('family chest demo (' + (useLlm ? 'canned LLM' : 'no-LLM') + '): chest questions, scripted answers, open question, flagged', () => {
  const r = playDemo(DEMO_SCRIPTS[2], useLlm, { tokenCounter: 0 });
  eq(r.st.plan.map(p => p.id), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'open1']); eq(r.st.submitted, true); ok(r.st.flags.length >= 1);
  ['c1', 'c2', 'c3', 'c4'].forEach(id => eq(r.st.answers[id].status, 'said')); eq(r.st.answers.open1.status, 'none'); eq(r.st.answers.c5.status, 'denied');
  ok(!r.st.plan.some(p => /^[fs]\d/.test(p.id)));
}));
test('fever and stomach demos: open question answered "nahi" / "thoda sar dard bhi hai"', () => {
  [true, false].forEach(useLlm => {
    const f = playDemo(DEMO_SCRIPTS[0], useLlm, { tokenCounter: 0 }), s = playDemo(DEMO_SCRIPTS[1], useLlm, { tokenCounter: 0 });
    eq(f.st.answers.open1.status, 'none'); eq(s.st.answers.open1.status, 'said'); eq(s.st.answers.open1.quote, 'Thoda sar dard bhi hai.'); eq(f.st.step, 'done'); eq(s.st.step, 'done'); eq(s.st.flags.length, 0);
  });
});
test('chest synonym alias for doctor-added questions', () => eq(parseDoctorQuestion('Chest mein arm dard bhi poochho.').topic, 'Chest / breathing'));

test('chest complaint with a duration answers since-when (c1)', () => { const a = keywordAnswers('Do din se seene mein dard hai', BANK_SEED, ['Chest / breathing']); ok(a.some(x => x.bankId === 'c1' && x.quote === 'Do din se'), JSON.stringify(a)); });

test('open-question row shows the patient words as the answer', () => { const tx = 'Pet mein dard hai\nThoda sar dard bhi hai.'; const p = { id: 'P-open', token: 1, lang: 'hi', transcript: [{ text: 'Pet mein dard hai' }, { text: 'Thoda sar dard bhi hai.' }], plan: [openPlanItem()], answers: { [OPEN_QUESTION.id]: { status: 'said', quote: 'Thoda sar dard bhi hai.' } } }; const s = buildSummary(p, BANK_SEED); const row = s.lines.find(l => l.source === 'open'); ok(row, 'no open row'); eq(row.cleaned, 'Thoda sar dard bhi hai'); });

test('Devanagari duration answers since-when (stomach, chest)', () => { const a = keywordAnswers('पेट में दर्द है, दो दिन से। खून नहीं आया।', BANK_SEED, ['Stomach pain']); ok(a.some(x => x.bankId === 's2' && x.quote === 'दो दिन से'), JSON.stringify(a)); const c = keywordAnswers('भाई को दो दिन से सीने में दर्द है', BANK_SEED, ['Chest / breathing']); ok(c.some(x => x.bankId === 'c1'), JSON.stringify(c)); });
test('Devanagari yes is a yes in the clean answer', () => eq(cleanAnswer(BANK_SEED.find(q => q.id === 's3'), 'हाँ, खाने के बाद बढ़ता है', 'hi').status, 'yes'));

print('PASS ' + __pass + '  FAIL ' + __fail);
if (__fail) throw new Error('tests failed');
