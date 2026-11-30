# Nabz pitch deck (plain text)

## Slide 1: Nabz: no patient's story should get lost on the way to the doctor

A voice-first waiting-room intake for Indian OPDs. Theme: Healthcare access. India Runs on Voice (Scaler x Wispr Flow), Round 2.

The patient speaks in their own language. Nabz asks this doctor's own approved questions, in this doctor's order. The doctor gets one screen in the patient's own words.

*Status: working prototype (v2) built during the hackathon. Not yet used in any real clinic. Run it with one command: docker compose up, then open http://localhost:3000.*

Code: https://github.com/zoombazoopa/Nabz-qa

## Slide 2: Problem

- A doctor's time is short. A BMJ Open study (2017) put India's average primary-care consultation at about 2 minutes.
- Much of that time goes on basic history questions, often across a language gap.
- Patients wait for hours, then forget details, or cannot say them in the doctor's language.
- Family caregivers track symptoms across specialists on paper and in memory, and think of questions only after leaving the clinic.
- ASHA workers carry a family's history to the clinic and the doctor's plan back, mostly on paper and from memory. In one Karnataka study, 83% worked over 30 hours a week against a 16-hour guideline.

*Sources: BMJ Open 2017 (primary-care consultation length); Karnataka ASHA workload study.*

## Slide 3: Solution

Nabz moves history-taking earlier, into the waiting room or before arrival, in the patient's language.

- Asks the doctor's own approved questions, in the doctor's order, aloud and on screen.
- Repeats what it heard as a clean list, so the patient can correct any line before submitting.
- Gives the doctor one summary: the answer large, with the patient's exact words beneath, and counters for what is still missing.
- Quietly alerts a nurse to possible emergencies, showing what matched. The nurse decides.
- After the doctor releases the prescription, reads it back in the patient's language and answers 'why this medicine?' only from the doctor's own words.
- Never diagnoses. There is no diagnosis field anywhere.

Patients never pay. Clinics pay per doctor (a plan, not yet tested).

## Slide 4: How it works: the patient's side (v2)

- 1. The patient opens a QR link (#patient shows only the patient screen) and taps a language tile. Hindi is shown in Devanagari with Roman beneath.
- 2. 'Main patient hoon' or 'Parivaar se'. For family, Nabz says 'unhe', not 'aapko'.
- 3. Optional age band (<5, 5-17, 18-40, 41-60, 60+) and sex (Purush, Mahila, Anya). Both can be skipped ('Chhodiye').
- 4. The patient describes the problem in their own words. An orange lamp lights only while Nabz is listening; the words heard appear live.
- 5. Code and an optional AI model match what was said to the doctor's questions and skip answered ones. Maximum 6 questions, with progress and 'Bas N sawaal aur'.
- 6. Answer keys are identical, so no answer is nudged: tick Haan, cross Nahi, ? Pata nahi. 'Pata nahi' is saved as don't know, never as no. Either/or questions get their own two keys (Lagataar / Aata-jaata). 'Phir se suniye' replays any step.
- 7. Silence is handled gently: a second prompt, then 'Koi baat nahi, doctor aapse poochh lenge', and the row is marked not asked.
- 8. 'Mujhe kya hua hai?' always gets 'Doctor aapka note padhkar batayenge.'
- 9. Read-back: a clean list. 'Haan, sahi hai' or 'Badlo' (tap the line to change it). Then Submit for a token number. A spoken 'nahi' at submit asks 'Sab mita dein?' before anything is deleted.
- 10. Done: 'Aapka note doctor ko bhej diya. Board par apna number dekhiye.' Suniye and Poochiye appear only after the doctor releases the prescription.

## Slide 5: How it works: doctor, nurse and prescription (v2)

- Doctor console: token keys in token order, never reordered. Each shows waiting time (display only, it never reorders) and age/sex.
- Doctor summary: the patient's own questions for the doctor sit at the top. 'Gaps' counters (not asked, don't know, needs check) jump to the rows. Each row shows the answer large with the exact words beneath, in the doctor's question order. A quote is checked against the transcript in code, else it shows 'Needs check'. Any line can be marked incorrect.
- Nurse alert: shows what matched (for example Chest pain + Breathlessness), the patient's quote and the token. An 'Unsure' tag appears when the trigger was an unsure phrase; it still alerts.
- Three nurse actions, each with a one-line explanation: See earlier (call this patient before their turn), Keep in queue (checked, safe to wait in token order), Send to emergency (take this patient out of the OPD queue). All logged. 'Missed red flag' proposes the missed words as a new phrase for the doctor to approve.
- Prescription tab: the doctor types it, may add a spoken explanation, and ticks both consents (doctor and patient). Only then does the patient's screen show Suniye and Poochiye for that token.
- 'Suniye' reads the prescription aloud in the patient's language. If the translation adds, drops or changes any medicine or number, the original is read instead.
- 'Poochiye' answers questions about medicines only by quoting the prescription or the doctor's explanation. Anything else is saved as a question for the doctor.

