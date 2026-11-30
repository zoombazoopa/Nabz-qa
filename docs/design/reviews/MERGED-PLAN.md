# Nabz v2: merged plan from the 4 expert reviews

**Sources:** `ui-designer.md`, `ux-voice-flow.md`, `accessibility.md`, `clinician.md`, all in this folder. Effort: S is under 30 minutes and M is about 1 hour.

**Already done** (the reviewers saw older screenshots): the "key not set" footer was removed from the patient screen.

## A. Flow bugs: fix regardless
1. **Submit step:** a spoken "nahi" or "na" at submit currently deletes everything.
   - Ask once more before deleting: "Sab mita dein?" with Haan / Nahi.
   - After deleting, show a "Phir se shuru karein" button. (UX, S)
2. **Context-aware buttons:**
   - Show Haan / Nahi / Pata nahi only for yes/no questions.
   - Either/or questions (e.g. f2, "lagataar ya aata-jaata") get their two options as buttons.
   - The read-back gets "Haan, sahi hai" and "Badlo" (change). (UX, S)
3. **Token screen:**
   - Remove the stale token input that is prefilled with the wrong number.
   - Say the note was sent: "Aapka note doctor ko bhej diya. Board par apna number dekhiye."
   - Show Suniye / Poochiye only after the doctor releases a prescription.
   - Replace the `prompt()` fallback with an on-page text box. (UX + UI, S–M)

## B. Patient kiosk: voice-first and readable without reading
4. **"Your turn" is unmistakable.**
   - While Nabz speaks: "Nabz bol raha hai", with the button labelled "Chup karaiye / Bolna hai".
   - While listening: a big pulsing mic banner, "Ab boliye", plus a short earcon when the mic opens.
   - Don't end the turn on the first pause. Keep listening about 1.5 s after the last word, for elderly speakers. (UX + A11y, S)
5. **Progress:** dots for the planned questions. Say "Bas N sawaal aur" once, at the start of the questions. (UX, S)
6. **Icon, shape and colour on answers.**
   - ✓ Haan, ✗ Nahi, ? Pata nahi, all at equal visual weight, so no answer is nudged.
   - These icons are on the patient side only. (A11y, S)
7. **Script:**
   - Show Hindi prompts in Devanagari, large, with Roman Hindi small beneath. The `spokenText` dictionary already makes the Devanagari.
   - The screen and the voice then match. (A11y + UI, S)
8. **Replay button "Phir se suniye"** on every step. Language tiles speak their own name when tapped or focused. (A11y, S)
9. **Escalating silence handling:**
   - The 2nd prompt is different and adds a tap hint.
   - On the 3rd: "Koi baat nahi, doctor aapse poochh lenge." The row is marked not asked.
   - The text box appears only after failures, never on the language step. (UX + A11y, S)
10. **Targeted correction:** "Badlo" lets the patient tap the row to change, then re-ask only that question. (UX, M)
11. **Family cue before the read-back:** "Aap unki taraf se bata rahe hain." (UX, S)
12. **Accessibility markup:**
    - `aria-live="polite"` on Nabz's line.
    - Set `<html lang>` to the chosen language.
    - Use Noto Sans Devanagari/Telugu/Bengali as the fallback, bundled locally if time allows.
    - Line-height 1.5 for Indic text.
    - No italics on non-Latin quotes. (A11y + UI, S)

## C. Doctor and nurse: the 10-second glance
13. **Summary sheet:**
    - Keep the doctor's question order; that's a product rule.
    - Add a top strip, "Gaps: 2 not asked · 1 don't know · 1 needs check", that links to those rows.
    - Drop the "said" label: a plain answer means said. Denials show as a distinct "Denied" chip.
    - The cleaned answer dominates; the exact quote sits smaller beneath. (Clinician + UI, S)
14. **Optional age band and sex** (patient step, skippable: "<5, 5–17, 18–40, 41–60, 60+"; M/F/Other/Skip):
    - Shown on the queue chip, the sheet header and the nurse card.
    - Children are triaged differently. (Clinician, M)
15. **Waiting time** ("waiting 12 min") on queue rows and the nurse card. Display only; never used for sorting. (Clinician, S)
16. **Nurse card:**
    - Show what matched ("Matched: chest pain + breathlessness").
    - Mark unsure-only flags with a grey "Unsure" tag. They still alert, because the rule is "if unsure, flag".
    - Keep the spec's action names, each with a one-line explanation:
      - See earlier: "call this patient before their turn"
      - Keep in queue: "checked, safe to wait"
      - Send to emergency
    - The log shows times. (Clinician + UI, S)
17. **"Patient asked" questions** (from Poochiye) appear near the top of that patient's sheet. (Clinician, S)

## D. Later, not tonight
- headphone read-back for privacy
- a hearing-impaired mode
- a clinic-wall token board route
- paediatric and obstetric red-flag phrases
- a patient-side consent tap
- an A+ text-size button

## Rules every change keeps
- No diagnosis.
- No hints to the doctor.
- The queue is never reordered.
- The patient never sees a flag.
- Exact quotes stay visible.
- AI questions stay labelled.
