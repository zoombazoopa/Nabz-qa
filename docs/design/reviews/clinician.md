# Clinician review (GP + senior staff nurse)

## Verdict
The doctor sheet is honest and readable, and the exact-quote habit builds trust. But it will not pass the 10-second test on a busy day, and the nurse alert is a good start that lacks the three facts a nurse needs to act: who the patient is, how long they have waited, and where.

## Top problems, ranked
1. **Nurse card has no "who/where/how long".** (Nurse alerts) It shows only "Token 3" and a quote. We cannot walk to a token number, and we do not know whether it was submitted 40 seconds or 40 minutes ago. Nabz also does not collect age or sex. "Seene mein dard" in a 22-year-old woman and in a 62-year-old man are different calls, and for children the WHO ETAT logic (airway, breathing, circulation, consciousness, dehydration) differs from adult triage. Age is a real gap; sex matters less.
2. **Doctor summary: order and layout.** (Queue, summary) The order is complaint, then a table of question, status, answer, quote. That is close to right, but there is no duration line, and the "said" status plus a cleaned answer plus a quote repeat the same thing three times per row. At 2 minutes a patient, I will read the complaint, the pertinent negatives and the "Needs check" items, then stop.
3. **"Said" is noise; "denied" and "not asked" are signal.** (Status column) Every row carries a status word. Denials (afebrile, no vomiting) are what I scan for. "Not asked" and "don't know" must be visually loud, because a blank can look like a "no".
4. **The queue list is thin.** (Board) Rows show the complaint only. Missing: waiting time, a returning-patient mark, and age. The doctor never needs reordering, but does need to know who has been sitting longest.
5. **Alert fatigue risk.** (Red flags) The flag fires on phrase matching. "Pata nahi", "shayad" and "lagta hai" always flag, so the nurse will see many unsure cases. If the first five alerts are "family unsure", we will stop reading the sixth. The red badge looks the same for a confirmed "seene mein dard" and for a "maybe".
6. **Prescription flow adds work.** (Prescription tab) The doctor picks a token from a dropdown, types the text, records an explanation and ticks two consents, all in a 2-minute slot. Two consent checkboxes ticked by the doctor alone is also a consent fiction.
7. **"Patient asked the doctor" is buried** at the bottom of the sheet, and in Prescription it is plain muted text. It is valuable ("why this medicine?") but easy to miss.

## Suggestions, ranked by impact ÷ effort
1. **(Do tonight) Nurse card: add submitted-time as "waiting 14 min", and keep the red badge for confirmed phrases only.** Show a grey "family unsure" badge when the flag came only from an unsure marker. Reason: it cuts alert fatigue and gives the nurse a clock. Reference: override rates for medication CDS alerts run from about 50% to over 90% (https://pubmed.ncbi.nlm.nih.gov/29092059, https://pmc.ncbi.nlm.nih.gov/articles/PMC7646870), so the fix is fewer and more specific alerts, not louder ones. Effort: S.
2. **(Do tonight) Add one optional patient step: "Umar kitni hai?" (age band: under 5, 5-17, 18-59, 60+) and "Mahila / Purush".** Show them on the token chip in the queue and on the nurse card. Reason: a nurse using ESI-style triage first asks "is this patient unstable?", then looks at resources and vital signs. Age band is the minimum context for that (ESI handbook: https://en.wikipedia.org/wiki/Emergency_Severity_Index and the archived AHRQ ESI v4 pages). Make it skippable so it never blocks intake. Effort: S-M.
3. **(Do tonight) Re-order each summary row to scan as: complaint, duration, then denials, then "not asked / don't know / Needs check" in a separate loud strip.** Group the "said" rows in one block; drop the "said" word and keep it only for the other three statuses. Keep the quote on a second, small line, shown on tap or in a muted style. Reason: clinicians want a short, pasteable HPI-style note; in a pre-visit questionnaire study, 100% of the 16 providers found a summary note useful (https://pmc.ncbi.nlm.nih.gov/articles/PMC8528566). Effort: M.
4. **(Do tonight) Put waiting time and a returning-patient dot on every queue row.** Do not sort by it. Reason: lets the doctor see who has waited 90 minutes without Nabz reordering anything. Effort: S.
5. **(Do tonight) Fix the nurse actions' wording to match real triage.** "See earlier" is vague: change it to "Call to front now (doctor sees next)". "Keep in queue" should require a one-tap reason or a "recheck in 10 min" timer. Keep "Send to emergency". Reason: the log should show what the nurse decided and when, and a "keep" with no recheck is where harm happens. Nabz does not reorder; the nurse tells the doctor. Effort: S.
6. **Add a "recheck" timer to "Keep in queue".** It re-raises the alert after 10 minutes if the token is not marked seen. Reason: a silent keep is the dangerous action. Effort: M.
7. **Show the red-flag trigger in the alert as a label next to the quote**, e.g. "matched: chest pain" in small text. The label is the nurse's own phrase list, so it is not a diagnosis. Reason: the nurse sees why it fired and learns to trust or tune it. Effort: S.
8. **Prescription: default the patient selector to the selected token** from the queue, and make "patient consent" a patient-side tap on their phone instead of a doctor tick. Reason: removes a dropdown and a fake consent. Effort: M.
9. **Surface "Patient asked the doctor" at the top** of the sheet, next to the complaint, in the same style as "Needs check". Show saved Poochiye questions with the prescription as a short list. Effort: S.
10. **Nurse red-flag list: add paediatric and obstetric phrases** (convulsion, "bachcha uth nahi raha", "paani jaisa potty bahut", pregnancy bleeding, severe headache with vomiting). WHO ETAT emergency signs are the reference (https://www.who.int/publications/i/item/9789241510219). The current list has only four conditions: chest, breath, faint, bleeding. Effort: S-M.

## Keep (already right)
- The exact quote under every cleaned answer. Without it I would not trust a summary.
- "Needs check" instead of guessing.
- "Told by a family member" and the language chip. Both change how I take the history.
- No red flag shown to the patient, no queue reordering, nurse decides. This is how a real OPD works; do not let a tool tell me who to see next.
- The "AI-suggested · not from your list" label.
- The nurse log with times, and the "Missed red flag" proposal box. It lets us tune the list and gives the doctor control.
- Doctor-approved questions in the doctor's own order.
- Phrase matching that handles negation ("seene mein dard nahi") and clause splits, so a patient who denies chest pain does not alert us.
