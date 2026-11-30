// Static data for Nabz. No logic here; core.js imports from this file only.

export const LANGS = [
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', speech: 'hi-IN', aliases: ['hindi', 'हिंदी', 'हिन्दी'] },
  { code: 'mr', name: 'Marathi', native: 'मराठी', speech: 'mr-IN', aliases: ['marathi', 'मराठी'] },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', speech: 'te-IN', aliases: ['telugu', 'తెలుగు'] },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', speech: 'bn-IN', aliases: ['bengali', 'bangla', 'বাংলা'] },
  { code: 'en', name: 'English', native: 'English', speech: 'en-IN', aliases: ['english', 'angrezi', 'इंग्लिश', 'अंग्रेजी'] },
];

// ---- Red flags: editable list. terms are lower-case, punctuation-free token sequences. ----
export const RED_FLAG_SEEDS = [
  { id: 'chest', label: 'Chest pain', terms: [
    'seene mein dard', 'seene me dard', 'seene mai dard', 'seene ka dard', 'seena dard', 'sine mein dard',
    'chhaati mein dard', 'chhati mein dard', 'chhati me dard', 'chhaati me dard', 'chaati mein dard', 'chhaati dard', 'chhati dard',
    'chest pain', 'chest mein dard', 'chest me dard', 'chest tightness', 'chest tight',
    'छाती में दर्द', 'सीने में दर्द', 'छातीत दुखत', 'छातीत दुखते', 'छातीत वेदना',
    'ఛాతీలో నొప్పి', 'ఛాతి నొప్పి', 'বুকে ব্যথা', 'বুক ব্যথা'] },
  { id: 'breath', label: 'Breathlessness', terms: [
    'saans nahi aa rahi', 'saans nahi aa raha', 'saans nahi aati', 'saans nahi le pa', 'saans nahin aa rahi', 'saans nhi aa rahi',
    'saans phool rahi', 'saans phool raha', 'saans phoolna', 'saans phoolti', 'saans lene mein takleef', 'saans lene me dikkat', 'saans lene mein dikkat',
    'dam phool', 'dum phool', 'dam ghut', 'dum ghut', 'breathless', 'breathlessness', 'cant breathe', 'difficulty breathing', 'short of breath', 'shortness of breath',
    'सांस नहीं आ रही', 'सांस फूल', 'दम घुट', 'धाप लागते', 'श्वास घेता येत नाही',
    'ఊపిరి ఆడడం లేదు', 'ఊపిరి ఆడటం లేదు', 'শ্বাস নিতে কষ্ট', 'দম বন্ধ'] },
  { id: 'faint', label: 'Fainting', terms: [
    'behosh', 'behoshi', 'chakkar aa ke gir', 'chakkar aakar gir', 'fainted', 'fainting', 'passed out', 'blackout',
    'बेहोश', 'बेशुद्ध', 'चक्कर आकर गिर', 'స్పృహ తప్పి', 'మూర్ఛ', 'অজ্ঞান'] },
  { id: 'bleed', label: 'Heavy bleeding', terms: [
    'khoon band nahi ho raha', 'khoon band nahi ho rahi', 'khoon nahi ruk raha', 'khoon nahi ruk rahi', 'khoon nahi band', 'khoon behna band nahi',
    'bahut khoon', 'jyada khoon', 'zyada khoon', 'khoon beh raha', 'khoon bah raha', 'khoon ki ulti', 'khoon ki ulti',
    'heavy bleeding', 'bleeding wont stop', 'bleeding not stopping', 'bleeding nahi ruk',
    'बहुत खून', 'खून बंद नहीं', 'खून नहीं रुक', 'रक्तस्त्राव थांबत नाही', 'రక్తం ఆగడం లేదు', 'রক্ত বন্ধ হচ্ছে না'] },
];
// Words that negate only inside their own clause. "na" is deliberately NOT here.
export const NEGATORS = ['nahi', 'nahin', 'nhi', 'nahee', 'no', 'not', 'never', 'nako', 'ledu', 'kaadu', 'nei', 'नहीं', 'नाही', 'नको', 'లేదు', 'కాదు', 'নেই', 'নয়'];
// Unsure markers always flag (they also hide the "nahi" they contain from the negator check).
export const UNSURE_MARKERS = ['pata nahi', 'pata nhi', 'pata nahin', 'pata nai', 'malum nahi', 'maloom nahi', 'shayad', 'shaayad', 'kadachit', 'maybe', 'perhaps',
  'not sure', 'dont know', 'do not know', 'lagta hai', 'ho sakta hai', 'पता नहीं', 'शायद', 'माहित नाही', 'कदाचित', 'తెలియదు', 'বুঝতে পারছি না', 'জানি না'];
// Tokens that split a sentence into clauses (besides punctuation).
export const CLAUSE_WORDS = ['aur', 'lekin', 'magar', 'but', 'and', 'ya', 'or', 'ani', 'aani', 'pan', 'kinva', 'parantu', 'और', 'लेकिन', 'मगर', 'या', 'आणि', 'पण', 'किंवा', 'మరియు', 'కానీ', 'এবং', 'কিন্তু', 'বা'];
// Filler tokens allowed between words of a red-flag phrase ("seene mein bahut dard").
export const FILLER_WORDS = ['bahut', 'tez', 'zor', 'ka', 'ki', 'ke', 'bhaari', 'bhari', 'jyada', 'zyada', 'halka', 'achanak', 'very', 'severe', 'bahot'];

// ---- Question bank. {S} = "you" / "they" (family says unhe, not aapko). ----
const T = (hi, mr, te, bn, en) => ({ hi, mr, te, bn, en });
// ---- Short row labels for the read-back and summary (per question id, per language). ----
const LABELS = {
  f1: T('Bukhar kab se', 'ताप कधीपासून', 'జ్వరం ఎప్పటి నుండి', 'জ্বর কত দিন', 'Fever since'),
  f2: T('Bukhar ka tarika', 'तापाचा प्रकार', 'జ్వరం తీరు', 'জ্বরের ধরন', 'Fever pattern'),
  f3: T('Thand', 'थंडी', 'చలి', 'শীত', 'Chills'),
  f4: T('Badan dard', 'अंगदुखी', 'ఒళ్ళు నొప్పులు', 'গা ব্যথা', 'Body pain'),
  f5: T('Safar', 'प्रवास', 'ప్రయాణం', 'ভ্রমণ', 'Recent travel'),
  f6: T('Dawai li', 'औषध घेतले', 'వాడిన మందులు', 'খাওয়া ওষুধ', 'Medicines taken'),
  s1: T('Pet dard kahan', 'पोटदुखी कुठे', 'కడుపు నొప్పి ఎక్కడ', 'পেটব্যথা কোথায়', 'Pain location'),
  s2: T('Pet dard kab se', 'पोटदुखी कधीपासून', 'కడుపు నొప్పి ఎప్పటి నుండి', 'পেটব্যথা কত দিন', 'Pain since'),
  s3: T('Khaane ke baad', 'जेवणानंतर', 'తిన్న తర్వాత', 'খাবারের পর', 'After food'),
  s4: T('Ulti', 'उलटी', 'వాంతులు', 'বমি', 'Vomiting'),
  s5: T('Khoon', 'रक्त', 'రక్తం', 'রক্ত', 'Blood'),
  s6: T('Dard ki goli', 'वेदनाशामक गोळी', 'నొప్పి మాత్రలు', 'ব্যথার ওষুধ', 'Painkillers'),
  c1: T('Takleef kab se', 'त्रास कधीपासून', 'ఇబ్బంది ఎప్పటి నుండి', 'সমস্যা কত দিন', 'Since when'),
  c2: T('Dard failna', 'वेदना पसरते', 'నొప్పి పాకడం', 'ব্যথা ছড়ানো', 'Pain spreads'),
  c3: T('Paseena', 'घाम', 'చెమట', 'ঘাম', 'Sweating'),
  c4: T('Aaram mein saans', 'विश्रांतीत धाप', 'విశ్రాంతిలో ఊపిరి', 'বিশ্রামে শ্বাস', 'Breathless at rest'),
  c5: T('Pehle dil ki bimari', 'आधी हृदयविकार', 'ముందు గుండె సమస్య', 'আগে হৃদরোগ', 'Heart problem before'),
  c6: T('Dawai li (seena)', 'औषध घेतले (छाती)', 'వాడిన మందులు (ఛాతీ)', 'খাওয়া ওষুধ (বুক)', 'Medicines for it'),
  x1: T('Dawai se allergy', 'औषधाची अ‍ॅलर्जी', 'మందుల అలెర్జీ', 'ওষুধে অ্যালার্জি', 'Medicine allergy'),
  x2: T('Sugar / BP', 'मधुमेह / रक्तदाब', 'షుగర్ / బీపీ', 'ডায়াবেটিস / প্রেসার', 'Diabetes / BP'),
};

