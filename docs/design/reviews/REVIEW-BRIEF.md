# Nabz expert review: shared brief

## What Nabz is
- A voice-first intake for crowded Indian government and private OPD waiting rooms. It's a hackathon prototype: "India Runs on Voice", Scaler × Wispr Flow, theme healthcare access.
- Submission deadline: tonight.
- "Nabz" means pulse.

## Users
- **Patients and family members:**
  - often elderly, tired caregivers, or unable to read
  - they speak Hindi, Marathi, Telugu, Bengali or English and mix languages
  - they use a phone (QR link) or a shared kiosk
- **Doctor:** a GP with about 2 minutes per patient.
- **Nurse:** watches for emergencies.

## Flow (code: `/Users/chinmay/Desktop/Claude Code/nabz/js/app.js`; strings in `js/data.js`)
1. **Patient (`#patient`):**
   1. Language tiles: "Kaunsi bhasha?"
   2. "Aap patient hain ya parivaar se?" (patient or family member)
   3. "Apni takleef bataiye": the patient speaks freely, with a live transcript.
   4. Nabz asks this doctor's own approved questions, in the doctor's order, skipping ones already answered. Max 6. Yes/No/Don't-know buttons plus voice. A big "Bolna hai" button lets the patient interrupt Nabz.
   5. Read-back: a clean list (label → answer). "Sahi hai?" Haan, or a correction.
   6. Submit, or Don't submit (deletes everything). A token is shown on an LED-style board.
   7. After the visit: "Suniye" (hear the prescription read back in your language) and "Poochiye" (ask "why this medicine?", answered only by quoting the doctor).
2. **Doctor (`#doctor:queue`):**
   - A dark token board in token order on the left.
   - The selected patient's summary sheet on the right: question, status, cleaned answer, and the exact quote beneath.
   - Other tabs: Questions (the doctor's bank, approve or reject proposed questions), Prescription, Red flags.
3. **Nurse (`#doctor:nurse`):** red-flag alerts with the quote, plus See earlier / Keep in queue / Send to emergency. Every action is logged.
4. **Voice:**
   - Nabz's fixed lines are pre-recorded natural voice clips (ElevenLabs "Jessica").
   - The read-back of the patient's own words uses the device voice.
   - Listening uses Chrome speech recognition.
   - Everything runs with no API keys.

## Non-negotiable product rules
Suggestions must not break these:
- No diagnosis, ever. "Mujhe kya hua hai?" always gets "Doctor aapka note padhkar batayenge."
- Never nudge the doctor: no suggested questions or hints. AI-added questions are labelled "AI-suggested · not from your list".
- Red flags are checked in code. The patient never sees a flag, and the doctor's queue is never reordered. The nurse decides.
- Every summary line keeps the patient's exact quote, or shows "Needs check".
- Make no claims of pilots or users.

## Materials
**Screenshots** of the current version, in `/Users/chinmay/Desktop/Claude Code/nabz/docs/screenshots/`:
- `patient-language-mobile.png`
- `patient-question-mobile.png`
- `patient-readback.png`
- `patient-token-mobile.png`
- `doctor-summary.png`
- `doctor-summary-redflag.png`
- `nurse-alerts.png`

**Live app:** http://localhost:3000 (`#patient`, `#doctor:queue`). DON'T drive the browser; other reviewers share it. Use the screenshots and code.

## Your output
Write your review to `/Users/chinmay/Desktop/Claude Code/nabz-submission/reviews/<your-role>.md`, in at most 900 words:
1. A verdict in 2 lines.
2. The top problems, ranked, each tied to a specific screen or step.
3. Suggestions, ranked by impact ÷ effort. For each:
   - what to change, concretely
   - why
   - a real-world reference you found on the web (product, guideline or study), with its URL
   - effort: S, M or L
   - Mark the 5 you'd do before tonight's deadline.
4. What to keep, because it's already right.

Be concrete and opinionated. Avoid generic advice ("improve consistency"). Every suggestion must respect the product rules above.
