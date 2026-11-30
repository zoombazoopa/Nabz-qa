// Tests for mergeDb (clinic sync). Bundled by tests/run.sh with data.js + core.js.
let __pass = 0, __fail = 0;
function test(name, fn) { try { fn(); __pass++; } catch (e) { __fail++; print('FAIL: ' + name + ' -> ' + (e && e.message)); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not truthy'); }

const E = () => ({ patients: [], bank: [{ id: 'q1' }], phrases: [{ id: 'p1', label: 'x', terms: ['a'] }], nurseLog: [], rx: {}, proposals: [], tokenCounter: 0 });
const pt = (id, token, updatedAt, extra) => ({ id, token, submitted: true, submittedAt: 1, updatedAt, flags: [], ...(extra || {}) });

test('merge: null side returns the other', () => { eq(mergeDb(null, E()), E()); eq(mergeDb(E(), null), E()); });
test('patients: union by id', () => {
  const a = { ...E(), patients: [pt('A', 1, 10)] }, b = { ...E(), patients: [pt('B', 2, 20)] };
  eq(mergeDb(a, b).patients.map(p => p.id), ['A', 'B']);
  eq(mergeDb(b, a).patients.map(p => p.id), ['A', 'B']);
});
test('patients: later updatedAt wins on conflict, both directions', () => {
  const a = { ...E(), patients: [pt('A', 1, 10, { seen: false })] }, b = { ...E(), patients: [pt('A', 1, 30, { seen: true })] };
  eq(mergeDb(a, b).patients[0].seen, true); eq(mergeDb(b, a).patients[0].seen, true);
});
test('patients: missing updatedAt loses to a stamped one', () => {
  const a = { ...E(), patients: [{ id: 'A', token: 1, submitted: true, seen: false }] }, b = { ...E(), patients: [pt('A', 1, 5, { seen: true })] };
  eq(mergeDb(a, b).patients[0].seen, true);
});
test('patients: equal stamps resolve the same way in both directions', () => {
  const a = { ...E(), patients: [pt('A', 1, 10, { seen: false })] }, b = { ...E(), patients: [pt('A', 1, 10, { seen: true })] };
  eq(mergeDb(a, b).patients[0], mergeDb(b, a).patients[0]);
});
test('never loses a submitted patient (two devices submit at once)', () => {
  const a = { ...E(), patients: [pt('A', 1, 10)], tokenCounter: 1 }, b = { ...E(), patients: [pt('B', 2, 11)], tokenCounter: 2 };
  const m = mergeDb(mergeDb(a, b), a); eq(m.patients.length, 2); eq(m.tokenCounter, 2);
});
test('queue stays in token order after merge', () => {
  const a = { ...E(), patients: [pt('A', 3, 10), pt('C', 1, 10)] }, b = { ...E(), patients: [pt('B', 2, 10)] };
  eq(buildDoctorQueue(mergeDb(a, b).patients, 0).map(i => i.token), [1, 2, 3]);
  eq(buildDoctorQueue(mergeDb(b, a).patients, 0).map(i => i.token), [1, 2, 3]);
});
test('nurseLog: union by patientId+action+at, sorted by at, no duplicates', () => {
  const x = { patientId: 'A', token: 1, action: 'keep_in_queue', at: 50 }, y = { patientId: 'B', token: 2, action: 'see_earlier', at: 20 };
  const a = { ...E(), nurseLog: [x] }, b = { ...E(), nurseLog: [y, x] };
  eq(mergeDb(a, b).nurseLog.map(l => l.at), [20, 50]); eq(mergeDb(b, a).nurseLog.map(l => l.at), [20, 50]);
});
test('rx: per token, later updatedAt wins; other tokens kept', () => {
  const a = { ...E(), rx: { '1': { text: 'old', updatedAt: 5 }, '2': { text: 'two', updatedAt: 1 } } }, b = { ...E(), rx: { '1': { text: 'new', updatedAt: 9 } } };
  const m = mergeDb(a, b); eq(m.rx['1'].text, 'new'); eq(m.rx['2'].text, 'two');
  eq(mergeDb(b, a).rx['1'].text, 'new');
});
test('bank: side with later bankUpdatedAt wins', () => {
  const a = { ...E(), bank: [{ id: 'q1' }, { id: 'q2' }], bankUpdatedAt: 9 }, b = { ...E(), bankUpdatedAt: 3 };
  eq(mergeDb(a, b).bank.length, 2); eq(mergeDb(b, a).bank.length, 2); eq(mergeDb(a, b).bankUpdatedAt, 9);
});
test('phrases and proposals travel together by phrasesUpdatedAt', () => {
  const a = { ...E(), phrases: [{ id: 'p1' }, { id: 'p2' }], proposals: [], phrasesUpdatedAt: 8 }, b = { ...E(), proposals: [{ terms: ['z'] }], phrasesUpdatedAt: 2 };
  const m = mergeDb(b, a); eq(m.phrases.length, 2); eq(m.proposals.length, 0);
  eq(mergeDb(a, b).proposals.length, 0);
});
test('tokenCounter is the max', () => { eq(mergeDb({ ...E(), tokenCounter: 4 }, { ...E(), tokenCounter: 9 }).tokenCounter, 9); });
test('partial remote db (server created by /token) keeps local bank and phrases', () => {
  const m = mergeDb(E(), { tokenCounter: 7 }); eq(m.bank.length, 1); eq(m.phrases.length, 1); eq(m.tokenCounter, 7); eq(m.patients, []);
});
test('idempotent and commutative on a mixed example', () => {
  const a = { ...E(), patients: [pt('A', 1, 10), pt('B', 2, 5, { seen: false })], nurseLog: [{ patientId: 'A', action: 'see_earlier', at: 3 }], rx: { '1': { text: 'a', updatedAt: 2 } }, tokenCounter: 2, bankUpdatedAt: 4 };
  const b = { ...E(), patients: [pt('B', 2, 9, { seen: true }), pt('C', 3, 1)], rx: { '1': { text: 'b', updatedAt: 6 } }, tokenCounter: 3, phrasesUpdatedAt: 7 };
  eq(canonical(mergeDb(a, b)), canonical(mergeDb(b, a)));
  eq(canonical(mergeDb(mergeDb(a, b), b)), canonical(mergeDb(a, b)));
});
test('mergeDb does not mutate its inputs', () => {
  const a = { ...E(), patients: [pt('A', 1, 10)] }, b = { ...E(), patients: [pt('B', 2, 1)] }, s = JSON.stringify([a, b]);
  mergeDb(a, b); eq(JSON.stringify([a, b]), s);
});
test('touch helpers stamp updatedAt', () => {
  const p = touchStamp({ id: 'A' }, 123); eq(p.updatedAt, 123);
});

// ---------- deletes (tombstones) and clinic-wide reset ----------
test('delete on A stays deleted when merged with stale B (both directions)', () => {
  const stale = { ...E(), patients: [pt('A', 1, 10)], tokenCounter: 1 };
  const del = deletePatient({ ...E(), patients: [pt('A', 1, 10)], tokenCounter: 1 }, 'A', 50);
  eq(del.patients.length, 0);
  eq(mergeDb(del, stale).patients.length, 0); eq(mergeDb(stale, del).patients.length, 0);
});
test('a patient changed after the delete stamp survives', () => {
  const del = deletePatient({ ...E(), patients: [pt('A', 1, 10)] }, 'A', 50);
  eq(mergeDb(del, { ...E(), patients: [pt('A', 1, 80)] }).patients.length, 1);
});
test('tombstone equal to updatedAt drops the patient', () => {
  eq(mergeDb({ ...E(), deleted: { patients: { A: 10 } } }, { ...E(), patients: [pt('A', 1, 10)] }).patients.length, 0);
});
test('tombstones union and keep the later stamp', () => {
  const m = mergeDb({ ...E(), deleted: { patients: { A: 5, B: 9 } } }, { ...E(), deleted: { patients: { A: 7 } } });
  eq(m.deleted.patients, { A: 7, B: 9 });
});
test('delete is commutative and idempotent', () => {
  const a = deletePatient({ ...E(), patients: [pt('A', 1, 10), pt('B', 2, 10)] }, 'A', 50), b = { ...E(), patients: [pt('A', 1, 10), pt('C', 3, 10)] };
  eq(canonical(mergeDb(a, b)), canonical(mergeDb(b, a))); eq(canonical(mergeDb(mergeDb(a, b), b)), canonical(mergeDb(a, b)));
});
test('reset clears older patients, log and rx, keeps newer ones', () => {
  const stale = { ...E(), patients: [pt('A', 1, 10), pt('N', 2, 200)], nurseLog: [{ patientId: 'A', action: 'see_earlier', at: 20 }, { patientId: 'N', action: 'see_earlier', at: 300 }], rx: { '1': { text: 'x', updatedAt: 30 }, '2': { text: 'y', updatedAt: 250 } }, tokenCounter: 2 };
  const m = mergeDb(resetDb({ ...E(), tokenCounter: 2 }, 100), stale);
  eq(m.patients.map(p => p.id), ['N']); eq(m.nurseLog.map(l => l.at), [300]); eq(Object.keys(m.rx), ['2']);
  eq(canonical(m), canonical(mergeDb(stale, resetDb({ ...E(), tokenCounter: 2 }, 100))));
});
test('tokens never repeat after a reset', () => {
  const r = resetDb({ ...E(), patients: [pt('A', 7, 10)], tokenCounter: 7 }, 100);
  eq(r.patients.length, 0); eq(r.tokenCounter, 7);
  eq(mergeDb(r, { ...E(), patients: [pt('A', 7, 10)], tokenCounter: 7 }).tokenCounter, 7);
  eq(allocateToken(r), 8);
});

print('MERGE PASS ' + __pass + '  FAIL ' + __fail);
if (__fail) throw new Error('merge tests failed');