// ---- Question kinds: 'yesno' (Haan / Nahi / Pata nahi buttons), 'choice' (its own option buttons), 'open' (speak or type only). ----
const KINDS = { f1: 'open', f2: 'choice', s1: 'open', s2: 'open', c1: 'open' };
const OPTIONS = {
  f2: [{ id: 'continuous', label: T('Lagataar', 'सतत', 'ఎప్పుడూ ఉంటుంది', 'সারাক্ষণ', 'Continuous') },
    { id: 'on_off', label: T('Aata-jaata', 'येतो-जातो', 'వచ్చి పోతుంది', 'আসে-যায়', 'Comes and goes') }],
};
// ---- Natural-speech synonyms per choice option (all languages; matched as whole tokens or phrases anywhere in the utterance). ----
export const CHOICE_SYNONYMS = {
  f2: {
    continuous: ['hamesha', 'hameshaa', 'lagataar', 'lagatar', 'lagaatar', 'lagataar rehta hai', 'continuous', 'continuously', 'constant', 'constantly', 'all the time', 'din raat', 'poora din', 'pura din', 'rehta hai', 'rahta hai', 'bana rehta hai', 'banaa rehta hai', 'har waqt', 'har samay', 'non stop',
      'सतत', 'लगातार', 'हमेशा', 'दिन रात', 'पूरा दिन', 'रहता है', 'नेहमी', 'सारखा', 'सारखे', 'दिवसभर', 'ఎప్పుడూ', 'ఎల్లప్పుడూ', 'నిరంతరం', 'সারাক্ষণ', 'সবসময়', 'সব সময়', 'একটানা', 'ক্রমাগত'],
    on_off: ['kabhi kabhi', 'kabhikabhi', 'aata jaata', 'aata jata', 'aata jaata hai', 'on and off', 'on off', 'comes and goes', 'come and go', 'intermittent', 'off and on', 'beech beech mein', 'beech beech me', 'kabhi aata kabhi jaata', 'chadhta utarta', 'charhta utarta', 'chadh jata hai', 'utar jata hai', 'thodi der', 'kabhi kam kabhi zyada',
      'आता जाता', 'आता-जाता', 'कभी कभी', 'कभी-कभी', 'बीच बीच में', 'चढ़ता उतरता', 'येतो जातो', 'येतो-जातो', 'कधी कधी', 'कधीकधी', 'मधूनमधून', 'मधून मधून', 'వచ్చి పోతుంది', 'వస్తుంది పోతుంది', 'అప్పుడప్పుడు', 'ఒక్కోసారి', 'আসে যায়', 'আসে-যায়', 'মাঝে মাঝে', 'কখনও কখনও', 'কখনো কখনো'],
  },
};
// ---- Spoken numbers 1-99 (Hindi in Roman letters, with common spelling variants; English words are composed in core.js). ----
const HI_NUM = ['ek', 'do', 'teen', 'char|chaar', 'paanch|panch|paach', 'chhe|chhah|chhaa|che', 'saat', 'aath|aat', 'nau', 'das',
  'gyarah|gyaarah|igyarah', 'barah|baarah', 'terah|tehrah', 'chaudah|chaudaah', 'pandrah|pandraah', 'solah|sola', 'satrah|satraah|sattrah', 'atharah|athaarah|athara', 'unnis|unees|unnees', 'bees',
  'ikkis|ikkees|ekkis', 'baais|bais|baaees', 'teis|teyis|tais', 'chaubis|chaubees|chaubbis', 'pachchis|pachees|pacchis|pachis|pachchees', 'chhabbis|chhabbees|chabbis', 'sattais|sattaees|sataais', 'atthais|atthaaees|athaais', 'unatis|untees|unattis|unatees', 'tees|tis',
  'ikatis|iktis|ikattis', 'battis|battees|batees', 'taintis|tentis|tentees', 'chauntis|chautis|chauntees', 'paintis|paintees|pentis', 'chhattis|chhatis|chhattees', 'saintis|saitis|sentees', 'adtis|adhtis|artis', 'unchalis|untalis|unchaalis', 'chalis|chaalis|chaliss',
  'iktalis|ikktalis|iktaalis', 'bayalis|byalis|bayaalis', 'taintalis|tentalis|taintaalis', 'chauvalis|chaualis|chavalis', 'paintalis|paitalis|paintaalis', 'chhiyalis|chhiyaalis|chiyalis', 'saintalis|saitalis|saintaalis', 'adtalis|adtaalis|artalis', 'unchas|unanchas|unaas', 'pachas|pachaas|pachaash|pachaasa',
  'ikyavan|ikawan|ikyawan', 'bavan|baavan|bawan', 'tirpan|trepan|tirepan', 'chauvan|chauwan|chauvan', 'pachpan|pachpann|pachapan|pachpaan', 'chhappan|chappan|chhapan', 'sattavan|sattawan|satavan', 'atthavan|atthawan|athavan', 'unsath|unsaath|unasath', 'saath|sath|saadh',
  'iksath|ikasath|iksaath', 'basath|baasath|bassath', 'tirsath|tirsat|tirsaath', 'chausath|chaunsath|chausat', 'painsath|painsat|painsaath', 'chhiyasath|chhiyasat|chiyasath', 'sadsath|sadsat|sarsath', 'adsath|adsat|arsath', 'unhattar|unhatar|unahattar', 'sattar|sattar',
  'ikhattar|ikahattar|ikattar', 'bahattar|bahatar|bahuttar', 'tihattar|tihatar|tehattar', 'chauhattar|chauhatar|chaunhattar', 'pachhattar|pichattar|pachattar|pachhatar', 'chhihattar|chihattar|chiyattar', 'satattar|satahattar|sathattar', 'athattar|athahattar|athhattar', 'unnasi|unasi|unyasi', 'assi|aassi|asi',
  'ikyasi|ikaasi', 'bayasi|beyasi|byasi', 'tirasi|tiyasi', 'chaurasi|chaurasee', 'pachasi|pichasi|pachaasi', 'chhiyasi|chiyasi', 'sattasi|satasi|sataasi', 'atthasi|athasi|athaasi', 'navasi|nawasi|nivasi', 'nabbe|nabbay|nabbey|navve',
  'ikyanave|ikyanbe|ikyaanve', 'baanave|bayanve|baanbe', 'tiranave|tiranbe|tiranve', 'chauranave|chauranbe|chauranve', 'pachanave|pachanbe|pachanve', 'chhiyanave|chhiyanbe|chiyanve', 'sattanave|sattanbe|satanve', 'atthanave|atthanbe|athanve', 'ninyanave|ninanve|ninyanbe'];
