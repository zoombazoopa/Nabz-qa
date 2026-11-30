// Static data for Nabz. No logic here; core.js imports from this file only.

const LANGS = [
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', speech: 'hi-IN', aliases: ['hindi', 'हिंदी', 'हिन्दी'] },
  { code: 'mr', name: 'Marathi', native: 'मराठी', speech: 'mr-IN', aliases: ['marathi', 'मराठी'] },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', speech: 'te-IN', aliases: ['telugu', 'తెలుగు'] },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', speech: 'bn-IN', aliases: ['bengali', 'bangla', 'বাংলা'] },
  { code: 'en', name: 'English', native: 'English', speech: 'en-IN', aliases: ['english', 'angrezi', 'इंग्लिश', 'अंग्रेजी'] },
];

// ---- Red flags: editable list. terms are lower-case, punctuation-free token sequences. ----
const RED_FLAG_SEEDS = [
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
const NEGATORS = ['nahi', 'nahin', 'nhi', 'nahee', 'no', 'not', 'never', 'nako', 'ledu', 'kaadu', 'nei', 'नहीं', 'नाही', 'नको', 'లేదు', 'కాదు', 'নেই', 'নয়'];
// Unsure markers always flag (they also hide the "nahi" they contain from the negator check).
const UNSURE_MARKERS = ['pata nahi', 'pata nhi', 'pata nahin', 'pata nai', 'malum nahi', 'maloom nahi', 'shayad', 'shaayad', 'kadachit', 'maybe', 'perhaps',
  'not sure', 'dont know', 'do not know', 'lagta hai', 'ho sakta hai', 'पता नहीं', 'शायद', 'माहित नाही', 'कदाचित', 'తెలియదు', 'বুঝতে পারছি না', 'জানি না'];
// Tokens that split a sentence into clauses (besides punctuation).
const CLAUSE_WORDS = ['aur', 'lekin', 'magar', 'but', 'and', 'ya', 'or', 'ani', 'aani', 'pan', 'kinva', 'parantu', 'और', 'लेकिन', 'मगर', 'या', 'आणि', 'पण', 'किंवा', 'మరియు', 'కానీ', 'এবং', 'কিন্তু', 'বা'];
// Filler tokens allowed between words of a red-flag phrase ("seene mein bahut dard").
const FILLER_WORDS = ['bahut', 'tez', 'zor', 'ka', 'ki', 'ke', 'bhaari', 'bhari', 'jyada', 'zyada', 'halka', 'achanak', 'very', 'severe', 'bahot'];

// ---- Question bank. {S} = "you" / "they" (family says unhe, not aapko). ----
const T = (hi, mr, te, bn, en) => ({ hi, mr, te, bn, en });
const BANK_SEED = [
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
  { id: 'x1', topic: 'General', source: 'seed', status: 'proposed',
    text: T('Kisi dawai se allergy hai?', 'कोणत्या औषधाची अ‍ॅलर्जी आहे का?', 'ఏ మందుకైనా అలెర్జీ ఉందా?', 'কোনো ওষুধে অ্যালার্জি আছে কি?', 'Any allergy to medicines?'),
    simple: { hi: 'Kisi dawai se rash ya khujli hoti hai?' } },
  { id: 'x2', topic: 'General', source: 'seed', status: 'proposed',
    text: T('Sugar ya BP ki bimari hai?', 'मधुमेह किंवा रक्तदाब आहे का?', 'షుగర్ లేదా బీపీ ఉందా?', 'ডায়াবেটিস বা প্রেসার আছে কি?', 'Any diabetes or blood pressure?'),
    simple: { hi: 'Sugar ya BP ki dawai chalti hai?' } },
];

// ---- UI strings (spoken and shown). Hindi is Roman script as in the product spec. ----
const STR = {
  hi: {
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
  },
  mr: {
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
  },
  te: {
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
  },
  bn: {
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
  },
  en: {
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
  },
};

// ---- Language-detection marker words (Roman and native scripts). ----
const LANG_MARKERS = {
  hi: ['hai', 'hain', 'nahi', 'mujhe', 'bukhar', 'kab', 'se', 'ho', 'raha', 'rahi', 'mein', 'kya', 'aur', 'dard', 'din', 'haan', 'है', 'हैं', 'मुझे', 'नहीं', 'बुखार', 'में', 'क्या', 'और', 'दर्द', 'हूँ', 'हूं'],
  mr: ['aahe', 'ahe', 'mala', 'nahi', 'khup', 'taap', 'ani', 'kay', 'vajte', 'thandi', 'kadhi', 'zale', 'jhale', 'dukhte', 'होय', 'आहे', 'मला', 'नाही', 'खूप', 'ताप', 'आणि', 'काय', 'वाजते', 'झाले', 'दुखते', 'आहेत'],
  te: ['naaku', 'undi', 'ledu', 'jwaram', 'nenu', 'enduku', 'avunu', 'నాకు', 'ఉంది', 'లేదు', 'జ్వరం', 'నేను', 'అవును', 'ఎందుకు', 'ఉన్నాయి', 'నొప్పి'],
  bn: ['amar', 'ache', 'nei', 'jwor', 'hocche', 'ami', 'কেন', 'আমার', 'আছে', 'নেই', 'জ্বর', 'আমি', 'হচ্ছে', 'ব্যথা', 'হ্যাঁ'],
  en: ['the', 'is', 'have', 'since', 'pain', 'fever', 'yes', 'no', 'days', 'for', 'my', 'and', 'i', 'am', 'it'],
};
const SCRIPT_LANG = [
  { re: /[ఀ-౿]/, lang: 'te' },
  { re: /[ঀ-৿]/, lang: 'bn' },
];

// ---- Answer interpretation lexicons ----
const YES_WORDS = ['haan', 'han', 'ha', 'haa', 'ji', 'yes', 'yeah', 'yep', 'ok', 'okay', 'theek', 'thik', 'sahi', 'barobar', 'bilkul', 'hoy', 'ho', 'avunu', 'हां', 'हाँ', 'जी', 'ठीक', 'सही', 'होय', 'बरोबर', 'అవును', 'సరే', 'হ্যাঁ', 'ঠিক'];
const NO_WORDS = ['nahi', 'nahin', 'nhi', 'no', 'nope', 'nako', 'ledu', 'नहीं', 'नाही', 'नको', 'లేదు', 'না'];
const DONT_KNOW = ['pata nahi', 'pata nhi', 'pata nahin', 'malum nahi', 'maloom nahi', 'yaad nahi', 'dont know', 'do not know', 'not sure', 'पता नहीं', 'माहित नाही', 'తెలియదు', 'জানি না', 'पता नही'];
const NOT_UNDERSTOOD = ['samjha nahi', 'samjha nhi', 'samajh nahi', 'samajh nahi aaya', 'samjhi nahi', 'dobara', 'phir se bolo', 'repeat', 'say again', 'i did not understand', 'dont understand', 'समझा नहीं', 'समझ नहीं आया', 'समजले नाही', 'అర్థం కాలేదు', 'বুঝিনি', 'বুঝতে পারিনি'];
const DIAGNOSIS_REQUESTS = ['mujhe kya hua', 'kya hua hai mujhe', 'mujhe kya bimari', 'kya bimari hai', 'kaun si bimari', 'konsi bimari', 'what do i have', 'what is wrong with me', 'what happened to me', 'is it serious', 'mala kay zale', 'mala kay jhale', 'naaku emi aindi', 'amar ki hoyeche',
  'मुझे क्या हुआ', 'क्या बीमारी', 'मला काय झाले', 'నాకు ఏమైంది', 'আমার কী হয়েছে'];
// Medicine-question intents.
const WHY_WORDS = ['kyun', 'kyu', 'kyon', 'kyo', 'kisliye', 'kis liye', 'kis cheez', 'kis kaam', 'why', 'for what', 'what is it for', 'kashasathi', 'enduku', 'endhuku', 'keno', 'क्यों', 'किसलिए', 'का', 'कशासाठी', 'ఎందుకు', 'దేనికి', 'কেন', 'কীসের জন্য'];
const HOW_WORDS = ['kab', 'kaise', 'kitni', 'kitna', 'kitne', 'kab tak', 'kitni baar', 'when', 'how', 'how much', 'how many', 'dose', 'dosage', 'timing', 'kevha', 'kasa', 'kiti', 'ఎప్పుడు', 'ఎలా', 'ఎన్ని', 'কখন', 'কীভাবে', 'কতবার', 'कब', 'कैसे', 'कितनी', 'कितना', 'कधी', 'कसे'];

// ---- Known medicines (for "Needs check" and translation guard). aliases are other-script spellings. ----
const KNOWN_MEDICINES = [
  { name: 'paracetamol', aliases: ['पैरासिटामोल', 'पॅरासिटामॉल', 'పారాసెటమాల్', 'প্যারাসিটামল'] },
  { name: 'dolo', aliases: ['डोलो'] },
  { name: 'crocin', aliases: ['क्रोसिन'] },
  { name: 'cetirizine', aliases: ['सेट्रिजिन', 'సెటిరిజైన్', 'সেটিরিজিন'] },
  { name: 'azithromycin', aliases: ['एज़िथ्रोमाइसिन', 'అజిత్రోమైసిన్'] },
  { name: 'amoxicillin', aliases: ['अमोक्सिसिलिन', 'అమోక్సిసిలిన్'] },
  { name: 'ibuprofen', aliases: ['आइबुप्रोफेन', 'ఇబుప్రోఫెన్'] },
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
const MED_MARKERS = ['tab', 'tablet', 'cap', 'capsule', 'syp', 'syrup', 'inj', 'injection', 'drops', 'ointment', 'cream', 'goli', 'dawai', 'dawa'];
const NUMBER_WORD_HINTS = [];

// ---- Demo: three patients played aloud as backup. utterances = what the patient says after language/who
// are tapped (complaint, then one answer per planned question, then the read-back reply). llm = canned extractor output. ----
const DEMO_SCRIPTS = [
  { title: 'Fever patient', lang: 'hi', who: 'self',
    utterances: ['Teen din se bukhar hai, kabhi aata kabhi jaata', 'Haan, raat ko', 'Pata nahi', 'Nahi', 'Haan'],
    llm: { complaints: ['bukhar 3 din se'], answered: [{ bankId: 'f1', status: 'said', quote: 'teen din se bukhar' }, { bankId: 'f2', status: 'said', quote: 'kabhi aata kabhi jaata' }],
      questions: [{ bankId: 'f3' }, { bankId: 'f4' }, { bankId: 'f5' }] } },
  { title: 'Stomach pain, no red flag', lang: 'hi', who: 'self',
    utterances: ['Pet mein dard hai, khoon nahi', 'Upar ki taraf', 'Do din se', 'Nahi', 'Haan'],
    llm: { complaints: ['pet dard'], answered: [], questions: [{ bankId: 's1' }, { bankId: 's2' }, { bankId: 's3' }] } },
  { title: 'Family member, red flag', lang: 'hi', who: 'family',
    utterances: ['Papa ko seene mein dard hai, saans phool rahi hai', 'Haan, bahut', 'Haan'],
    llm: { complaints: ['seene mein dard', 'saans phoolna'], answered: [], questions: [{ text: 'Kya pasina aa raha hai?' }] } },
];
// Pure logic for Nabz. Imports only from data.js. No DOM, no network, no storage.
  LANGS, RED_FLAG_SEEDS, NEGATORS, UNSURE_MARKERS, CLAUSE_WORDS, FILLER_WORDS, STR, LANG_MARKERS, SCRIPT_LANG,
  YES_WORDS, NO_WORDS, DONT_KNOW, NOT_UNDERSTOOD, DIAGNOSIS_REQUESTS, WHY_WORDS, HOW_WORDS, KNOWN_MEDICINES,
} from './data.js';

// =====================================================================
// Policy constants (error handling decisions live here, not in the UI)
// =====================================================================
const ERROR_POLICY = {
  silenceTimeoutMs: 8000,   // no answer in 8 seconds
  noAnswerReasks: 1,        // ask once more, then mark "not asked"
  maxFailedTries: 2,        // noise / silence / low confidence: after 2 tries show a text box
  minConfidence: 0.5,
  wisprMaxFailures: 2,      // then fall back to Web Speech without losing the transcript
  wisprRetries: 1, wisprTimeoutMs: 15000,
  llmRetries: 1, llmTimeoutMs: 20000,
  maxQuestions: 6,
  maxRecordMs: 20000,
};
const NURSE_ACTIONS = ['see_earlier', 'keep_in_queue', 'send_to_emergency'];

// =====================================================================
// Text helpers
// =====================================================================
function fmt(s, vars) {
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
function detectRedFlags(text, phrases) {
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
function isRedFlag(text, phrases) { return detectRedFlags(text, phrases).flagged; }
function addRedFlagPhrase(phrases, p) {
  const id = p.id || ('custom' + (phrases.length + 1));
  return phrases.concat([{ id, label: p.label, terms: p.terms.map(t => cleanBase(t).trim()) }]);
}
// Nurse "Missed red flag": the missed words become a proposal the doctor must approve.
function proposeMissedRedFlag(wordsText, label) {
  const t = cleanBase(wordsText).replace(/[,.;!?।|:]/g, ' ').trim().replace(/\s+/g, ' ');
  return { status: 'proposed', label: label || 'Missed: ' + t, terms: [t] };
}
function approveRedFlagProposal(phrases, proposal) {
  if (!proposal || proposal.status !== 'proposed') return phrases;
  return addRedFlagPhrase(phrases, { label: proposal.label, terms: proposal.terms });
}
// The LLM can never clear a flag: code flags are kept as-is; LLM may only add.
function mergeFlags(codeFlags, llmFlags) {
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
function verifyQuote(quote, transcript) {
  const q = quoteNorm(quote);
  if (!q) return false;
  return (' ' + quoteNorm(transcript) + ' ').indexOf(' ' + q + ' ') >= 0;
}

// =====================================================================
// Question text helpers
// =====================================================================
const SUBJ = { hi: ['Aapko', 'Unhe'], mr: ['तुम्हाला', 'त्यांना'], te: ['మీకు', 'వారికి'], bn: ['আপনার', 'ওনার'], en: ['you', 'they'] };
function questionText(q, lang, who) {
  let t = q.text;
  if (t && typeof t === 'object') t = t[lang] || t.en || t.hi || Object.values(t)[0] || '';
  const subj = ((q.subject && q.subject[lang]) || SUBJ[lang] || SUBJ.en)[who === 'family' ? 1 : 0];
  return fmt(t, { S: subj });
}
function simplerQuestion(q, lang, who) {
  const s = q.simple && q.simple[lang];
  return (STR[lang] || STR.hi).simplerLead + ' ' + (s || questionText(q, lang, who));
}
function baseText(q) { return questionText(q, 'en', 'self'); }

// =====================================================================
// LLM request / guard / question plan
// =====================================================================
function buildLlmRequest({ patientId, transcript, bank, lang }) {
  const approved = (bank || []).filter(q => q.status === 'approved').map(q => ({ id: q.id, topic: q.topic, question: baseText(q) }));
  const system = 'You extract structured intake data from a patient transcript for a doctor. Reply with JSON only: ' +
    '{"complaints":[string],"answered":[{"bankId":string,"status":"said"|"denied"|"dont_know","quote":string}],' +
    '"questions":[{"bankId":string}|{"text":string}]}. "quote" MUST be copied exactly, word for word, from the transcript, in the language it was spoken. ' +
    'Do not translate or correct words; keep mixed languages as spoken. "answered" lists bank questions the patient already answered. ' +
    '"questions" lists what to ask next: use bankId for the doctor\'s approved questions that are relevant to the complaint; add at most 2 new {"text"} questions only if essential, ' +
    'written in the patient\'s language as a short question. NEVER give a diagnosis, advice, or any field other than these three. Never decide whether something is an emergency.';
  return { patientId, lang, system, user: JSON.stringify({ patientId, language: lang, transcript, bank: approved }) };
}
function assertNoName(payload, name) {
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
function guardLlmOutput(raw, ctx) {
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
// Bank ids in bank order, answered ones skipped, invented ones tagged and last, max 6 in total.
function buildQuestionPlan(bank, guarded, max) {
  const limit = max || ERROR_POLICY.maxQuestions;
  const answered = new Set((guarded.answered || []).map(a => a.bankId));
  let ids = (guarded.bankIds || []).filter(id => !answered.has(id));
  const invented = guarded.invented || [];
  if (!ids.length && !invented.length) {
    const fb = fallbackPlan(bank, Array.from(answered), limit);
    return fb;
  }
  const items = bank.filter(q => ids.indexOf(q.id) >= 0).map(q => ({ id: q.id, bankId: q.id, text: q.text, simple: q.simple, tag: null, source: 'bank' }));
  invented.forEach((q, i) => items.push({ id: 'ai' + (i + 1), bankId: null, text: q.text, tag: 'AI-suggested', source: 'ai' }));
  return items.slice(0, limit);
}
function fallbackPlan(bank, answeredIds, max) {
  const done = new Set(answeredIds || []);
  return bank.filter(q => q.status === 'approved' && !done.has(q.id)).slice(0, max || ERROR_POLICY.maxQuestions)
    .map(q => ({ id: q.id, bankId: q.id, text: q.text, simple: q.simple, tag: null, source: 'bank' }));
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
function extractNumbers(text) { return (digitsToAscii(text).match(/\d+(?:\.\d+)?/g) || []).sort(); }
function candidateMeds(text) { // names that follow tab/syp/... markers, plus every known medicine
  const t = words(text), out = new Set();
  t.forEach((tok, i) => {
    const c = canonMed(tok); if (c) out.add(c);
    if (RX_MARKERS.indexOf(tok) >= 0 && t[i + 1] && /^[a-z]{3,}$/.test(t[i + 1]) && RX_MARKERS.indexOf(t[i + 1]) < 0) out.add(canonMed(t[i + 1]) || t[i + 1]);
  });
  return Array.from(out);
}
function extractMedicines(text) { return candidateMeds(text).sort(); }
function checkTranslation(original, translated) {
  const om = extractMedicines(original), tm = extractMedicines(translated);
  const missing = om.filter(m => tm.indexOf(m) < 0), added = tm.filter(m => om.indexOf(m) < 0);
  const on = extractNumbers(original), tn = extractNumbers(translated);
  const numbersOk = JSON.stringify(on) === JSON.stringify(tn);
  const ok = !missing.length && !added.length && numbersOk;
  return { ok, missing, added, numbersOk, reason: ok ? '' : (missing.length ? 'medicine dropped' : added.length ? 'medicine added' : 'numbers changed') };
}
// If the translation adds, drops or changes a medicine name or number, read the original.
function chooseSpokenPrescription(original, translated) {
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
function medicineNeedsCheck(text) {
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
function answerMedicineQuestion(question, rec, lang) {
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
function canReleasePrescription(rec) {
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
const TOPIC_ALIAS = { fever: 'Fever', bukhar: 'Fever', jwar: 'Fever', 'stomach pain': 'Stomach pain', 'pet dard': 'Stomach pain', 'pet mein dard': 'Stomach pain', stomach: 'Stomach pain', pet: 'Stomach pain' };
const ASK_RE = /^(.+?)\s+(?:mein|me|main|ke liye|ke saath|ke sath)\s+(.+?)\s+(?:bhi\s+)?(?:poochho|puchho|pucho|poochiye|puchiye|poochna|puchna|pooch|puch|ask)\s*$/;
const ASK_EN = /^(?:please\s+)?ask\s+(?:about\s+)?(.+?)\s+(?:in|for|under)\s+(.+?)\s*$/;
function parseDoctorQuestion(utterance) {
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
function addQuestionToBank(bank, p) {
  const n = bank.filter(q => /^d\d+$/.test(q.id)).length + 1;
  const item = { id: 'd' + n, topic: p.topic, source: 'doctor', status: 'pending', text: p.text };
  let at = -1; bank.forEach((q, i) => { if (q.topic === p.topic) at = i; });
  const out = bank.slice(); out.splice(at < 0 ? out.length : at + 1, 0, item); return out;
}
function confirmQuestion(bank, id) { return bank.map(q => q.id === id ? { ...q, status: 'approved' } : q); }
function approveProposed(bank, id) { return bank.map(q => q.id === id && q.status === 'proposed' ? { ...q, status: 'approved' } : q); }
function rejectProposed(bank, id) { return bank.filter(q => !(q.id === id && (q.status === 'proposed' || q.status === 'pending'))); }

// =====================================================================
// VIEWS: doctor queue + summary, nurse alerts
// =====================================================================
function buildDoctorQueue(patients) {
  return (patients || []).filter(p => p.submitted).slice().sort((a, b) => a.token - b.token)
    .map(p => ({ id: p.id, token: p.token, flagged: !!(p.flags && p.flags.length), seen: !!p.seen }));
}
function transcriptText(p) { return (p.transcript || []).map(t => (t && t.text != null ? t.text : t)).join('\n'); }
function buildSummary(patient, bank) {
  const tx = transcriptText(patient), answers = patient.answers || {}, plan = patient.plan || [];
  const planIds = new Set(plan.map(p => p.id)), inc = patient.incorrect || {};
  const mk = (key, question, a, extra) => {
    const status = a ? a.status : 'not_asked';
    const quote = a && a.quote ? a.quote : '';
    const quoteOk = quote ? verifyQuote(quote, tx) : null;
    const medCheck = quote ? medicineNeedsCheck(quote).length > 0 : false;
    const needsCheck = (quote && !quoteOk) || medCheck || false;
    return { key, question, status, answer: quote, quote, quoteOk, needsCheck, badge: needsCheck ? 'Needs check' : '', incorrect: !!inc[key], ...extra };
  };
  const lines = [];
  (bank || []).forEach(q => {
    if (answers[q.id] || planIds.has(q.id)) lines.push(mk(q.id, baseText(q), answers[q.id], { source: 'bank', aiTag: '' }));
  });
  plan.filter(p => p.tag === 'AI-suggested' || p.source === 'ai').forEach(p => lines.push(mk(p.id, typeof p.text === 'string' ? p.text : baseText(p), answers[p.id], { source: 'ai', aiTag: 'not from your list' })));
  return { token: patient.token, complaints: (patient.complaints || []).slice(), lines };
}
function markLineIncorrect(patient, key) {
  const inc = { ...(patient.incorrect || {}) };
  if (inc[key]) delete inc[key]; else inc[key] = true;
  return { ...patient, incorrect: inc };
}
function consistencyNote(patient, flag) {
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
function buildNurseAlerts(patients, log) {
  const handled = new Set((log || []).map(l => l.patientId));
  return (patients || []).filter(p => p.flags && p.flags.length && !handled.has(p.id)).slice().sort((a, b) => a.token - b.token)
    .map(p => ({ patientId: p.id, token: p.token, quote: p.flags[0].quote, quotes: p.flags.map(f => f.quote), label: p.flags[0].label,
      consistencyNote: consistencyNote(p, p.flags[0]), actions: NURSE_ACTIONS.slice() }));
}
function recordNurseAction(log, entry) {
  if (NURSE_ACTIONS.indexOf(entry.action) < 0) throw new Error('unknown nurse action: ' + entry.action);
  return (log || []).concat([{ ...entry, at: entry.at != null ? entry.at : Date.now() }]);
}

// =====================================================================
// SPEECH / ANSWER INTERPRETATION + ERROR HANDLING DECISIONS
// =====================================================================
function classifyTranscript(r) {
  const text = String((r && r.text) || '').trim();
  if (!text) return 'silence';
  if (r.multipleSpeakers) return 'noise';
  if (!/[\p{L}\p{N}]/u.test(text)) return 'noise';
  if (r.confidence != null && r.confidence < ERROR_POLICY.minConfidence) return 'low_confidence';
  return 'ok';
}
function nextAfterFailedTry(failCount) {
  return failCount >= ERROR_POLICY.maxFailedTries ? { action: 'show_textbox' } : { action: 'retry', promptKey: 'retry' };
}
function handleNoAnswer(count) { return count < ERROR_POLICY.noAnswerReasks ? { action: 'reask' } : { action: 'mark_not_asked' }; }
function chooseSttEngine(o) {
  if (o.wisprConfigured && (o.wisprFailures || 0) < ERROR_POLICY.wisprMaxFailures) return 'wispr';
  if (o.webSpeechAvailable && (o.webSpeechFailures || 0) < ERROR_POLICY.maxFailedTries) return 'webspeech';
  return 'typing';
}
function shouldRetry(kind, attempts) {
  const max = kind === 'wispr' ? ERROR_POLICY.wisprRetries : kind === 'llm' ? ERROR_POLICY.llmRetries : 0;
  return attempts < max;
}
function timeoutFor(kind) { return kind === 'wispr' ? ERROR_POLICY.wisprTimeoutMs : kind === 'llm' ? ERROR_POLICY.llmTimeoutMs : ERROR_POLICY.silenceTimeoutMs; }

function detectLanguage(text) {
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
function languageMismatchPrompt(chosen, detected) {
  const d = langObj(detected), L = (chosen === 'hi' || chosen === 'en') ? d.name : d.native;
  return fmt(frame(chosen).mismatch, { L });
}
function isLanguageMismatch(chosen, text) {
  const d = detectLanguage(text);
  if (!d.lang || d.lang === chosen || d.lang === 'en') return null;
  return d.confidence >= 0.8 && d.score >= 2 || (d.confidence === 1 && d.score >= 3) ? d.lang : null;
}
function parseLanguageChoice(text) {
  const t = String(text || '').toLowerCase();
  const l = LANGS.find(x => x.aliases.some(a => t.indexOf(a.toLowerCase()) >= 0));
  return l ? l.code : null;
}
function interpretAnswer(text) {
  const t = words(text);
  if (hasPhrase(text, NOT_UNDERSTOOD)) return { kind: 'not_understood' };
  if (hasPhrase(text, DIAGNOSIS_REQUESTS)) return { kind: 'diagnosis_request' };
  if (hasPhrase(text, DONT_KNOW)) return { kind: 'dont_know' };
  if (t.length <= 2 && t.length > 0 && NO_WORDS.indexOf(t[0]) >= 0) return { kind: 'denied' };
  return { kind: 'said' };
}
function interpretReadbackReply(text) {
  const t = words(text);
  if (!t.length) return { kind: 'unclear' };
  if (t.every(w => YES_WORDS.indexOf(w) >= 0) || (YES_WORDS.indexOf(t[0]) >= 0 && t.length <= 3)) return { kind: 'confirm' };
  if (NO_WORDS.indexOf(t[0]) >= 0) {
    const rest = String(text).replace(/^\s*[\p{L}\p{M}]+[\s,.;:!\-।]*/u, '').trim();
    return rest ? { kind: 'correct', replacement: rest } : { kind: 'unclear' };
  }
  return { kind: 'unclear' };
}
function buildReadback(entries, lang, who) {
  const F = frame(lang);
  if (!entries.length) return '';
  return (who === 'family' ? F.readbackFamily : F.readbackSelf) + ' ' + entries.map(e => e.quote).join(', ') + '. ' + F.readbackAsk;
}

// =====================================================================
// PATIENT FLOW (pure reducer). Effects are executed by the UI.
// =====================================================================
const DURATION_WORDS = ['din', 'dino', 'hafte', 'hafta', 'mahine', 'mahina', 'ghante', 'ghanta', 'saal', 'day', 'days', 'week', 'weeks', 'month', 'months', 'hour', 'hours', 'year', 'दिन', 'आठवडे', 'महिने', 'दिवस'];
const STOP = ['se', 'ko', 'ka', 'ki', 'ke', 'hai', 'ho', 'the', 'a', 'is', 'and'];
const FAMILY_WORDS = ['parivaar', 'parivar', 'family', 'papa', 'mummy', 'maa', 'pitaji', 'beta', 'bhai', 'behen', 'dadi', 'dada', 'पापा', 'परिवार', 'कुटुंब', 'కుటుంబ', 'পরিবার'];
const SELF_WORDS = ['patient', 'main', 'mai', 'mein', 'khud', 'myself', 'self', 'me', 'मैं', 'मी', 'నేను', 'ఆমি', 'আমি'];

function initPatientState(o) {
  return { id: o.id, token: null, step: 'language', lang: null, who: null, transcript: [], complaintText: [], complaints: [], answers: {}, plan: [], idx: 0,
    failCount: 0, noAnswerCount: 0, textbox: false, flags: [], pending: null, langDismissed: false, savedForDoctor: [], submitted: false, incorrect: {}, readbackEntries: [] };
}
function stepListens(st) { return ['language', 'who', 'complaint', 'questions', 'readback', 'submit'].indexOf(st.step) >= 0; }
const say = (st, key, vars) => fmt((STR[st.lang || 'hi'] || STR.hi)[key], vars);
const sp = (text, extra) => ({ type: 'speak', text, ...(extra || {}) });
function complaintPrompt(st) { return say(st, st.who === 'family' ? 'complaintFamily' : 'complaintSelf'); }
function askCurrent(st, fx, simpler) {
  const q = st.plan[st.idx];
  if (simpler) fx.push(sp(simplerQuestion(q, st.lang, st.who), { kind: 'question', qid: q.id, simpler: true }));
  else fx.push(sp(questionText(q, st.lang, st.who), { kind: 'question', qid: q.id, tag: q.tag }));
}
function readbackEntries(st, bank) {
  const e = [];
  (bank || []).forEach(q => { const a = st.answers[q.id]; if (a && a.status === 'said' && a.quote) e.push({ key: q.id, quote: a.quote }); });
  st.plan.filter(p => p.source === 'ai').forEach(p => { const a = st.answers[p.id]; if (a && a.status === 'said' && a.quote) e.push({ key: p.id, quote: a.quote }); });
  if (!e.some(x => (st.answers[x.key] || {}).source === 'llm') && st.complaintText.length) e.unshift({ key: 'complaint', quote: st.complaintText[0] });
  return e;
}
function toReadback(st, fx, ctx) {
  st.readbackEntries = readbackEntries(st, ctx.bank);
  if (!st.readbackEntries.length) { st.step = 'submit'; fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' })); return; }
  st.step = 'readback';
  fx.push(sp(buildReadback(st.readbackEntries, st.lang, st.who), { kind: 'readback' }));
}
function startQuestions(st, fx, ctx) {
  st.idx = 0; st.noAnswerCount = 0;
  if (!st.plan.length) { toReadback(st, fx, ctx); return; }
  st.step = 'questions'; askCurrent(st, fx);
}
function nextQuestion(st, fx, ctx) {
  st.idx++; st.noAnswerCount = 0;
  if (st.idx >= st.plan.length) toReadback(st, fx, ctx); else askCurrent(st, fx);
}
function failTry(st, fx) {
  st.failCount++;
  const r = nextAfterFailedTry(st.failCount);
  if (r.action === 'show_textbox') { st.textbox = true; fx.push({ type: 'show_textbox' }); }
  fx.push(sp(say(st, 'retry'), { kind: 'retry' }));
}
function pickCorrectionTarget(entries, replacement) {
  const rt = words(replacement).filter(w => STOP.indexOf(w) < 0), dur = rt.some(w => DURATION_WORDS.indexOf(w) >= 0);
  let best = null, bs = -1;
  entries.forEach(e => {
    const et = words(e.quote);
    let s = rt.filter(w => et.indexOf(w) >= 0).length;
    if (dur && et.some(w => DURATION_WORDS.indexOf(w) >= 0)) s += 2;
    if (s > bs) { bs = s; best = e; }
  });
  return best;
}
function handleContent(st, fx, text, ctx) {
  const it = interpretAnswer(text);
  if (st.step === 'language') {
    const l = parseLanguageChoice(text);
    if (l) { st.lang = l; st.token = st.token || ctx.nextToken; st.step = 'who'; fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' })); }
    else fx.push(sp(STR.hi.langPrompt, { kind: 'language' }));
    return;
  }
  if (st.step === 'who') {
    const t = words(text);
    const who = t.some(w => FAMILY_WORDS.indexOf(w) >= 0) ? 'family' : t.some(w => SELF_WORDS.indexOf(w) >= 0) ? 'self' : null;
    if (who) { st.who = who; st.step = 'complaint'; fx.push(sp(complaintPrompt(st), { kind: 'complaint' })); }
    else fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' }));
    return;
  }
  if (st.step === 'complaint') {
    if (it.kind === 'not_understood') { fx.push(sp(say(st, 'simplerLead') + ' ' + complaintPrompt(st), { kind: 'complaint', simpler: true })); return; }
    if (it.kind === 'diagnosis_request') { st.savedForDoctor.push(text); fx.push(sp(say(st, 'deflect'), { kind: 'deflect' })); fx.push(sp(complaintPrompt(st), { kind: 'complaint' })); return; }
    st.complaintText.push(text); st.step = 'thinking';
    fx.push({ type: 'llm', request: buildLlmRequest({ patientId: st.id, transcript: st.transcript.map(t => t.text).join('\n'), bank: ctx.bank, lang: st.lang }) });
    return;
  }
  if (st.step === 'questions') {
    const q = st.plan[st.idx];
    if (it.kind === 'not_understood') { askCurrent(st, fx, true); return; }
    if (it.kind === 'diagnosis_request') { st.savedForDoctor.push(text); fx.push(sp(say(st, 'deflect'), { kind: 'deflect' })); askCurrent(st, fx); return; }
    const status = it.kind === 'dont_know' ? 'dont_know' : it.kind === 'denied' ? 'denied' : 'said';
    st.answers[q.id] = { status, text, quote: text, quoteOk: true, tag: q.tag, source: 'ask' };
    nextQuestion(st, fx, ctx); return;
  }
  if (st.step === 'readback') {
    const r = interpretReadbackReply(text);
    if (r.kind === 'confirm') { st.step = 'submit'; fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' })); return; }
    if (r.kind === 'correct') {
      const target = pickCorrectionTarget(st.readbackEntries, r.replacement);
      if (target) {
        if (target.key === 'complaint') st.complaintText[0] = r.replacement;
        else st.answers[target.key] = { ...(st.answers[target.key] || {}), status: 'said', text: r.replacement, quote: r.replacement, quoteOk: true, source: 'correction' };
        st.readbackEntries = st.readbackEntries.map(e => e === target ? { key: e.key, quote: r.replacement } : e);
      }
    }
    fx.push(sp(buildReadback(st.readbackEntries, st.lang, st.who), { kind: 'readback' }));
    return;
  }
  if (st.step === 'submit') {
    const t = words(text);
    const no = t.some(w => NO_WORDS.indexOf(w) >= 0 || ['na', 'mat', 'dont', 'delete'].indexOf(w) >= 0);
    const yes = t.some(w => YES_WORDS.indexOf(w) >= 0 || w === 'submit' || w === 'bhejo');
    if (no) return finish(st, fx, 'DISCARD');
    if (yes) return finish(st, fx, 'SUBMIT');
    fx.push(sp(say(st, 'submitPrompt'), { kind: 'submit' }));
  }
}
function finish(st, fx, kind) {
  if (kind === 'SUBMIT') { st.submitted = true; st.step = 'done'; fx.push(sp(say(st, 'token', { n: st.token }), { kind: 'token' })); fx.push({ type: 'save' }); return; }
  const lang = st.lang;
  Object.assign(st, initPatientState({ id: st.id }), { step: 'discarded', lang });
  fx.push({ type: 'delete_all' }); fx.push(sp(say(st, 'discarded'), { kind: 'discarded' }));
}
function applyPlan(st, plan, fx, ctx) { st.plan = plan; startQuestions(st, fx, ctx); }

function patientReduce(state, ev, ctx) {
  ctx = ctx || {};
  const st = { ...state, transcript: state.transcript.slice(), flags: state.flags.slice(), answers: { ...state.answers }, savedForDoctor: state.savedForDoctor.slice(),
    complaintText: state.complaintText.slice(), plan: state.plan.slice(), incorrect: { ...state.incorrect } };
  const fx = [];
  switch (ev.type) {
    case 'START': st.step = 'language'; fx.push(sp(STR.hi.langPrompt, { kind: 'language' })); break;
    case 'LANG_CHOSEN': st.lang = ev.lang; st.token = st.token || ev.token || ctx.nextToken; st.step = 'who'; fx.push(sp(say(st, 'whoPrompt'), { kind: 'who' })); break;
    case 'WHO_CHOSEN': st.who = ev.who; st.step = 'complaint'; fx.push(sp(complaintPrompt(st), { kind: 'complaint' })); break;
    case 'BARGE_IN': fx.push({ type: 'stop_speaking' }); fx.push({ type: 'listen' }); break;
    case 'STT_FAILED': fx.push({ type: 'switch_engine', from: ev.engine }); break;
    case 'TIMEOUT': {
      if (st.step === 'questions') {
        const r = handleNoAnswer(st.noAnswerCount);
        if (r.action === 'reask') { st.noAnswerCount++; askCurrent(st, fx); }
        else { const q = st.plan[st.idx]; st.answers[q.id] = { status: 'not_asked', tag: q.tag }; nextQuestion(st, fx, ctx); }
      } else if (['language', 'who', 'complaint', 'readback', 'submit'].indexOf(st.step) >= 0) failTry(st, fx);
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
      const quality = ev.type === 'TEXT_ENTERED' ? (text ? 'ok' : 'silence') : classifyTranscript({ text, confidence: ev.confidence, multipleSpeakers: ev.multipleSpeakers });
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
        const mm = isLanguageMismatch(st.lang, text);
        if (mm) { st.pending = { type: 'lang', lang: mm, utterance: text }; fx.push(sp(languageMismatchPrompt(st.lang, mm), { kind: 'mismatch' })); break; }
      }
      handleContent(st, fx, text, ctx);
      break;
    }
    case 'LLM_RESULT': {
      if (st.step !== 'thinking') break;
      const g = guardLlmOutput(ev.raw, { bank: ctx.bank, transcript: st.transcript.map(t => t.text).join('\n') });
      if (!g.ok) { applyPlan(st, fallbackPlan(ctx.bank, []), fx, ctx); break; }
      st.complaints = g.complaints;
      g.answered.forEach(a => { st.answers[a.bankId] = { status: a.status, text: a.quote, quote: a.quote, quoteOk: a.quoteOk, source: 'llm' }; });
      applyPlan(st, buildQuestionPlan(ctx.bank, g), fx, ctx); // note: g carries no flags; code flags stay as they are
      break;
    }
    case 'LLM_FAILED': if (st.step === 'thinking') applyPlan(st, fallbackPlan(ctx.bank, []), fx, ctx); break;
    case 'SUBMIT': finish(st, fx, 'SUBMIT'); break;
    case 'DISCARD': finish(st, fx, 'DISCARD'); break;
    default: break;
  }
  return { state: st, effects: fx };
}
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
let fails=0;
for (const [t,exp] of cases){ const r=detectRedFlags(t).flagged; if(r!==exp){fails++; print("FAIL redflag: '"+t+"' expected "+exp+" got "+r);} }
print("red-flag cases: "+cases.length+", fails: "+fails);
const T=(o,t)=>{const r=checkTranslation(o,t);return r.ok;};
print("translation adds drug ok? "+T("Paracetamol din mein teen baar","Paracetamol aur Ibuprofen din mein teen baar"));
print("translation drops drug ok? "+T("Paracetamol 650, Pantoprazole 40","Paracetamol 650"));
print("translation dose change ok? "+T("Paracetamol 650","Paracetamol 500"));
print("translation faithful ok? "+T("Paracetamol 650, din mein 3 baar","Paracetamol 650, दिन में 3 बार"));
const rec={text:"Paracetamol 650 din mein teen baar, teen din",prescription:"Paracetamol 650 din mein teen baar, teen din",explanation:"Yeh bukhar ke liye hai."};
for (const q of ["Yeh dawai kyun?","Gym ja sakta hoon?","Kya main sharab pi sakta hoon?"]) print(q+" -> "+JSON.stringify(answerMedicineQuestion(q,rec,'hi')));
print("2 failed tries: "+JSON.stringify(nextAfterFailedTry(1))+" "+JSON.stringify(nextAfterFailedTry(2)));
print("no answer: "+JSON.stringify(handleNoAnswer(0))+" "+JSON.stringify(handleNoAnswer(1)));
print("marathi while hindi: "+isLanguageMismatch('hi','मला ताप आहे आणि डोकं दुखतंय'));
print("hinglish while hindi: "+isLanguageMismatch('hi','pet mein jalan, two days se'));
print("bad LLM JSON: "+JSON.stringify(guardLlmOutput("not json",{bank:[],transcript:""})));