*Demo patients and 'Dr. Mehta' are fictional.*

## Slide 6: What nothing else does

- Questions learned per doctor and approved by them: the doctor adds questions to the bank by voice, and Nabz asks them in the doctor's order. Every new question needs the doctor's one-tap approval. Questions the AI adds on its own are labelled 'AI-suggested, not from your list'.
- Triage hidden from the patient, with the nurse deciding: the patient is never told a flag fired, so nobody can game the queue. The doctor's queue is never reordered, and waiting time is display only.
- Prescription read-back with a medicine and number guard: if the translation changes any medicine or number, the original text is read.
- 'Why this medicine?' answered only from the doctor's words: it quotes the prescription or recorded explanation. No outside medical advice.
- A patient screen that does not nudge: three identical answer keys, and the doctor sees the patient's exact words next to every answer.

Compared with generic symptom checkers and scribes: they ask their own questions or write up the visit after it. Nabz asks yours, before it.

## Slide 7: Safety rules, enforced in code

- No diagnosis anywhere. No diagnosis field exists.
- Red flags run in code, before any AI call, on every utterance. The AI cannot clear a flag.
- A 'no' word counts only inside its own clause, and 'na' is not one. If unsure, flag it (the nurse sees an 'Unsure' tag).
- The patient never sees a flag. The doctor's queue is never reordered.
- Every summary line keeps the patient's exact quote, checked against the transcript. Otherwise it shows 'Needs check'.
- Prescription read-back falls back to the original text if a medicine or number changes. A prescription reaches the patient only after both consents.
- Medicine questions are answered only by quoting the doctor. Everything else is saved for the doctor.
- No answer after a second prompt is marked 'not asked', never 'no'.
- A spoken 'nahi' at submit never deletes by itself: Nabz asks 'Sab mita dein?' first.
- Anything sent to outside services uses the patient ID, never the name.

*'No flag' never means 'safe'. The main risk is a confident summary that is wrong; these rules reduce it, they do not remove it.*

## Slide 8: Who it is for, and how many users there could be

- Patients and family members: government health centres logged about 506 crore visits at Ayushman Arogya Mandirs by December 2025 (Economic Survey 2025-26).
- Doctors: about 21 lakh registered doctors in India (reply in Parliament, December 2025).
- Family caregivers of long-term patients, in any language.
- ASHA workers: later, through a separate voice layer. We could not verify a current official headcount this session, so we give no number.
- Nurses and reception staff who watch for emergencies.

*These are the size of the field, not our users. Nabz has no users yet. Our first target is a handful of doctors, as a hypothesis to test.*

## Slide 9: Architecture and tech stack

- Static web app: HTML, CSS and ES modules, no build step, served by nginx in Docker on port 3000.
- One command: docker compose up. It starts and shows the main screen with no keys and no .env file.
- core.js holds the pure safety logic (red flags, quote checks, read-back guard). It has no network access.
- Listening: Chrome's built-in speech recognition (no key). Wispr Flow is wired in as an optional key, through an nginx proxy. Typing and answer keys work everywhere.
- Optional LLM: Claude Haiku by default; any provider works. Without it, keyword matching plus the doctor's bank order.
- Speaking: 334 pre-recorded lines in 5 languages, plus the device voice (see the voice slide).
- Storage: browser localStorage only. No server-side patient data. Optional keys are entered in Settings and stored in the browser.
- Design: 'Instrument', after hardware like Teenage Engineering and Braun: the phone is a device with a readout window.
- Size: 2,418 lines of app code (JS, CSS, HTML) plus about 975 lines of tests, all written during the hackathon.

## Slide 10: Voice: how Nabz speaks and listens

