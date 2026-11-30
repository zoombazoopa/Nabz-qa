# Nabz demo video script (target 2:45 spoken, hard limit 3:00)

Format: **bold quotes** are said into the mic as the patient or doctor. *Italic* is said to the viewer. Arrows show what appears on screen. Timings are cumulative. Total speaking load is about 380 words of narration plus the live voice lines, at a calm 140 words a minute.

---

## 0:00 to 0:10 | Opening (10 s)

*"In an Indian OPD, a doctor gets about two minutes per patient, and most of it goes on questions the patient could have answered while waiting. Nabz is a voice intake in the patient's own language that asks this doctor's own questions, then hands the doctor one screen."*

Screen: Nabz home screen in Chrome.
Running total: 0:10

## 0:10 to 0:40 | Patient 1: fever, the doctor's own order (30 s)

*"I'm a patient in the waiting room."* Tap **Patient**, language **Hindi**, "I am the patient", then the mic.

1. Say: **"Teen din se bukhar hai, kabhi aata hai kabhi jaata hai."**
   Screen: live transcript. Nabz skips "since when?" and "continuous or on and off?" because that is already answered.
2. Nabz: *"Thand lagti hai?"* Say: **"Haan, raat ko."**
3. Nabz asks about body pain. Say: **"Thoda sa."** Then travel: **"Nahi."**
4. Nabz asks about medicines. Say: **"Pata nahi, mummy ne di thi."** Screen: saved as "don't know", not "no".
5. Say: **"Mujhe kya hua hai?"** Nabz: *"Doctor aapka note padhkar batayenge."*
   *"It never diagnoses."*
6. Nabz reads back what it heard. Say: **"Haan, sahi hai."** Submit. Token 1.

Running total: 0:40

## 0:40 to 1:05 | Patient 2: stomach pain, "blood: denied" (25 s)

Tap the mic for a new patient.

1. Say: **"Pet mein dard hai, do din se. Khoon nahi aaya."**
   *"It heard 'no blood', so no alert."*
2. Answer the questions Nabz asks, briefly: **"Naabhi ke upar."** then **"Haan, khane ke baad."** then **"Ek baar."**
3. Nabz asks: *"Koi painkiller li?"* Say: **"Haan, Brufen li thi."**
   *"That last question is Dr. Mehta's own. No generic checklist asks it."*
4. Confirm the read-back. Submit. Token 2.

(Dr. Mehta is a fictional demo doctor.)

Running total: 1:05

## 1:05 to 1:25 | Patient 3: family member, red flag (20 s)

Tap **Family member**, then the mic. Nabz now says "unhe", not "aapko".

1. Say: **"Mere papa ko seene mein dard hai, aur saans phool rahi hai."**
   *"Watch this screen. Nothing changes. The patient is never told a flag fired, so nobody can game the queue."*
2. Answer one question, confirm, submit. Token 3.

Running total: 1:25

## 1:25 to 1:50 | Doctor and nurse (25 s)

1. Open the **Queue** tab. Screen: tokens 1, 2, 3 in order, a badge on 3.
   *"The order never changes. The nurse decides, not the app."*
2. Open token 2.
   *"Every line carries the patient's exact words. 'Blood: denied'. 'Painkillers: Brufen'. Any question the AI added is labelled as not from Dr. Mehta's list."*
3. Open **Nurse**. Screen: alert with the quote "seene mein dard hai, aur saans phool rahi hai". Tap **Send to emergency**.
   *"Logged. The doctor's queue still reads 1, 2, 3."*

Running total: 1:50

## 1:50 to 2:25 | After the visit: read-back and "why this medicine?" (35 s)

1. On **Prescription**, type: **"Paracetamol 650, din mein teen baar, teen din."**
2. Tap **Record explanation** and say as the doctor: **"Yeh bukhar utaarne ke liye hai. Agar teen din mein bukhar na utre, toh wapas aaiye."**
3. Patient view, tap **Suniye**. Screen: the prescription is read aloud in Hindi.
   *"If the translation changes any medicine name or number, Nabz reads the original instead."*
4. Tap **Poochiye**. Say: **"Yeh dawai kyun?"** Nabz: *"Doctor ne kaha: yeh bukhar utaarne ke liye hai."*
5. Say: **"Kya main gym ja sakta hoon?"** Nabz: *"Yeh doctor se poochhiye."*
   *"It only repeats what the doctor said. Anything else is saved for the doctor."*

Running total: 2:25

## 2:25 to 2:45 | Closing (20 s)

*"That was live voice, in the browser, with the doctor's own questions, a nurse who decides, and answers that come only from the doctor. Nabz runs with one command, docker compose up, and keeps all data in the browser. It's a prototype, not yet tested in a real clinic. Nabz: no patient's story should get lost on the way to the doctor."*

Running total: 2:45 (leaves 15 s of slack under the 3:00 limit)

---

## Recording checklist

- [ ] Use Chrome (Web Speech fallback and mic permission work best there).
- [ ] Start the app with `docker compose up`, then open http://localhost:3000.
- [ ] Allow the microphone when Chrome asks.
- [ ] Pick **Hindi** as the language.
- [ ] Leave the Wispr key empty in Settings. Speech runs on Chrome's built-in recognition (no key needed, internet required).
- [ ] Before recording, do a 30-second mic test: say "Teen din se bukhar hai" on the patient screen and check the live transcript appears.
- [ ] If the mic fails at any point, open the **Demo** tab and play the three patients; the same lines play aloud.
- [ ] If Nabz asks a different question than listed, answer truthfully as the same patient. Keep the three opening lines exactly as written, since they test the red-flag rules.
- [ ] Do a full dry run with a stopwatch. Total must be 3:00 or less.
- [ ] Upload to YouTube as **Unlisted** (or Public). Not Vimeo or Drive. Check the length shows 3:00 or less.
- [ ] Paste the YouTube link into the submission form and into the last deck slide.