export const NUMBER_WORDS = (() => {
  const m = {};
  HI_NUM.forEach((alts, i) => alts.split('|').forEach(w => { m[w] = i + 1; }));
  m.sau = 100; m.sao = 100;
  // Devanagari: 1-20, the tens, and the commonest compounds
  const dv = { 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'पाच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20,
    'इक्कीस': 21, 'बाईस': 22, 'तेईस': 23, 'चौबीस': 24, 'पच्चीस': 25, 'छब्बीस': 26, 'सत्ताईस': 27, 'अट्ठाईस': 28, 'उनतीस': 29, 'तीस': 30, 'इकतीस': 31, 'बत्तीस': 32, 'तैंतीस': 33, 'चौंतीस': 34, 'पैंतीस': 35, 'छत्तीस': 36, 'सैंतीस': 37, 'अड़तीस': 38, 'उनतालीस': 39, 'चालीस': 40,
    'इकतालीस': 41, 'बयालीस': 42, 'तैंतालीस': 43, 'चौवालीस': 44, 'पैंतालीस': 45, 'छियालीस': 46, 'सैंतालीस': 47, 'अड़तालीस': 48, 'उनचास': 49, 'पचास': 50, 'इक्यावन': 51, 'बावन': 52, 'तिरपन': 53, 'चौवन': 54, 'पचपन': 55, 'छप्पन': 56, 'सत्तावन': 57, 'अट्ठावन': 58, 'उनसठ': 59, 'साठ': 60,
    'पैंसठ': 65, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'नब्बे': 90, 'सौ': 100 };
  Object.keys(dv).forEach(w => { m[w] = dv[w]; });
  return m;
})();
export const EN_UNITS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
export const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export const AGE_YOUNG_WORDS = ['bachcha', 'bachha', 'bacha', 'baccha', 'bachchi', 'bachchon', 'chhota', 'chhoti', 'baby', 'infant', 'toddler', 'newborn', 'kid', 'बच्चा', 'बच्ची', 'छोटा', 'छोटी', 'बाळ', 'పాప', 'బాబు', 'শিশু', 'বাচ্চা'];
export const AGE_OLD_WORDS = ['budhe', 'budha', 'budhi', 'boodha', 'buzurg', 'bujurg', 'bujurag', 'elderly', 'senior', 'old', 'dadaji', 'dadiji', 'nanaji', 'naniji', 'बूढ़े', 'बुजुर्ग', 'बूढ़ा', 'वृद्ध', 'म्हातारे', 'వృద్ధ', 'বৃদ্ধ', 'বুড়ো'];
export const SKIP_PHRASES = ['nahi batana', 'nhi batana', 'nahin batana', 'batana nahi', 'nahi bataunga', 'nahi bataungi', 'nahi bata sakta', 'nahi bata sakti', 'rehne do', 'rahne do', 'rehne dijiye', 'mat poochho', 'prefer not', 'dont want', 'no answer', 'नहीं बताना', 'रहने दो'];
export const NOISE_WORDS = ['umm', 'um', 'uh', 'uhh', 'ah', 'aa', 'aaa', 'er', 'erm', 'mm', 'mmm', 'hmm', 'hm', 'hmmm', 'accha', 'achha', 'acha', 'toh', 'to', 'matlab', 'woh', 'wo', 'yaar', 'bas', 'हम्म', 'अं', 'अच्छा', 'तो'];
export const NEUTRAL_WORDS = ['hai', 'hain', 'he', 'sab', 'sabhi', 'sub', 'ji', 'toh', 'to', 'bhi', 'ekdum', 'bilkul', 'is', 'it', 'its', 'thats', 'that', 'the', 'all', 'ye', 'yeh', 'woh', 'wo', 'kuch', 'aur', 'main', 'mera', 'meri', 'mere', 'hai.', 'है', 'हैं', 'सब', 'जी'];
export const WRONG_WORDS = ['galat', 'ghalat', 'wrong', 'incorrect', 'gadbad', 'गलत'];

export const BANK_SEED = [
  { id: 'f1', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('{S} bukhar kab se hai?', '{S} ताप कधीपासून आहे?', '{S} జ్వరం ఎప్పటి నుండి ఉంది?', '{S} জ্বর কত দিন ধরে?', 'Since when have {S} had the fever?'),
    simple: { hi: 'Bukhar kitne din se hai?' }, subject: { hi: ['Aapko', 'Unhe'], mr: ['तुम्हाला', 'त्यांना'], te: ['మీకు', 'వారికి'], bn: ['আপনার', 'ওনার'], en: ['you', 'they'] } },
  { id: 'f2', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('Bukhar lagataar rehta hai ya kabhi aata kabhi jaata hai?', 'ताप सतत असतो की येतो-जातो?', 'జ్వరం ఎప్పుడూ ఉంటుందా లేక వచ్చి పోతుందా?', 'জ্বর কি সারাক্ষণ থাকে, না আসে-যায়?', 'Is the fever continuous, or does it come and go?'),
    simple: { hi: 'Bukhar hamesha rehta hai ya aata-jaata hai?' } },
  { id: 'f3', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('{S} thand lagti hai?', '{S} थंडी वाजते का?', '{S} చలిగా ఉందా?', '{S} কি শীত করে?', 'Do {S} feel chills?'),
    simple: { hi: 'Thand lagti hai?' }, subject: { hi: ['Aapko', 'Unhe'], mr: ['तुम्हाला', 'त्यांना'], te: ['మీకు', 'వారికి'], bn: ['আপনার', 'ওনার'], en: ['you', 'they'] } },
  { id: 'f4', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('Badan mein dard hai?', 'अंगदुखी आहे का?', 'ఒళ్ళు నొప్పులు ఉన్నాయా?', 'গা ব্যথা আছে কি?', 'Is there any body pain?'),
    simple: { hi: 'Badan dukhta hai?' } },
  { id: 'f5', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('Kya haal mein kahin safar kiya hai?', 'अलीकडे कुठे प्रवास केला आहे का?', 'ఇటీవల ఎక్కడైనా ప్రయాణం చేశారా?', 'সম্প্রতি কোথাও ভ্রমণ করেছেন কি?', 'Any recent travel?'),
    simple: { hi: 'Kahin bahar gaye the?' } },
  { id: 'f6', topic: 'Fever', source: 'seed', status: 'approved',
    text: T('Koi dawai li hai?', 'कोणते औषध घेतले आहे का?', 'ఏదైనా మందులు వాడారా?', 'কোনো ওষুধ খেয়েছেন কি?', 'Any medicines taken so far?'),
    simple: { hi: 'Koi goli ya dawai khayi?' } },
  { id: 's1', topic: 'Stomach pain', source: 'seed', status: 'approved',
    text: T('Pet mein dard kahan hai?', 'पोटात कुठे दुखते?', 'కడుపులో ఎక్కడ నొప్పి?', 'পেটে কোথায় ব্যথা?', 'Where is the stomach pain?'),
    simple: { hi: 'Pet mein kahan dard hai? Haath rakh kar batayiye.' } },
  { id: 's2', topic: 'Stomach pain', source: 'seed', status: 'approved',
    text: T('Pet dard kab se hai?', 'पोटदुखी कधीपासून आहे?', 'కడుపు నొప్పి ఎప్పటి నుండి?', 'পেটব্যথা কত দিন ধরে?', 'Since when is the stomach pain?'),
    simple: { hi: 'Pet dard kitne din se hai?' } },
  { id: 's3', topic: 'Stomach pain', source: 'seed', status: 'approved',
    text: T('Khaane ke baad dard badhta hai?', 'जेवणानंतर दुखणे वाढते का?', 'తిన్న తర్వాత నొప్పి పెరుగుతుందా?', 'খাবারের পর ব্যথা বাড়ে কি?', 'Is it related to food?'),
    simple: { hi: 'Khana khane ke baad dard hota hai?' } },
  { id: 's4', topic: 'Stomach pain', source: 'seed', status: 'approved',
    text: T('Ulti hui hai?', 'उलटी झाली का?', 'వాంతులు అయ్యాయా?', 'বমি হয়েছে কি?', 'Any vomiting?'),
    simple: { hi: 'Ulti hui?' } },
  { id: 's5', topic: 'Stomach pain', source: 'seed', status: 'approved',
    text: T('Potty ya ulti mein khoon aaya?', 'शौचात किंवा उलटीत रक्त आले का?', 'మలం లేదా వాంతిలో రక్తం పడిందా?', 'মলে বা বমিতে রক্ত পড়েছে কি?', 'Any blood in stool or vomit?'),
    simple: { hi: 'Potty ya ulti mein laal khoon dikha?' } },
  { id: 's6', topic: 'Stomach pain', source: 'doctor', status: 'approved',
    text: T('Dard ki goli (painkiller) li hai?', 'वेदनाशामक गोळी घेतली आहे का?', 'నొప్పి మాత్రలు వేసుకున్నారా?', 'ব্যথার ওষুধ খেয়েছেন কি?', 'Have painkillers been taken?'),
    simple: { hi: 'Dard ki goli khayi?' } },
  { id: 'c1', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Yeh takleef kab se hai?', 'हा त्रास कधीपासून आहे?', 'ఈ ఇబ్బంది ఎప్పటి నుండి ఉంది?', 'এই সমস্যা কত দিন ধরে?', 'Since when has this been going on?'),
    simple: { hi: 'Yeh takleef kitne din se hai?' } },
  { id: 'c2', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Kya dard haath, jabde ya peeth tak jaata hai?', 'वेदना हात, जबडा किंवा पाठीपर्यंत जाते का?', 'నొప్పి చేయి, దవడ లేదా వీపుకు పాకుతుందా?', 'ব্যথা কি হাত, চোয়াল বা পিঠে ছড়ায়?', 'Does the pain spread to the arm, jaw or back?'),
    simple: { hi: 'Dard haath ya peeth mein bhi jaata hai?' } },
  { id: 'c3', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Iske saath paseena aata hai?', 'यासोबत घाम येतो का?', 'దీనితో పాటు చెమట పడుతుందా?', 'এর সঙ্গে ঘাম হয় কি?', 'Any sweating with it?'),
    simple: { hi: 'Paseena bhi aata hai?' } },
  { id: 'c4', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Aaram karte waqt bhi saans phoolti hai?', 'विश्रांतीत असतानाही धाप लागते का?', 'విశ్రాంతిలో ఉన్నప్పుడు కూడా ఊపిరి ఆడకపోవడం ఉందా?', 'বিশ্রামের সময়েও কি শ্বাসকষ্ট হয়?', 'Breathless even at rest?'),
    simple: { hi: 'Baithe hue bhi saans phoolti hai?' } },
  { id: 'c5', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Pehle kabhi dil ki koi bimari hui hai?', 'याआधी हृदयाचा काही आजार झाला आहे का?', 'ఇంతకు ముందు గుండె సమస్య ఉందా?', 'আগে কখনো হৃদরোগ হয়েছে কি?', 'Any heart problem before?'),
    simple: { hi: 'Dil ki koi takleef pehle thi?' } },
  { id: 'c6', topic: 'Chest / breathing', source: 'seed', status: 'approved',
    text: T('Iske liye koi dawai li hai?', 'यासाठी कोणते औषध घेतले आहे का?', 'దీనికి ఏదైనా మందులు వాడారా?', 'এর জন্য কোনো ওষুধ খেয়েছেন কি?', 'Any medicines for it?'),
    simple: { hi: 'Iske liye koi goli ya dawai khayi?' } },
  { id: 'x1', topic: 'General', source: 'seed', status: 'proposed',
    text: T('Kisi dawai se allergy hai?', 'कोणत्या औषधाची अ‍ॅलर्जी आहे का?', 'ఏ మందుకైనా అలెర్జీ ఉందా?', 'কোনো ওষুধে অ্যালার্জি আছে কি?', 'Any allergy to medicines?'),
    simple: { hi: 'Kisi dawai se rash ya khujli hoti hai?' } },
  { id: 'x2', topic: 'General', source: 'seed', status: 'proposed',
    text: T('Sugar ya BP ki bimari hai?', 'मधुमेह किंवा रक्तदाब आहे का?', 'షుగర్ లేదా బీపీ ఉందా?', 'ডায়াবেটিস বা প্রেসার আছে কি?', 'Any diabetes or blood pressure?'),
    simple: { hi: 'Sugar ya BP ki dawai chalti hai?' } },
].map(q => ({ ...q, label: LABELS[q.id], kind: KINDS[q.id] || 'yesno', ...(OPTIONS[q.id] ? { options: OPTIONS[q.id] } : {}) }));

