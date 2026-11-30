# Nabz demo video script, v2 (target 2:47 spoken, hard limit 3:00)

Format: **bold quotes** are said into the mic (as the patient or the doctor). *Italic* is said to the viewer. "Tap" means tap or click the named key. Timings are cumulative. Narration is about 330 words at a calm 140 words a minute (about 2:20), and the rest is live voice lines and taps. Total 2:47, so 13 s of slack under the 3:00 limit.

Set-up: Chrome, no keys. Three browser tabs. (A) the doctor console at `#doctor:queue`. (C) a patient tab at `#patient` for patient 1, which stays open on its "done" screen for the after-visit part. (B) a fresh `#patient` tab for each of patients 2 and 3. The patient screen is a device with a readout window; an orange lamp lights only while Nabz is listening.

---

## 0:00 to 0:12 | Opening (12 s)

*"In an Indian OPD a doctor gets about two minutes per patient, and much of it goes on questions the patient could have answered while waiting. Nabz asks this doctor's own questions, in the patient's language, before the visit."*

Screen: patient screen on the language tiles (हिन्दी, मराठी, తెలుగు, বাংলা, English).
Running total: 0:12

## 0:12 to 0:50 | Patient 1: fever, age and sex skipped (38 s)

In tab C. *"A patient in the waiting room."* Tap the **हिन्दी** tile. Tap **Main patient hoon**.

1. Age step: tap **Chhodiye**. Sex step: tap **Chhodiye**.
   *"Age and sex are optional. She can skip them."*
2. Nabz (Jessica's pre-recorded voice): *"Apni takleef bataiye."* The orange lamp lights. Say: **"Teen din se bukhar hai, kabhi aata hai kabhi jaata hai."**
   Screen: the words heard appear live. Nabz skips "since when?" and "continuous or on and off?", because that is already answered.
3. Nabz: *"Bas N sawaal aur"* (the number may differ). Tap **Haan** for chills. Say **"Thoda sa."** for body pain. Tap **Nahi** for travel.
   *"Three identical keys, so nothing nudges the answer."*
4. Medicines: say **"Pata nahi, mummy ne di thi."** Screen: saved as don't know, not no.
5. Say **"Mujhe kya hua hai?"** Nabz: *"Doctor aapka note padhkar batayenge."*
   *"It never diagnoses."*
6. Read-back: a clean list. Tap **Haan, sahi hai**. Then tap **Submit karein**. Screen: "Aapka note doctor ko bhej diya. Board par apna number dekhiye." and token 1. Leave this tab open.

Running total: 0:50

## 0:50 to 1:18 | Patient 2: stomach pain, "blood: denied" (28 s)

In a new tab B. Tap **हिन्दी**, **Main patient hoon**. Age step: tap **41-60**. Sex step: tap **Purush**.
*"This time, age and sex."*

1. Say: **"Pet mein dard hai, do din se. Khoon nahi aaya."**
   *"It heard 'no blood', so no alert."*
2. Answer what Nabz asks, briefly: **"Naabhi ke upar."** Tap **Haan** (after food). Say **"Ek baar."**
3. Nabz: *"Dard ki goli khayi?"* Say: **"Haan, Brufen li thi."**
   *"That last question is Dr. Mehta's own. A generic checklist would not ask it."*
4. Tap **Haan, sahi hai**, then **Submit karein**. Token 2.

(Dr. Mehta is a fictional demo doctor.)

Running total: 1:18

## 1:18 to 1:36 | Patient 3: family member, red flag (18 s)

Open another new tab at `#patient`. Tap **हिन्दी**, then **Parivaar se**. Nabz: *"Aap unki taraf se bata rahe hain."* Age: **60+**. Sex: **Purush**.

1. Say: **"Mere papa ko seene mein dard hai, aur saans phool rahi hai."**
   *"Nothing on this screen changes. The patient is never told a flag fired, so nobody can game the queue."*
2. Answer one question by tapping a key, confirm, submit. Token 3.

Running total: 1:36

## 1:36 to 2:04 | Doctor and nurse (28 s)

1. Doctor tab A, **Queue**. Screen: token keys 1, 2, 3, each with age/sex and "waiting N min". A red-flag badge on 3.
   *"The order never changes. Waiting time is display only."*
2. Open token 2. Screen: the gaps counters, and the answer large on each row with the exact words beneath: Blood: No, "Khoon nahi aaya". Painkillers: "Brufen".
   *"Every answer carries the patient's exact words. A question the AI adds is labelled as not from Dr. Mehta's list."*
3. Open **Nurse**. Screen: token 3, "Chest pain + Breathlessness", the patient's quote, and three actions with one-line explanations. Tap **Send to emergency**.
   *"The nurse sees what matched, and decides. The doctor's queue still reads 1, 2, 3."*

Running total: 2:04

## 2:04 to 2:32 | After the visit: Suniye and Poochiye (28 s)

1. Doctor tab A, **Prescription**. Choose **Token 1**. Type: **"Paracetamol 650, din mein teen baar, teen din."** In the explanation box, type or record: **"Yeh bukhar utaarne ke liye hai."** Tick **Doctor consent to release** and **Patient consent**. Tap **Save**.
   *"Nothing reaches the patient until the doctor has released it, with both consents."*
2. Switch to tab C (token 1, on its done screen). The **Suniye** and **Poochiye** keys appear within a couple of seconds. Tap **Suniye**. Screen: the prescription is read aloud.
   *"If a translation changes any medicine or number, Nabz reads the original."*
3. Tap **Poochiye**. Say: **"Yeh dawai kyun?"** Nabz: *"Doctor ne kaha: yeh bukhar utaarne ke liye hai."*
   *"It only repeats what the doctor said. Anything else goes back to the doctor."*

Running total: 2:32

## 2:32 to 2:47 | Closing (15 s)

*"That was live voice in Chrome with no keys. Nabz's fixed lines are Jessica's voice from ElevenLabs, pre-recorded and shipped as audio files, and listening uses Chrome's own speech recognition. It runs with docker compose up and keeps all data in the browser. It is a prototype, not yet tested in a clinic. Nabz: no patient's story should get lost on the way to the doctor."*

Running total: 2:47

---

## Recording checklist

- [ ] No keys: leave Wispr, Anthropic and ElevenLabs empty in Settings. Nothing needs one.
- [ ] Use Chrome (listening uses its built-in speech recognition, which needs internet).
- [ ] Run `docker compose up`, then open http://localhost:3000.
- [ ] Allow the microphone when Chrome asks.
- [ ] Set up tabs A, B and C as described above. Delete old data first (Settings, Delete all data) so tokens start at 1.
- [ ] Do a 30-second mic test: say "Teen din se bukhar hai" on a patient tab and check the words appear live. Then clear the data again.
- [ ] Do patient 1 in tab C so it stays on the done screen. Do patients 2 and 3 in new tabs.
- [ ] If the mic fails at any point, open the **Demo** tab and play the three patients; the same lines play aloud.
- [ ] If Nabz asks a different question than listed, answer truthfully as the same patient. Keep the three opening complaint lines exactly as written, since they test the red-flag rules.
- [ ] In the dry run, check that Suniye and Poochiye appear in tab C after saving the prescription.
- [ ] Do a full dry run with a stopwatch. Total must be 3:00 or less.
- [ ] Upload to YouTube as **Unlisted**. Not Vimeo or Drive. Check the length shows 3:00 or less.
- [ ] Paste the YouTube link into the submission form and into the last deck slide.
