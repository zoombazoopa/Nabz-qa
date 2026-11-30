# Nabz pitch deck (plain text)

## Slide 1: Nabz: no patient's story should get lost on the way to the doctor

A voice-first waiting-room intake for Indian OPDs. Theme: Healthcare access. India Runs on Voice (Scaler x Wispr Flow), Round 2.

The patient speaks in their own language. Nabz asks this doctor's own approved questions, in this doctor's order. The doctor gets one screen in the patient's own words.

*Status: working prototype built during the hackathon. Not yet used in any real clinic. Run it with one command: docker compose up, then open http://localhost:3000.*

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
- Repeats what it heard so the patient can correct it before submitting.
- Gives the doctor one summary where every line shows the patient's exact quote.
- Quietly alerts a nurse to possible emergencies. The nurse decides.
- After the visit, reads the prescription back in the patient's language and answers 'why this medicine?' only from the doctor's own words.
- Never diagnoses. There is no diagnosis field anywhere.

Patients never pay. Clinics pay per doctor (a plan, not yet tested).

## Slide 4: How it works: patient and doctor flow

- 1. Patient opens a QR link (#patient shows only the patient screen) and says or taps a language.
- 2. Nabz asks: patient or family member? For family it says 'unhe', not 'aapko'.
- 3. Patient describes the problem in their own words, mixing languages if they like. Live transcript on screen.
- 4. Code and an optional AI model match what was already said to the doctor's questions and skip answered ones. Maximum 6 questions.
- 5. Nabz asks each remaining question aloud. 'Pata nahi' is saved as don't know, never as no.
- 6. 'Mujhe kya hua hai?' always gets 'Doctor aapka note padhkar batayenge.'
- 7. Read-back: 'Aapne kaha: ... Sahi hai?' A correction replaces that answer. Then Submit (the patient gets the next token number), or Don't submit (deletes everything).

## Slide 5: How it works: doctor summary, nurse alert, prescription read-back

- Doctor summary: queue in token order, never reordered. One screen in the doctor's question order. Answers are said, denied, not asked or don't know. Each line's exact quote is checked against the transcript in code, else it shows 'Needs check'. Any line can be marked incorrect.
- Nurse alert: token, the patient's quote and a consistency note. Actions: See earlier, Keep in queue, Send to emergency. All logged. 'Missed red flag' proposes the missed words as a new phrase for the doctor to approve.
- Prescription: the doctor types it, ticks doctor and patient consent, and records a spoken explanation.
- 'Suniye' reads the prescription aloud in the patient's language. If the translation adds, drops or changes any medicine or number, the original is read instead.
- 'Poochiye' answers questions about medicines only by quoting the prescription or the doctor's explanation. Anything else is saved as a question for the doctor.

*Demo patients and 'Dr. Mehta' are fictional.*

## Slide 6: What nothing else does

- Questions learned per doctor and approved by them: the doctor adds questions to the bank by voice, and Nabz asks them in the doctor's order. Every new question needs the doctor's one-tap approval. Questions the AI adds on its own are labelled 'AI-suggested, not from your list'.
- Triage hidden from the patient, with the nurse deciding: the patient is never told a flag fired, so nobody can game the queue. The doctor's queue is never reordered.
- Prescription read-back with a medicine and number guard: if the translation changes any medicine or number, the original text is read.
- 'Why this medicine?' answered only from the doctor's words: it quotes the prescription or recorded explanation. No outside medical advice.

Compared with generic symptom checkers and scribes: they ask their own questions or write up the visit after it. Nabz asks yours, before it.

## Slide 7: Safety rules, enforced in code

- No diagnosis anywhere. No diagnosis field exists.
- Red flags run in code, before any AI call, on every utterance. The AI cannot clear a flag.
- A 'no' word counts only inside its own clause, and 'na' is not one. If unsure, flag it.
- The patient never sees a flag. The doctor's queue is never reordered.
- Every summary line keeps the patient's exact quote, checked against the transcript. Otherwise it shows 'Needs check'.
- Prescription read-back falls back to the original text if a medicine or number changes.
- Medicine questions are answered only by quoting the doctor. Everything else is saved for the doctor.
- No answer in 8 seconds is marked 'not asked', never 'no'.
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
- Speech-to-text: Wispr Flow through an nginx proxy, falling back to Chrome Web Speech, then typing.
- Optional LLM: Claude Haiku by default; any provider works. Without it, keyword matching plus the doctor's bank order.
- Text-to-speech: the browser's built-in voices.
- Storage: browser localStorage only. No server-side patient data. Keys are entered in Settings and stored in the browser.
- About 1,550 lines of app code plus about 600 lines of tests, all written during the hackathon.

## Slide 10: What it depends on, and what happens if it breaks or gets costly

- Wispr Flow speech-to-text. If it fails or costs too much: Chrome Web Speech, then a typing box. The transcript is not lost on a switch.
- AI model (Claude Haiku by default, any provider). If it fails, is slow or costs too much: keyword matching plus the bank order. The intake still completes.
- Browser text-to-speech. If a voice for a language is missing: the text stays on screen.
- Red flags and every safety check run in code, so they keep working with no AI and no internet.
- No database or server we must keep alive. Data lives in the browser, so there is no hosting bill that grows with patients.
- Docker and nginx are open source. The app can be self-hosted.

*Honest limit: the Wispr and AI features need keys and a network. Without them Nabz is a typed, bank-order intake, which is less useful but safe.*

## Slide 11: Costs: a rough estimate per intake

*These are estimates, not measured. Check current provider pricing before relying on them.*

- AI model: about 2 to 3 short calls per intake. At Claude Haiku-class list prices, roughly a cent (about Rs 1) or less per patient.
- Speech-to-text: depends on the Wispr Flow API plan; we have not priced it. Chrome Web Speech and typing cost nothing.
- Text-to-speech: free (browser).
- Hosting: a static site on one small server or free static host. No per-patient server cost.
- If AI costs rise: switch provider, use a smaller model, or run keyword-only. If speech costs rise: use Chrome speech.

## Slide 12: Launch plan: first users and growth (plan, not yet done)

*Everything on this slide is a plan. No clinic, doctor or organisation has agreed to anything yet.*

- Step 1: a few private clinics, reached through doctors the team already knows. Free trial, one doctor and one nurse each.
- Step 2: measure with the doctor. Targets (hypotheses): history-taking time down 30%; 80% of the doctor's own questions answered before the patient walks in; fewer than 3 summary lines per 100 marked incorrect or needing a check; zero missed emergencies.
- Step 3: charge per doctor. Patients always free.
- Step 4: hospitals and multi-doctor clinics.
- Step 5: an ASHA layer, which would need approval through the National Health Mission.
- Step 6: partner overlays: Practo for discovery, PharmEasy and Tata 1mg for medicine orders.

## Slide 13: Future plans (plans only, not built)

- Home medicines: a voice-run inventory that tracks stock, flags refills, and sends missed doses and side effects to the doctor. The prescription read-back would feed it.
- ASHA loop: ASHAs speak visit notes instead of filling registers; referrals reach the doctor with history already taken; the doctor's plan goes back to the ASHA.
- Partner overlays: Nabz as the voice layer for apps like Practo (finding doctors) and PharmEasy or Tata 1mg (orders). A person always confirms and pays.
- Per-doctor learning: suggested new questions from edits and, with consent from doctor and patient, from recorded consultations. Doctor approval stays mandatory.
- More languages, and WhatsApp voice notes and basic-phone access.

*None of these exist in the prototype.*

## Slide 14: What we have and have not tested

- Done: automated tests of the core logic, including the safety rules, quote checking, the prescription guard, the retry and no-answer rules, and language-mismatch detection.
- Done: red-flag edge cases, including 'saans nahi aa rahi', 'seene mein dard hai, bukhar nahi' and 'pata nahi seene mein dard hai ya nahi' (all flag) versus 'dard nahi hai' and 'khoon ruk gaya' (no flag).
- Done: the demo plays three patients end to end in a browser.
- Not done: any use in a real clinic. No patient, doctor, nurse or ASHA has used Nabz outside our own testing.
- Not done: accuracy on real accents and noisy waiting rooms. This is the biggest open risk.
- Not done: medical, privacy or regulatory review.

*Everything about outcomes in this deck is a hypothesis until a real trial.*

## Slide 15: Team and ask

- Code (public): https://github.com/zoombazoopa/Nabz-qa
- Demo video (YouTube): [link to be added]
- Run it: docker compose up, then http://localhost:3000. No keys needed to start.
- Ask: feedback from doctors, nurses and ASHA programme staff, and one or two clinics willing to try a supervised pilot.

Team: Chinmay (builder, with Claude Code). The idea comes from first-hand experience of long-term illness and caregiving, with checkups every two weeks across four specialties.