// ---- Topic keywords per bank topic (Roman and native script). Latin words match whole tokens; native words match as a prefix (Marathi/Telugu/Bengali add endings). ----
export const TOPIC_KEYWORDS = {
  Fever: ['bukhar', 'bukhaar', 'taap', 'jwar', 'jwaram', 'jwor', 'fever', 'temperature', 'garam', 'बुखार', 'बुख़ार', 'ताप', 'ज्वर', 'बुखारू', 'బుఖారు', 'జ్వరం', 'జ్వర', 'জ্বর'],
  'Stomach pain': ['pet', 'pait', 'stomach', 'ulti', 'vomit', 'vomiting', 'dast', 'loose motion', 'gas', 'acidity', 'jalan', 'potty', 'पेट', 'पोट', 'उलटी', 'उल्टी', 'दस्त', 'जलन', 'కడుపు', 'వాంతి', 'পেট', 'বমি'],
  'Chest / breathing': ['seena', 'seene', 'sine', 'chhaati', 'chhati', 'chaati', 'chest', 'dil', 'heart', 'dhadkan', 'saans', 'breath', 'breathing', 'breathless', 'ghabrahat', 'छाती', 'सीना', 'सीने', 'सांस', 'साँस', 'दिल', 'धड़कन', 'घबराहट', 'धाप', 'దిల్', 'ఛాతీ', 'ఛాతి', 'గుండె', 'ఊపిరి', 'বুক', 'শ্বাস', 'হার্ট'],
};

// ---- The open question: asked last, always, after the topic questions. Not part of the editable bank. ----
export const OPEN_QUESTION = { id: 'open1', topic: 'Open', source: 'open', status: 'approved', kind: 'open',
  text: T('Iske alawa koi aur takleef hai?', 'याशिवाय आणखी काही त्रास आहे का?', 'ఇవి కాకుండా ఇంకా ఏదైనా ఇబ్బంది ఉందా?', 'এ ছাড়া আর কোনো সমস্যা আছে কি?', 'Is there any other problem besides this?'),
  simple: { hi: 'Aur kuch takleef hoti hai?' }, label: T('Aur takleef', 'आणखी त्रास', 'ఇతర ఇబ్బంది', 'অন্য সমস্যা', 'Other symptoms') };
export const OPEN_ROW_LABEL = 'Other symptoms (open question)';
// Words that, alone, mean "nothing else" at the open question.
export const NONE_WORDS = ['nahi', 'nahin', 'nhi', 'nai', 'nahee', 'bas', 'kuch', 'koi', 'aur', 'itna', 'itna', 'hi', 'nothing', 'none', 'no', 'nope', 'else', 'nil', 'nako', 'ledu', 'kaahi', 'kahi', 'itkach', 'ante', 'ya', 'nei',
  'नहीं', 'नही', 'बस', 'कुछ', 'कोई', 'और', 'इतना', 'ही', 'नाही', 'काही', 'नको', 'इतकंच', 'इतकेच', 'बाकी', 'లేదు', 'ఏమీ', 'ఏమి', 'అంతే', 'ఇంకేమీ', 'না', 'নেই', 'কিছু', 'আর', 'ব্যস', 'কিছুই'];

// ---- Flash-card synonyms (matched by core.matchCard together with the card labels in every language). '*' = any word(s). ----
export const LANG_SYNONYMS = {
  hi: ['hindi mein', 'hindi me', 'hindi bolunga', 'hindi bolungi', 'hindi bolna', 'hindi', 'हिंदी', 'हिन्दी', 'हिंदी में', 'हिन्दी में', 'हिंदी बोलूंगा', 'हिंदी बोलूँगी', 'हिंदी बोलूंगी'],
  mr: ['marathi', 'marathi madhe', 'marathi mein', 'मराठी', 'मराठीत', 'मराठी मध्ये'],
  te: ['telugu', 'telugu lo', 'telugu mein', 'తెలుగు', 'తెలుగులో'],
  bn: ['bangla', 'bengali', 'bangla te', 'bengali mein', 'বাংলা', 'বাংলায়'],
  en: ['english', 'english mein', 'english me', 'angrezi', 'angrezi mein', 'इंग्लिश', 'अंग्रेजी', 'अंग्रेज़ी', 'इंग्लिश में'],
};
export const WHO_SYNONYMS = {
  self: ['main', 'mai', 'khud', 'apne liye', 'mera', 'meri', 'main hi', 'main hi patient', 'main hi patient hoon', 'myself', 'me', 'self', 'patient', 'mujhe', 'mein hoon',
    'मैं', 'मैं ही', 'मैं ही मरीज़', 'मैं ही मरीज', 'खुद', 'अपने लिए', 'मेरा', 'मेरी', 'मी', 'मीच', 'मी रुग्ण', 'स्वतः', 'मला', 'నేను', 'నేనే', 'నా కోసం', 'আমি', 'আমিই', 'নিজে', 'আমার'],
  family: ['papa', 'pappa', 'mummy', 'mumma', 'maa', 'mom', 'dad', 'beta', 'beti', 'pati', 'patni', 'bhai', 'behen', 'behan', 'bahan', 'dada', 'dadi', 'nana', 'nani', 'pitaji', 'mataji', 'parivaar', 'parivar', 'family',
    'mere * ke liye', 'meri * ke liye', 'mere * ki', 'for my *', 'my father', 'my mother', 'my wife', 'my husband', 'my son', 'my daughter',
    'पापा', 'मम्मी', 'बेटा', 'बेटी', 'पति', 'पत्नी', 'भाई', 'बहन', 'दादा', 'दादी', 'नाना', 'नानी', 'परिवार', 'मेरे * के लिए', 'मेरी * के लिए', 'कुटुंब', 'कुटुंबातून', 'कुटुंबातील', 'बाबा', 'आई',
    'తల్లి', 'తండ్రి', 'కుటుంబ', 'కుటుంబం', 'పరివార', 'পরিবার', 'বাবা', 'মা', 'ছেলে', 'মেয়ে', 'স্বামী', 'স্ত্রী', 'ভাই', 'বোন'],
};
export const SUBMIT_SYNONYMS = { submit: ['bhej do', 'bhejo', 'bhej dijiye', 'bhej dijiye', 'send', 'send it', 'submit', 'submit karo', 'पाठवा', 'पाठवून द्या', 'भेज दो', 'भेजो', 'పంపండి', 'పంపు', 'পাঠান', 'পাঠাও'],
  dont: ['mat bhejo', 'na bhejo', 'mat bhej', 'dont send', 'do not send', 'cancel', 'मत भेजो', 'पाठवू नका', 'नका पाठवू', 'పంపవద్దు', 'పంపకండి', 'পাঠাবেন না', 'পাঠিও না'] };
