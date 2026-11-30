// Printed by tools/make_voices.py via JavaScriptCore: every FIXED line Nabz speaks, per language, as JSON.
// key = language + '|' + the exact on-screen text (app.js looks clips up by this key); say = the text sent to the voice.
const SPOKEN_KEYS = ['langPrompt', 'whoPrompt', 'complaintSelf', 'complaintFamily', 'retry', 'simplerLead', 'deflect',
  'readbackAsk', 'submitPrompt', 'discarded', 'askDoctor', 'thinking', 'askMedQ', 'noRx',
  'agePrompt', 'sexPrompt', 'retry2', 'giveUp', 'eraseConfirm', 'doneNote', 'familyCue', 'pickRow'];
const out = [], seen = {};
const add = (lang, text) => { if (!text || /\{\w+\}/.test(text)) return; const key = lang + '|' + text; if (seen[key]) return; seen[key] = 1; out.push({ key, lang, say: spokenText(text, lang) }); };
LANGS.forEach(({ code }) => {
  SPOKEN_KEYS.forEach(k => add(code, (STR[code] || {})[k]));
  for (let n = 1; n <= 20; n++) add(code, fmt((STR[code] || {}).token || '', { n })); // "Aapka token 3 hai."
  for (let n = 1; n <= 7; n++) add(code, fmt((STR[code] || {}).questionsLeft || '', { n })); // "Bas 4 sawaal aur." (up to 6 topic questions + the open one)
  BANK_SEED.concat([OPEN_QUESTION]).forEach(q => { // the bank (incl. Chest / breathing) and the open question
    ['self', 'family'].forEach(who => add(code, questionText(q, code, who)));
    if (q.simple && q.simple[code]) add(code, q.simple[code]);
  });
});
print(JSON.stringify(out));
