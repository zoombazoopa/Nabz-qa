# Shared content for all 6 directions

Use exactly this content so the directions can be compared fairly.

**Product:** Nabz, a voice-first OPD waiting-room intake in India. The patient speaks and Nabz asks the doctor's own questions. Users are elderly patients and people who can't read.

## Screen M1: patient phone, 375×812, a yes/no question while listening
- Brand "Nabz" (nabz means pulse), plus a small "Phir se suniye" (replay) control.
- Progress: question 3 of 5.
- The question, big, in Devanagari: **आपको ठंड लगती है?** with Roman beneath: *Aapko thand lagti hai?*
- State: Nabz has finished speaking and is LISTENING. Show "अब बोलिए / Ab boliye" in a way that's unmistakable, plus a live transcript: *"haan, raat ko…"*
- Three answers, all with **equal** visual weight, so no answer is nudged. Each pairs a symbol with the word: ✓ हाँ Haan · ✗ नहीं Nahi · ? पता नहीं Pata nahi
- No red flags or medical warnings ever appear on patient screens.

## Screen M2: patient phone, the read-back
- Header: **आपने बताया / Aapne bataya** ("You told us").
- Rows, label → answer:
  - Takleef → "Teen din se bukhar"
  - Bukhar kab se → "Teen din"
  - Bukhar ka tarika → "Kabhi aata kabhi jaata"
  - Thand → "Haan, raat ko"
  - Badan dard → "Thoda sa"
  - Safar → "Nahi"
  - Dawai li → "Pata nahi, mummy ne di thi"
- Question: **सही है? / Sahi hai?**
- Two actions: "हाँ, सही है" (confirm) and "बदलो / Badlo" (change a line).

## Screen D1: doctor desktop, 1280×800
**Queue, always in token order:**
1. "bukhar 3 din se", 18–40 F, waiting 24 min
2. "pet dard 2 din se", 41–60 M, waiting 17 min, returning patient (selected)
3. "seene mein dard; saans phoolna", 60+ M, waiting 6 min. Red-flag marker: subtle but clear. It does NOT move up the list.

**Summary for token 2.** Header: Token 2 · 41–60 · Male · Hindi · told by the patient · waiting 17 min.

**Gaps strip:** 1 not asked · 1 don't know · 1 needs check.

**Patient asked** (from earlier visits): "Pantoprazole khaane se pehle ya baad?"

**Complaint:** "Pet dard 2 din se". Exact quote: "Pet mein dard hai, do din se. Khoon nahi aaya."

**Rows**, in the doctor's own question order. Each shows the question, the answer large, the exact quote smaller, and an optional status:

| Question | Answer | Exact quote | Status |
|---|---|---|---|
| Where is the stomach pain? | Naabhi ke upar | "Naabhi ke upar." | |
| Since when? | do din | "do din se" (from complaint) | |
| Related to food? | Haan, khane ke baad | "Haan, khane ke baad." | |
| Any vomiting? | Ek baar | "Ek baar." | NEEDS CHECK |
| Blood in stool or vomit? | Nahi | "Khoon nahi aaya." | DENIED |
| Painkillers taken? | Haan, Brufen li thi | "Haan, Brufen li thi." | |
| Diabetes or BP? | Pata nahi | "Pata nahi." | DON'T KNOW |
| Medicine allergy? | — | — | NOT ASKED (no answer after 3 tries) |
| Does the pain wake you at night? | Nahi | "Nahi, raat ko theek rehta hai." | DENIED; tagged "AI-suggested · not from your list" |

## Rules every direction keeps
- No diagnosis.
- No hints or suggestions for the doctor.
- The queue is never reordered.
- The patient never sees a flag.
- The exact quote is always visible.
- The AI-added row is always labelled.

## Banned (AI-slop tells)
- A card or box with a coloured left border strip.
- Rounded cards with soft drop shadows as the default container.
- Pill badges everywhere.
- Gradients or gradient blobs.
- Purple/indigo SaaS palettes.
- Glassmorphism.
- Emoji as icons.
- One uniform border-radius on everything.
- A centred hero with 3 feature cards.
- An ALL-CAPS tracked eyebrow label above every heading.
- Monospace for small metadata labels.
- "→" appended to buttons.
- Generic Inter/system-sans look with no point of view.

## Fonts (installed on this Mac)
- Kohinoor Devanagari / Bangla / Telugu
- ITF Devanagari
- Devanagari Sangam MN
- Devanagari MT
- Shree Devanagari 714
- Plus the standard macOS Latin fonts: Avenir Next, Helvetica Neue, Futura, Gill Sans, Didot, Iowan Old Style, Charter, DIN Condensed/Alternate, Menlo and others.
- No web fonts or CDN.