export const READBACK_SYNONYMS = { confirm: ['sahi hai', 'sahi', 'theek hai', 'theek', 'correct', 'right', 'bilkul sahi', 'barobar', 'होय', 'बरोबर', 'बरोबर आहे', 'సరైనదే', 'సరే', 'అవును', 'ঠিক আছে', 'ঠিক'],
  change: ['badlo', 'badal', 'badalna', 'badlana', 'badal do', 'badla', 'change', 'edit', 'galat', 'बदलो', 'बदलना', 'बदला', 'बदल', 'మార్చండి', 'మార్చు', 'మార్చాలి', 'বদলান', 'বদলাও', 'বদলাতে'] };
export const ERASE_SYNONYMS = { yes: ['haan', 'han', 'yes', 'delete', 'mita do', 'mita', 'mitao', 'hata do', 'होय', 'हां', 'हाँ', 'మిటా', 'అవును', 'হ্যাঁ'], no: ['nahi', 'nahin', 'nhi', 'no', 'mat', 'mat mitao', 'rehne do', 'नाही', 'नहीं', 'नको', 'లేదు', 'না'] };

// ---- UI strings (spoken and shown). Hindi is Roman script as in the product spec. ----
export const STR = {
  hi: {
    complaintLabel: 'Takleef', none: 'Koi nahi', noVoice: 'Is device par is bhasha ki awaaz nahi hai. Kripya screen padhiye.',
    langPrompt: 'Kaunsi bhasha?', whoPrompt: 'Aap patient hain ya parivaar se?', whoSelf: 'Main patient hoon', whoFamily: 'Parivaar se',
    complaintSelf: 'Apni takleef bataiye.', complaintFamily: 'Unki takleef bataiye.',
    retry: 'Maaf kijiye, phone paas rakh kar phir se boliye.',
    mismatch: 'Lagta hai aap {L} bol rahe hain. {L} mein baat karein?',
    simplerLead: 'Aasaan shabdon mein:', deflect: 'Doctor aapka note padhkar batayenge.',
    readbackSelf: 'Aapne kaha:', readbackFamily: 'Aapne bataya:', readbackAsk: 'Sahi hai?',
    submitPrompt: 'Note doctor ko bhejein?', submit: 'Submit karein', dontSubmit: 'Submit na karein',
    token: 'Aapka token {n} hai.', discarded: 'Aapka sab data hata diya gaya hai.',
    doctorSaid: 'Doctor ne kaha:', doctorWrote: 'Doctor ne likha:', askDoctor: 'Yeh doctor se poochhiye.',
    thinking: 'Ek minute...', typeHere: 'Yahan likhiye', send: 'Bhejiye', listen: 'Suniye', ask: 'Poochiye', speak: 'Bolna hai',
    askMedQ: 'Apna sawal boliye.', noRx: 'Abhi koi parcha nahi hai.', enterToken: 'Apna token number likhiye',
    agePrompt: 'Patient ki umar kitni hai?', sexPrompt: 'Patient purush hain ya mahila?', skip: 'Chhodiye',
    ageHint: 'Umar saal mein boliye, jaise pachpan.', sexHint: 'Purush ya mahila boliye, ya neeche button dabaiye.',
    questionsLeft: 'Bas {n} sawaal aur.', retry2: 'Aawaaz saaf nahi aayi. Phir se boliye, ya neeche button dabaiye.', giveUp: 'Koi baat nahi, doctor aapse poochh lenge.',
    eraseConfirm: 'Sab mita dein?', restart: 'Phir se shuru karein', doneNote: 'Aapka note doctor ko bhej diya. Board par apna number dekhiye.',
    familyCue: 'Aap unki taraf se bata rahe hain.', rbConfirm: 'Haan, sahi hai', rbChange: 'Badlo', pickRow: 'Kaunsi line badalni hai? Use dabaiye.',
    nabzSpeaking: 'Nabz bol raha hai', nowSpeak: 'Ab boliye',
  },
  mr: {
    complaintLabel: 'त्रास', none: 'काही नाही', noVoice: 'या डिव्हाइसवर या भाषेचा आवाज उपलब्ध नाही. कृपया स्क्रीन वाचा.',
    langPrompt: 'कोणती भाषा?', whoPrompt: 'तुम्ही रुग्ण आहात की कुटुंबातील?', whoSelf: 'मी रुग्ण आहे', whoFamily: 'कुटुंबातून',
    complaintSelf: 'तुमचा त्रास सांगा.', complaintFamily: 'त्यांचा त्रास सांगा.',
    retry: 'क्षमा करा, फोन जवळ धरून पुन्हा बोला.',
    mismatch: 'तुम्ही {L} बोलत आहात असे वाटते. {L} मध्ये बोलूया का?',
    simplerLead: 'सोप्या शब्दांत:', deflect: 'डॉक्टर तुमची नोंद वाचून सांगतील.',
    readbackSelf: 'तुम्ही सांगितले:', readbackFamily: 'तुम्ही सांगितले:', readbackAsk: 'बरोबर आहे का?',
    submitPrompt: 'नोंद डॉक्टरांना पाठवू का?', submit: 'पाठवा', dontSubmit: 'पाठवू नका',
    token: 'तुमचा टोकन {n} आहे.', discarded: 'तुमची सर्व माहिती काढून टाकली आहे.',
    doctorSaid: 'डॉक्टर म्हणाले:', doctorWrote: 'डॉक्टरांनी लिहिले:', askDoctor: 'हे डॉक्टरांना विचारा.',
    thinking: 'एक मिनिट...', typeHere: 'येथे लिहा', send: 'पाठवा', listen: 'ऐका', ask: 'विचारा', speak: 'बोलायचे आहे',
    askMedQ: 'तुमचा प्रश्न बोला.', noRx: 'अजून चिठ्ठी नाही.', enterToken: 'तुमचा टोकन क्रमांक लिहा',
    agePrompt: 'रुग्णाचे वय किती आहे?', sexPrompt: 'रुग्ण पुरुष आहे की स्त्री?', skip: 'वगळा',
    ageHint: 'वय वर्षांत सांगा, उदा. पंचावन्न.', sexHint: 'पुरुष की स्त्री सांगा, किंवा खाली बटण दाबा.',
    questionsLeft: 'फक्त {n} प्रश्न बाकी.', retry2: 'आवाज नीट आला नाही. पुन्हा बोला, किंवा खाली बटण दाबा.', giveUp: 'काही हरकत नाही, डॉक्टर तुम्हाला विचारतील.',
    eraseConfirm: 'सर्व काढून टाकू का?', restart: 'पुन्हा सुरू करा', doneNote: 'तुमची नोंद डॉक्टरांना पाठवली आहे. बोर्डवर तुमचा नंबर पहा.',
    familyCue: 'तुम्ही त्यांच्या वतीने सांगत आहात.', rbConfirm: 'होय, बरोबर आहे', rbChange: 'बदला', pickRow: 'कोणती ओळ बदलायची? ती दाबा.',
    nabzSpeaking: 'नबज बोलत आहे', nowSpeak: 'आता बोला',
  },
  te: {
    complaintLabel: 'ఇబ్బంది', none: 'ఏమీ లేదు', noVoice: 'ఈ పరికరంలో ఈ భాషకు వాయిస్ లేదు. దయచేసి స్క్రీన్ చదవండి.',
    langPrompt: 'ఏ భాష?', whoPrompt: 'మీరు రోగి లేదా కుటుంబ సభ్యులా?', whoSelf: 'నేనే రోగిని', whoFamily: 'కుటుంబ సభ్యుడిని',
    complaintSelf: 'మీ ఇబ్బంది చెప్పండి.', complaintFamily: 'వారి ఇబ్బంది చెప్పండి.',
    retry: 'క్షమించండి, ఫోన్ దగ్గరగా పెట్టి మళ్ళీ చెప్పండి.',
    mismatch: 'మీరు {L} మాట్లాడుతున్నట్లు ఉంది. {L}లో మాట్లాడదామా?',
    simplerLead: 'సులభంగా:', deflect: 'డాక్టర్ మీ నోట్ చదివి చెబుతారు.',
    readbackSelf: 'మీరు చెప్పింది:', readbackFamily: 'మీరు చెప్పింది:', readbackAsk: 'సరైనదేనా?',
    submitPrompt: 'నోట్‌ను డాక్టర్‌కు పంపాలా?', submit: 'పంపండి', dontSubmit: 'పంపవద్దు',
    token: 'మీ టోకెన్ {n}.', discarded: 'మీ సమాచారం అంతా తొలగించబడింది.',
    doctorSaid: 'డాక్టర్ చెప్పారు:', doctorWrote: 'డాక్టర్ రాశారు:', askDoctor: 'ఇది డాక్టర్‌ను అడగండి.',
    thinking: 'ఒక్క నిమిషం...', typeHere: 'ఇక్కడ రాయండి', send: 'పంపండి', listen: 'వినండి', ask: 'అడగండి', speak: 'మాట్లాడండి',
    askMedQ: 'మీ ప్రశ్న చెప్పండి.', noRx: 'ఇంకా చీటీ లేదు.', enterToken: 'మీ టోకెన్ నంబర్ రాయండి',
    agePrompt: 'రోగి వయసు ఎంత?', sexPrompt: 'రోగి పురుషుడా, స్త్రీనా?', skip: 'వదిలేయండి',
    ageHint: 'వయసు సంవత్సరాల్లో చెప్పండి, ఉదా. యాభై ఐదు.', sexHint: 'పురుషుడా, స్త్రీనా చెప్పండి, లేదా కింద బటన్ నొక్కండి.',
    questionsLeft: 'ఇంకా {n} ప్రశ్నలు మాత్రమే.', retry2: 'శబ్దం స్పష్టంగా రాలేదు. మళ్ళీ చెప్పండి, లేదా కింద బటన్ నొక్కండి.', giveUp: 'పర్వాలేదు, డాక్టర్ మిమ్మల్ని అడుగుతారు.',
    eraseConfirm: 'అంతా తొలగించమంటారా?', restart: 'మళ్ళీ మొదలుపెట్టండి', doneNote: 'మీ నోట్ డాక్టర్‌కు పంపాం. బోర్డులో మీ నంబర్ చూడండి.',
    familyCue: 'మీరు వారి తరపున చెబుతున్నారు.', rbConfirm: 'అవును, సరైనదే', rbChange: 'మార్చండి', pickRow: 'ఏ వరుస మార్చాలి? దాన్ని నొక్కండి.',
    nabzSpeaking: 'నబ్జ్ మాట్లాడుతోంది', nowSpeak: 'ఇప్పుడు చెప్పండి',
  },
  bn: {
    complaintLabel: 'সমস্যা', none: 'কিছু নেই', noVoice: 'এই ডিভাইসে এই ভাষার ভয়েস নেই। অনুগ্রহ করে স্ক্রিন পড়ুন।',
    langPrompt: 'কোন ভাষা?', whoPrompt: 'আপনি রোগী না পরিবারের সদস্য?', whoSelf: 'আমি রোগী', whoFamily: 'পরিবারের সদস্য',
    complaintSelf: 'আপনার সমস্যা বলুন।', complaintFamily: 'ওনার সমস্যা বলুন।',
    retry: 'দুঃখিত, ফোন কাছে ধরে আবার বলুন।',
    mismatch: 'মনে হচ্ছে আপনি {L} বলছেন। {L}-এ কথা বলব?',
    simplerLead: 'সহজ ভাষায়:', deflect: 'ডাক্তার আপনার নোট পড়ে বলবেন।',
    readbackSelf: 'আপনি বলেছেন:', readbackFamily: 'আপনি বলেছেন:', readbackAsk: 'ঠিক আছে?',
    submitPrompt: 'নোট ডাক্তারকে পাঠাব?', submit: 'পাঠান', dontSubmit: 'পাঠাবেন না',
    token: 'আপনার টোকেন {n}।', discarded: 'আপনার সব তথ্য মুছে ফেলা হয়েছে।',
    doctorSaid: 'ডাক্তার বলেছেন:', doctorWrote: 'ডাক্তার লিখেছেন:', askDoctor: 'এটা ডাক্তারকে জিজ্ঞাসা করুন।',
    thinking: 'এক মিনিট...', typeHere: 'এখানে লিখুন', send: 'পাঠান', listen: 'শুনুন', ask: 'জিজ্ঞাসা করুন', speak: 'বলুন',
    askMedQ: 'আপনার প্রশ্ন বলুন।', noRx: 'এখনও প্রেসক্রিপশন নেই।', enterToken: 'আপনার টোকেন নম্বর লিখুন',
    agePrompt: 'রোগীর বয়স কত?', sexPrompt: 'রোগী পুরুষ না মহিলা?', skip: 'এড়িয়ে যান',
    ageHint: 'বয়স বছরে বলুন, যেমন পঞ্চান্ন।', sexHint: 'পুরুষ না মহিলা বলুন, বা নিচের বোতাম চাপুন।',
    questionsLeft: 'আর মাত্র {n}টি প্রশ্ন।', retry2: 'আওয়াজ স্পষ্ট শোনা যায়নি। আবার বলুন, বা নিচের বোতাম চাপুন।', giveUp: 'কোনো ব্যাপার না, ডাক্তার আপনাকে জিজ্ঞাসা করবেন।',
    eraseConfirm: 'সব মুছে ফেলব?', restart: 'আবার শুরু করুন', doneNote: 'আপনার নোট ডাক্তারকে পাঠানো হয়েছে। বোর্ডে আপনার নম্বর দেখুন।',
    familyCue: 'আপনি ওনার হয়ে বলছেন।', rbConfirm: 'হ্যাঁ, ঠিক আছে', rbChange: 'বদলান', pickRow: 'কোন লাইন বদলাবেন? সেটি চাপুন।',
    nabzSpeaking: 'নবজ বলছে', nowSpeak: 'এখন বলুন',
  },
  en: {
    complaintLabel: 'Problem', none: 'None', noVoice: 'No voice for this language on this device. Please read the screen.',
    langPrompt: 'Which language?', whoPrompt: 'Are you the patient, or a family member?', whoSelf: 'I am the patient', whoFamily: 'Family member',
    complaintSelf: 'Please tell me your problem.', complaintFamily: 'Please tell me their problem.',
    retry: 'Sorry, please hold the phone close and say that again.',
    mismatch: 'It sounds like you are speaking {L}. Shall we continue in {L}?',
    simplerLead: 'In simpler words:', deflect: 'The doctor will read your note and tell you.',
    readbackSelf: 'You said:', readbackFamily: 'You said:', readbackAsk: 'Is that right?',
    submitPrompt: 'Send this note to the doctor?', submit: 'Submit', dontSubmit: "Don't submit",
    token: 'Your token is {n}.', discarded: 'All your data has been deleted.',
    doctorSaid: 'Doctor said:', doctorWrote: 'Doctor wrote:', askDoctor: 'Please ask the doctor this.',
    thinking: 'One moment...', typeHere: 'Type here', send: 'Send', listen: 'Listen', ask: 'Ask', speak: 'Speak',
    askMedQ: 'Say your question.', noRx: 'No prescription yet.', enterToken: 'Enter your token number',
    agePrompt: 'How old is the patient?', sexPrompt: 'Is the patient male or female?', skip: 'Skip',
    ageHint: 'Say the age in years, like fifty-five.', sexHint: 'Say male or female, or tap a button below.',
    questionsLeft: 'Just {n} more to go.', retry2: 'I could not hear that clearly. Please say it again, or tap a button below.', giveUp: 'No problem, the doctor will ask you.',
    eraseConfirm: 'Delete everything?', restart: 'Start again', doneNote: 'Your note has been sent to the doctor. Look at the board for your number.',
    familyCue: 'You are speaking on their behalf.', rbConfirm: 'Yes, that is right', rbChange: 'Change', pickRow: 'Which line do you want to change? Tap it.',
    nabzSpeaking: 'Nabz is speaking', nowSpeak: 'Speak now',
  },
};