- Fixed lines are pre-recorded: 334 lines in Hindi, Marathi, Telugu, Bengali and English (the prompts, the doctor's questions in patient and family forms, token announcements). They were generated once with ElevenLabs (voice 'Jessica', model eleven_v3) and ship as audio files, so no key is needed when Nabz runs.
- Generating them took about 7,300 characters, within the ElevenLabs free tier.
- The free tier requires attribution and is non-commercial. We credit ElevenLabs. A paid plan would be needed before any commercial use or regeneration at scale.
- Dynamic lines (the read-back of the patient's own words, prescriptions) use the device's voice. An ElevenLabs key in Settings can speak them live in the same voice. This is optional.
- Listening uses Chrome's built-in speech recognition. There is no key. Wispr Flow is an optional key.
- If a device has no voice for a language, Nabz says so on screen and the patient reads. Marathi falls back to a Hindi voice.

*Honest limit: Chrome recognition on real accents and noisy waiting rooms is untested.*

## Slide 11: What it depends on, and what happens if it breaks or gets costly

- ElevenLabs (voice). If it gets costly or stops: nothing breaks. The 334 clips are already shipped files with no runtime call, and the device voice is the fallback. New or changed lines would need another provider or the device voice.
- Chrome speech recognition (listening). If it fails or is unavailable: the typing box and the answer keys. The transcript is not lost on a switch.
- Wispr Flow (optional). If it fails or costs too much: Chrome speech recognition, which is already the default.
- AI model (Claude Haiku by default, any provider; optional). If it fails, is slow or costs too much: keyword matching plus the bank order. The intake still completes.
- Device text-to-speech. If a voice for a language is missing: the text stays on screen.
- Red flags and every safety check run in code, so they keep working with no AI and no internet.
- No database or server we must keep alive. Data lives in the browser, so there is no hosting bill that grows with patients.
- Docker and nginx are open source. The app can be self-hosted.

*Honest limit: listening and the AI features need a network. Without them Nabz is a typed, bank-order intake, which is less useful but safe.*

## Slide 12: Costs: a rough estimate

*These are estimates, not measured. Check current provider pricing before relying on them.*

- Voice generation: a one-time cost. About 7,300 characters of ElevenLabs text, within the free tier, so nothing was paid. Playing the clips costs nothing at runtime. A paid plan would be needed for commercial use.
- AI model (optional): about 2 to 3 short calls per intake. At Claude Haiku-class list prices, roughly a cent (about Rs 1) or less per patient.
- Speech-to-text: Chrome's built-in recognition and typing cost nothing. Wispr Flow is optional; we have not priced its API plan.
- Live voice for dynamic lines: optional, only if a clinic adds an ElevenLabs key. Otherwise the device voice is free.
- Hosting: a static site on one small server or free static host. No per-patient server cost.
- If AI costs rise: switch provider, use a smaller model, or run keyword-only. If voice costs rise: keep the shipped clips and the device voice.

## Slide 13: Launch plan: first users and growth (plan, not yet done)

*Everything on this slide is a plan. No clinic, doctor or organisation has agreed to anything yet.*

- Step 1: a few private clinics, reached through doctors the team already knows. Free trial, one doctor and one nurse each.
- Step 2: measure with the doctor. Targets (hypotheses): history-taking time down 30%; 80% of the doctor's own questions answered before the patient walks in; fewer than 3 summary lines per 100 marked incorrect or needing a check; zero missed emergencies.
- Step 3: charge per doctor. Patients always free.
- Step 4: hospitals and multi-doctor clinics.
- Step 5: an ASHA layer, which would need approval through the National Health Mission.
- Step 6: partner overlays: Practo for discovery, PharmEasy and Tata 1mg for medicine orders.

## Slide 14: Future plans (plans only, not built)

- Home medicines: a voice-run inventory that tracks stock, flags refills, and sends missed doses and side effects to the doctor. The prescription read-back would feed it.
- ASHA loop: ASHAs speak visit notes instead of filling registers; referrals reach the doctor with history already taken; the doctor's plan goes back to the ASHA.
- Partner overlays: Nabz as the voice layer for apps like Practo (finding doctors) and PharmEasy or Tata 1mg (orders). A person always confirms and pays.
- Per-doctor learning: suggested new questions from edits and, with consent from doctor and patient, from recorded consultations. Doctor approval stays mandatory.
- More languages, and WhatsApp voice notes and basic-phone access.

*None of these exist in the prototype.*

## Slide 15: What we have and have not tested

- Done: 216 automated core tests and 42 edge-case tests pass. They cover the safety rules, quote checking, the prescription guard, the silence and no-answer rules, the age and sex step, confirm-before-delete, answer kinds and language-mismatch detection.
- Done: red-flag edge cases, including 'saans nahi aa rahi', 'seene mein dard hai, bukhar nahi' and 'pata nahi seene mein dard hai ya nahi' (all flag) versus 'dard nahi hai' and 'khoon ruk gaya' (no flag).
- Done: the demo plays three patients end to end in a browser.
- Not done: any use in a real clinic. No patient, doctor, nurse or ASHA has used Nabz outside our own testing.
- Not done: accuracy on real accents and noisy waiting rooms. This is the biggest open risk.
- Not done: usability with real patients of different ages and literacy, or medical, privacy or regulatory review.

*Everything about outcomes in this deck is a hypothesis until a real trial.*

## Slide 16: Team and ask

- Code (public): https://github.com/zoombazoopa/Nabz-qa
- Demo video (YouTube): [link to be added]
- Run it: docker compose up, then http://localhost:3000. No keys needed to start.
- Voice credit: Nabz's fixed lines were generated with ElevenLabs (voice 'Jessica').
- Ask: feedback from doctors, nurses and ASHA programme staff, and one or two clinics willing to try a supervised pilot.

Team: Chinmay (builder, with Claude Code). The idea comes from first-hand experience of long-term illness and caregiving, with checkups every two weeks across four specialties.
