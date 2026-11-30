// Edge-case suite. Runs against the CURRENT js/core.js (bundled by tests/run.sh).
let __pass = 0, __fail = 0;
function test(name, fn) { try { fn(); __pass++; } catch (e) { __fail++; print('FAIL: ' + name + ' -> ' + (e && e.message)); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not truthy'); }

// 30 independent red-flag sentences with the expected result.
const cases = [
 ["saans nahi aa rahi",true],["khoon nahi ruk raha",true],["seene mein dard hai, bukhar nahi",true],
 ["dard nahi hai",false],["khoon ruk gaya",false],["seene mein dard nahi hai",false],
 ["सीने में दर्द है",true],["सीने में दर्द नहीं है",false],["chest pain ho raha hai",true],["no chest pain",false],
 ["no chest pain but breathless",true],["dard hai na",false],["seene mein dard hai na",true],
 ["behosh ho gaya",true],["behosh nahi hua",false],["papa ko seene mein dard, saans phool rahi",true],
 ["pet mein dard hai, khoon nahi",false],["Seene Mein Dard!!",true],["bahut khoon aa raha hai",true],
 ["khoon band nahi ho raha",true],["seene mein dard nahi, saans phool rahi hai",true],
 ["pata nahi seene mein dard hai ya nahi",true],["mere seene me dard hai",true],["chhaati mein dard",true],
 ["saans lene mein takleef",true],["bukhar hai aur seene mein halka dard",true],
 ["teen din se bukhar, kabhi aata kabhi jaata",false],["khoon nahi aaya, seene mein dard",true],
 ["shayad seene mein dard hai",true],["Papa ko seene mein dard hai, saans phool rahi hai",true],
];
cases.forEach(([t, exp]) => test('redflag: ' + t, () => eq(detectRedFlags(t).flagged, exp)));
test('red-flag case count is 30', () => eq(cases.length, 30));

const TR = (o, t) => checkTranslation(o, t).ok;
test('translation that adds a drug is rejected', () => eq(TR('Paracetamol din mein teen baar', 'Paracetamol aur Ibuprofen din mein teen baar'), false));
test('translation that drops a drug is rejected', () => eq(TR('Paracetamol 650, Pantoprazole 40', 'Paracetamol 650'), false));
test('translation that changes a dose is rejected', () => eq(TR('Paracetamol 650', 'Paracetamol 500'), false));
test('faithful translation is accepted', () => eq(TR('Paracetamol 650, din mein 3 baar', 'Paracetamol 650, \u0926\u093f\u0928 \u092e\u0947\u0902 3 \u092c\u093e\u0930'), true));

const rec = { text: 'Paracetamol 650 din mein teen baar, teen din', explanation: 'Yeh bukhar ke liye hai.' };
test('medicine question "why" quotes the doctor', () => {
  const a = answerMedicineQuestion('Yeh dawai kyun?', rec, 'hi');
  ok(a.text.indexOf('Yeh bukhar ke liye hai.') >= 0); eq(a.saveForDoctor.length, 0);
});
test('medicine question outside the doctor\'s words is saved for the doctor', () => {
  ['Gym ja sakta hoon?', 'Kya main sharab pi sakta hoon?'].forEach(q => {
    const a = answerMedicineQuestion(q, rec, 'hi');
    ok(a.saveForDoctor.length >= 1, q); ok(a.text.indexOf('doctor se poochhiye') >= 0, q);
  });
});
test('retry rule: 1 failed try retries, 2 shows the text box', () => {
  eq(nextAfterFailedTry(1).action, 'retry'); eq(nextAfterFailedTry(2).action, 'show_textbox');
});
test('no answer: re-ask once, then mark not asked', () => {
  eq(handleNoAnswer(0).action, 'reask'); eq(handleNoAnswer(1).action, 'mark_not_asked');
});
test('language mismatch: Marathi while Hindi is chosen', () => eq(isLanguageMismatch('hi', '\u092e\u0932\u093e \u0924\u093e\u092a \u0906\u0939\u0947 \u0906\u0923\u093f \u0921\u094b\u0915\u0902 \u0926\u0941\u0916\u0924\u0902\u092f'), 'mr'));
test('language mismatch: Hinglish while Hindi is not a mismatch', () => eq(isLanguageMismatch('hi', 'pet mein jalan, two days se'), null));
test('bad LLM JSON is rejected', () => { const g = guardLlmOutput('not json', { bank: [], transcript: '' }); eq(g.ok, false); });

print('EDGE PASS ' + __pass + '  FAIL ' + __fail);
if (__fail) throw new Error('edge tests failed');