// ---- Age bands and sex (optional patient step). ids are stored; labels are what the doctor and nurse see. ----
export const AGE_BANDS = [
  { id: 'u5', label: '<5' }, { id: 'a5_17', label: '5\u201317' }, { id: 'a18_40', label: '18\u201340' }, { id: 'a41_60', label: '41\u201360' }, { id: 'a60p', label: '60+' },
];
export const SEX_OPTIONS = [
  { id: 'M', short: 'M', label: T('Purush', 'पुरुष', 'పురుషుడు', 'পুরুষ', 'Male') },
  { id: 'F', short: 'F', label: T('Mahila', 'स्त्री', 'స్త్రీ', 'মহিলা', 'Female') },
  { id: 'O', short: 'Other', label: T('Anya', 'इतर', 'ఇతర', 'অন্য', 'Other') },
];

// ---- Language-detection marker words (Roman and native scripts). ----
export const LANG_MARKERS = {
  hi: ['hai', 'hain', 'nahi', 'mujhe', 'bukhar', 'kab', 'se', 'ho', 'raha', 'rahi', 'mein', 'kya', 'aur', 'dard', 'din', 'haan', 'है', 'हैं', 'मुझे', 'नहीं', 'बुखार', 'में', 'क्या', 'और', 'दर्द', 'हूँ', 'हूं'],
  mr: ['aahe', 'ahe', 'mala', 'nahi', 'khup', 'taap', 'ani', 'kay', 'vajte', 'thandi', 'kadhi', 'zale', 'jhale', 'dukhte', 'होय', 'आहे', 'मला', 'नाही', 'खूप', 'ताप', 'आणि', 'काय', 'वाजते', 'झाले', 'दुखते', 'आहेत'],
  te: ['naaku', 'undi', 'ledu', 'jwaram', 'nenu', 'enduku', 'avunu', 'నాకు', 'ఉంది', 'లేదు', 'జ్వరం', 'నేను', 'అవును', 'ఎందుకు', 'ఉన్నాయి', 'నొప్పి'],
  bn: ['amar', 'ache', 'nei', 'jwor', 'hocche', 'ami', 'কেন', 'আমার', 'আছে', 'নেই', 'জ্বর', 'আমি', 'হচ্ছে', 'ব্যথা', 'হ্যাঁ'],
  en: ['the', 'is', 'have', 'since', 'pain', 'fever', 'yes', 'no', 'days', 'for', 'my', 'and', 'i', 'am', 'it'],
};
export const SCRIPT_LANG = [
  { re: /[ఀ-౿]/, lang: 'te' },
  { re: /[ঀ-৿]/, lang: 'bn' },
];

// ---- Answer interpretation lexicons ----
export const YES_WORDS = ['haan', 'han', 'ha', 'haa', 'ji', 'yes', 'yeah', 'yep', 'ok', 'okay', 'theek', 'thik', 'sahi', 'barobar', 'bilkul', 'hoy', 'ho', 'avunu', 'हां', 'हाँ', 'जी', 'ठीक', 'सही', 'होय', 'बरोबर', 'అవును', 'సరే', 'হ্যাঁ', 'ঠিক'];
export const NO_WORDS = ['nahi', 'nahin', 'nhi', 'no', 'nope', 'nako', 'ledu', 'नहीं', 'नाही', 'नको', 'లేదు', 'না'];
export const DONT_KNOW = ['pata nahi', 'pata nhi', 'pata nahin', 'malum nahi', 'maloom nahi', 'yaad nahi', 'dont know', 'do not know', 'not sure', 'पता नहीं', 'माहित नाही', 'తెలియదు', 'জানি না', 'पता नही'];
export const NOT_UNDERSTOOD = ['samjha nahi', 'samjha nhi', 'samajh nahi', 'samajh nahi aaya', 'samjhi nahi', 'dobara', 'phir se bolo', 'repeat', 'say again', 'i did not understand', 'dont understand', 'समझा नहीं', 'समझ नहीं आया', 'समजले नाही', 'అర్థం కాలేదు', 'বুঝিনি', 'বুঝতে পারিনি'];
export const DIAGNOSIS_REQUESTS = ['mujhe kya hua', 'kya hua hai mujhe', 'mujhe kya bimari', 'kya bimari hai', 'kaun si bimari', 'konsi bimari', 'what do i have', 'what is wrong with me', 'what happened to me', 'is it serious', 'mala kay zale', 'mala kay jhale', 'naaku emi aindi', 'amar ki hoyeche',
  'मुझे क्या हुआ', 'क्या बीमारी', 'मला काय झाले', 'నాకు ఏమైంది', 'আমার কী হয়েছে'];
// Medicine-question intents.
export const WHY_WORDS = ['kyun', 'kyu', 'kyon', 'kyo', 'kisliye', 'kis liye', 'kis cheez', 'kis kaam', 'why', 'for what', 'what is it for', 'kashasathi', 'enduku', 'endhuku', 'keno', 'क्यों', 'किसलिए', 'का', 'कशासाठी', 'ఎందుకు', 'దేనికి', 'কেন', 'কীসের জন্য'];
export const HOW_WORDS = ['kab', 'kaise', 'kitni', 'kitna', 'kitne', 'kab tak', 'kitni baar', 'when', 'how', 'how much', 'how many', 'dose', 'dosage', 'timing', 'kevha', 'kasa', 'kiti', 'ఎప్పుడు', 'ఎలా', 'ఎన్ని', 'কখন', 'কীভাবে', 'কতবার', 'कब', 'कैसे', 'कितनी', 'कितना', 'कधी', 'कसे'];

// ---- Known medicines (for "Needs check" and translation guard). aliases are other-script spellings. ----
export const KNOWN_MEDICINES = [
  { name: 'paracetamol', aliases: ['पैरासिटामोल', 'पॅरासिटामॉल', 'పారాసెటమాల్', 'প্যারাসিটামল'] },
  { name: 'dolo', aliases: ['डोलो'] },
  { name: 'crocin', aliases: ['क्रोसिन'] },
  { name: 'cetirizine', aliases: ['सेट्रिजिन', 'సెటిరిజైన్', 'সেটিরিজিন'] },
  { name: 'azithromycin', aliases: ['एज़िथ्रोमाइसिन', 'అజిత్రోమైసిన్'] },
  { name: 'amoxicillin', aliases: ['अमोक्सिसिलिन', 'అమోక్సిసిలిన్'] },
  { name: 'ibuprofen', aliases: ['brufen', 'ब्रूफेन', 'आइबुप्रोफेन', 'ఇబుప్రోఫెన్'] },
  { name: 'pantoprazole', aliases: ['पैंटोप्राज़ोल', 'పాంటోప్రజోల్'] },
  { name: 'omeprazole', aliases: ['ओमेप्राज़ोल'] },
  { name: 'ondansetron', aliases: ['ओन्डान्सेट्रॉन'] },
  { name: 'ors', aliases: ['ओआरएस'] },
  { name: 'metformin', aliases: ['मेटफॉर्मिन'] },
  { name: 'aspirin', aliases: ['एस्पिरिन'] },
  { name: 'diclofenac', aliases: ['डाइक्लोफेनाक'] },
  { name: 'domperidone', aliases: ['डोम्पेरिडोन'] },
  { name: 'vitamin', aliases: ['विटामिन'] },
  { name: 'ranitidine', aliases: [] },
  { name: 'loperamide', aliases: [] },
  { name: 'dicyclomine', aliases: [] },
  { name: 'ciprofloxacin', aliases: [] },
  { name: 'levocetirizine', aliases: [] },
];
export const MED_MARKERS = ['tab', 'tablet', 'cap', 'capsule', 'syp', 'syrup', 'inj', 'injection', 'drops', 'ointment', 'cream', 'goli', 'dawai', 'dawa'];
export const NUMBER_WORD_HINTS = [];

// ---- Demo: three patients played aloud as backup. utterances = what the patient says after language/who
// are tapped (complaint, then one answer per planned question, then the read-back reply). llm = canned extractor output. ----
export const DEMO_SCRIPTS = [
  { title: 'Fever patient', lang: 'hi', who: 'self', age: null, sex: null,
    utterances: ['Teen din se bukhar hai, kabhi aata hai kabhi jaata hai.', 'Haan, raat ko thand lagti hai.', 'Thoda sa.', 'Nahi.', 'Pata nahi, mummy ne di thi.', 'Nahi.', 'Haan, sahi hai.'], // 'Nahi.' answers the open question (other symptoms)
    llm: { complaints: ['bukhar 3 din se'], answered: [{ bankId: 'f1', status: 'said', quote: 'Teen din se' }, { bankId: 'f2', status: 'said', quote: 'kabhi aata hai kabhi jaata hai' }],
      questions: [{ bankId: 'f3' }, { bankId: 'f4' }, { bankId: 'f5' }, { bankId: 'f6' }] } },
  { title: 'Stomach pain, no red flag', lang: 'hi', who: 'self', age: 'a41_60', sex: 'M',
    utterances: ['Pet mein dard hai, do din se. Khoon nahi aaya.', 'Naabhi ke upar.', 'Haan, khane ke baad.', 'Ek baar.', 'Haan, Brufen li thi.', 'Thoda sar dard bhi hai.', 'Haan, sahi hai.'], // 'Thoda sar dard bhi hai.' answers the open question
    llm: { complaints: ['pet dard 2 din se'], answered: [{ bankId: 's2', status: 'said', quote: 'do din se' }, { bankId: 's5', status: 'denied', quote: 'Khoon nahi aaya' }],
      questions: [{ bankId: 's1' }, { bankId: 's3' }, { bankId: 's4' }, { bankId: 's6' }] } },
  { title: 'Family member, red flag', lang: 'hi', who: 'family', age: 'a60p', sex: 'M',
    utterances: ['Mere papa ko seene mein dard hai, aur saans phool rahi hai.', 'Aaj subah se.', 'Haan, baayein haath mein bhi jaata hai.', 'Haan, paseena bhi aa raha hai.', 'Haan, baithe hue bhi.', 'Nahi.', 'Nahi, koi dawai nahi li.', 'Nahi, bas itna hi.', 'Haan, sahi hai.'],
    llm: { complaints: ['seene mein dard', 'saans phoolna'], answered: [], questions: [{ bankId: 'c1' }, { bankId: 'c2' }, { bankId: 'c3' }, { bankId: 'c4' }, { bankId: 'c5' }, { bankId: 'c6' }] } },
];

// ---- Spoken Hindi: the screen shows Roman Hindi, but Hindi voices are trained on Devanagari and mispronounce Roman.
// spokenText() (core.js) swaps known words before speaking; unknown words (medicine names, English) and numbers stay as is. ----
export const HI_SPOKEN = {
  aap: 'आप', aapka: 'आपका', aapko: 'आपको', aapne: 'आपने', aasaan: 'आसान', aata: 'आता', aaya: 'आया', aaye: 'आए', aaiye: 'आइए', abhi: 'अभी',
  agar: 'अगर', allergy: 'एलर्जी', apna: 'अपना', apni: 'अपनी', aur: 'और', baad: 'बाद', baar: 'बार', baat: 'बात', badan: 'बदन', badhta: 'बढ़ता',
  bahar: 'बाहर', bahut: 'बहुत', bataiye: 'बताइए', bataya: 'बताया', batayenge: 'बताएँगे', batayiye: 'बताइए', bhasha: 'भाषा', bhejein: 'भेजें', bhejiye: 'भेजिए',
  bimari: 'बीमारी', bol: 'बोल', boliye: 'बोलिए', bolna: 'बोलना', bp: 'बीपी', brufen: 'ब्रुफ़ेन', bukhar: 'बुखार', bukhaar: 'बुखार', chalti: 'चलती', chakkar: 'चक्कर',
  dard: 'दर्द', data: 'डेटा', dawai: 'दवाई', dawa: 'दवा', di: 'दी', dikha: 'दिखा', din: 'दिन', diya: 'दिया', do: 'दो', doctor: 'डॉक्टर', dukhta: 'दुखता',
  ek: 'एक', gaya: 'गया', gaye: 'गए', goli: 'गोली', gym: 'जिम', haal: 'हाल', haan: 'हाँ', haath: 'हाथ', hai: 'है', hain: 'हैं', hamesha: 'हमेशा', hata: 'हटा',
  ho: 'हो', hoon: 'हूँ', hota: 'होता', hoti: 'होती', hui: 'हुई', hua: 'हुआ', ja: 'जा', jaa: 'जा', jaata: 'जाता', jalan: 'जलन', kab: 'कब', kabhi: 'कभी', kaha: 'कहा',
  kahan: 'कहाँ', kahin: 'कहीं', kal: 'कल', kar: 'कर', karein: 'करें', kaunsi: 'कौनसी', ke: 'के', khaane: 'खाने', khana: 'खाना', khane: 'खाने', khansi: 'खाँसी',
  khayi: 'खाई', khoon: 'ख़ून', khujli: 'खुजली', ki: 'की', kijiye: 'कीजिए', kisi: 'किसी', kitne: 'कितने', kiya: 'किया', ko: 'को', koi: 'कोई', kya: 'क्या',
  kyun: 'क्यों', kyon: 'क्यों', laal: 'लाल', lagataar: 'लगातार', lagta: 'लगता', lagti: 'लगती', li: 'ली', liye: 'लिए', likha: 'लिखा', likhiye: 'लिखिए',
  maaf: 'माफ़', main: 'मैं', mein: 'में', mera: 'मेरा', mere: 'मेरे', meri: 'मेरी', minute: 'मिनट', mujhe: 'मुझे', mummy: 'मम्मी', na: 'न', naabhi: 'नाभि',
  nahi: 'नहीं', nahin: 'नहीं', ne: 'ने', note: 'नोट', number: 'नंबर', paas: 'पास', padhkar: 'पढ़कर', painkiller: 'पेनकिलर', papa: 'पापा', parcha: 'पर्चा',
  parivaar: 'परिवार', pasina: 'पसीना', paseena: 'पसीना', aa: 'आ', pata: 'पता', patient: 'पेशेंट', pet: 'पेट', phir: 'फिर', phone: 'फ़ोन', phool: 'फूल', poochhiye: 'पूछिए', poochiye: 'पूछिए', potty: 'पॉटी',
  raat: 'रात', rahe: 'रहे', raha: 'रहा', rahi: 'रही', rakh: 'रख', rash: 'रैश', rehta: 'रहता', sa: 'सा', saans: 'साँस', sab: 'सब', safar: 'सफ़र', sahi: 'सही',
  sakta: 'सकता', sakti: 'सकती', sawal: 'सवाल', se: 'से', seene: 'सीने', shabdon: 'शब्दों', submit: 'सबमिट', sugar: 'शुगर', suniye: 'सुनिए', takleef: 'तकलीफ़',
  teen: 'तीन', tha: 'था', thand: 'ठंड', the: 'थे', thi: 'थी', thoda: 'थोड़ा', toh: 'तो', token: 'टोकन', ulti: 'उल्टी', unhe: 'उन्हें', unki: 'उनकी', unko: 'उनको',
  upar: 'ऊपर', utaarne: 'उतारने', utre: 'उतरे', wapas: 'वापस', ya: 'या', yahan: 'यहाँ', yeh: 'यह',
  is: 'इस', device: 'डिवाइस', par: 'पर', awaaz: 'आवाज़', kripya: 'कृपया', screen: 'स्क्रीन', padhiye: 'पढ़िए', tarika: 'तरीका', ka: 'का',
  saal: 'साल', jaise: 'जैसे', pachpan: 'पचपन', umar: 'उम्र', kitni: 'कितनी', purush: 'पुरुष', mahila: 'महिला', anya: 'अन्य', chhodiye: 'छोड़िए', bas: 'बस', sawaal: 'सवाल', aawaaz: 'आवाज़', saaf: 'साफ़',
  aayi: 'आई', neeche: 'नीचे', button: 'बटन', dabaiye: 'दबाइए', aapse: 'आपसे', poochh: 'पूछ', lenge: 'लेंगे', mita: 'मिटा', dein: 'दें', shuru: 'शुरू',
  bhej: 'भेज', board: 'बोर्ड', dekhiye: 'देखिए', taraf: 'तरफ़', bata: 'बता', badlo: 'बदलो', line: 'लाइन', badalni: 'बदलनी', use: 'उसे', nabz: 'नब्ज़', ab: 'अब',
  hindi: 'हिंदी', marathi: 'मराठी', telugu: 'तेलुगु', bengali: 'बंगाली', english: 'इंग्लिश',
  jabde: 'जबड़े', peeth: 'पीठ', tak: 'तक', bhi: 'भी', iske: 'इसके', saath: 'साथ', aaram: 'आराम', karte: 'करते', waqt: 'वक़्त', phoolti: 'फूलती', baithe: 'बैठे', hue: 'हुए',
  pehle: 'पहले', dil: 'दिल', alawa: 'अलावा', kuch: 'कुछ',
};

// ---- Answer clean-up: words dropped from the detail of an answer (the yes/no/don't-know lexicons above are dropped too). ----
export const FILLER_ANSWER = ['ji', 'haan ji', 'accha', 'achha', 'toh', 'to', 'matlab', 'woh', 'umm', 'hmm', 'bas', 'na', 'yaar', 'ok', 'okay', 'theek'];

// ---- Yes / No / Don't know words in each language (button labels and read-back status words). ----
export const YNK = { hi: ['Haan', 'Nahi', 'Pata nahi'], mr: ['होय', 'नाही', 'माहित नाही'], te: ['అవును', 'లేదు', 'తెలియదు'], bn: ['হ্যাঁ', 'না', 'জানি না'], en: ['Yes', 'No', "Don't know"] };
