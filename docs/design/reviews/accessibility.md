# Accessibility and low-literacy review (patient side)

**Verdict:** The voice-first idea and the physical ergonomics are strong: 76px+ targets, 24-32px headline type, a visible focus ring, reduced-motion support, and per-element `lang`. But the intake is still a *text* interface with a voice layer. A person who cannot read has no way to find the language, the Yes/No/Don't-know choice, or "Bolna hai" except by already knowing what the Roman letters say.
**Honest framing for the submission:** say "voice-first, with large-text support." Do not say "usable by non-readers" until the fixes below, or a test, exist.

## Top problems, ranked
1. **Yes/No/Don't-know are words only** (`patient-question-mobile.png`: "Haan / Nahi / Pata nahi"). Colour, shape and icon are absent, so a non-reader cannot tell them apart. This is the core intake gesture.
2. **Roman Hindi is the main screen script.** The screen shows "Bukhar lagataar rehta hai…" but the Hindi voice is fed Devanagari (`data.js` ~l.250). The user hears one thing and sees another. Tiles already show hindi in Devanagari ("हिन्दी"), so the app is inconsistent. Roman Hindi suits young, urban SMS typists. Semi-literate elderly readers, if they read at all, usually read Devanagari. Evidence is thin either way (see ref 5).
3. **Dev text shows to patients.** The footer says "Wispr key not set: using browser speech / AI key not set…". It adds noise, reads like an error, and screen readers announce it. This also hints at "AI" to a frightened patient.
4. **A typing box sits on every screen, including language choice** ("Yahan likhiye / Bhejiye"). It competes with the tiles and is irrelevant to non-readers. Demote it to a small "Likhna hai?" link.
5. **Language tiles do not speak.** The language screen is the first gate, and its prompt is in Roman Hindi only. A Telugu reader sees "Kaunsi bhasha?" and may bail before the Telugu tile helps. Nothing here speaks on load or on tile focus.
6. **No screen-reader live region on the patient screen.** `aria-live` exists only on the doctor sheet. Nabz's question, status ("Sun raha hoon") and live transcript are never announced. `<html lang="en">` is static, and Roman Hindi is tagged `hi-IN`, so a screen reader will mispronounce it.
7. **Privacy in a crowded room.** The read-back voice is spoken by the device speaker, which broadcasts "Thand, Badan dard, Dawai li" to the whole waiting room. The full read-back list is also on screen for shoulder-surfers.
8. **Silence timeout is a fixed `silenceTimeoutMs`.** Elderly speakers pause, search for words, and are anxious. A cut-off feels like their failure (ref 4). Nothing visible shows time remaining.
9. **Hearing-impaired patients are half served.** The live transcript and the large Nabz line are good, but there is no "replay" or visible captioned state. Audio-only cues, such as an "I am listening" chime, have no visual twin.

## Suggestions, ranked by impact ÷ effort
1. **Pictogram + colour + shape on Yes/No/Don't-know. [DO TONIGHT] (S)**
   - Use a green tick (rounded), a red cross (square) and a grey "?" (hexagon), each with the word beneath.
   - Keep the ✓ ✗ ? glyphs paired with the word, never alone.
   - Why: colour alone fails colour-blind users, and icons alone are misread by low-literacy users. The best comprehension comes from icon + words + audio together.
   - Ref: Medhi et al., graphical UI had 100% task completion vs 72% for spoken dialog, and text interfaces were unusable for first-time low-literacy users: https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf. Pictograms need to be paired with verbal instructions and tested with the audience: https://pmc.ncbi.nlm.nih.gov/articles/PMC4930855
   - Caveat: label the tick/cross as the *answer to this question*, not "good/bad". Do not nudge by styling "Haan" as the primary action. Make all three the same weight.
2. **Hide dev status lines from the patient view. [DO TONIGHT] (S)** Render the footer only under `#doctor:settings` or `?debug`. Also kills ref-less noise for screen readers.
3. **Speak the screen on load and speak each tile when focused or long-pressed. [DO TONIGHT] (S-M)**
   - Reuse the existing pre-recorded clips. Say "Hindi, Marathi, Telugu, Bengali, English" in each voice on the language screen.
   - Add a persistent 64px speaker/replay button that re-says the current question.
   - Ref: Google Next Billion Users says voice entry points should be large, simple, one-tap, and TTS output should be short sentences: https://blog.google/technology/next-billion-users/voice-users-playbook/
4. **Language screen: put Devanagari/Telugu/Bengali/Marathi first, and a language-agnostic prompt. [DO TONIGHT] (S)**
   - Replace the Roman "Kaunsi bhasha?" with a speaker icon plus each language's own name for itself ("हिन्दी · मराठी · తెలుగు · বাংলা · English"). It already half-exists.
   - Why: the first screen must not assume Roman Hindi literacy.
5. **Add `aria-live="polite"` to `.nabz-say`, `.status` and `.live`, and set `<html lang>` plus `lang` per language. [DO TONIGHT] (S)**
   - Why: WCAG 4.1.3 status messages and 3.1.2 language of parts.
   - Ref: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
6. **Script switch: show the chosen language's native script for fixed lines; keep Roman Hindi only as a visible option. (M)** Put "Devanagari / Roman" as a small toggle remembered per device. Frame as a hypothesis to test with real users, not a finding. Ref (survey, unvalidated, urban-skewed: ~52-60% Latin preference, 63% of tier 2-3 respondents read both equally fast): https://www.milestoneloc.com/guide-to-hinglish-language
7. **Private mode for read-back. (M)** Default to showing the list on screen at a short distance, speak only "Padh lijiye, phir Haan dabaiye", and offer an optional "Sunao" button plus a note to use headphones. Add a privacy-screen hint ("screen ko apni taraf rakhiye") on the kiosk. No code is needed for the hint.
8. **Forgiving timeouts. (S-M)** Lengthen silence timeout to ~8s, show a draining ring, and give "Aur time chahiye?" before ending. Ref: WCAG 2.2.1 Timing Adjustable, listed in https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
9. **Hearing-impaired mode. (M)** Add a visual "Nabz bol raha hai / Aap boliye" state strip with an icon, a vibration pulse on phones, and "Bol nahi sakte? Likhiye" at equal weight to "Bolna hai".
10. **Enlarge text control. (S)** A visible "A+" that raises the root font size. Ref: NN/g on seniors and text size: https://www.nngroup.com/articles/usability-seniors-improvements/

## Keep
- 76-104px tiles and buttons. These exceed WCAG 2.5.8 (24px AA; 44px AAA 2.5.5).
- Native-script language tiles with `lang` attributes.
- `:focus-visible` outline, 3px, with `prefers-reduced-motion` support.
- Large live transcript and the "Aapne kaha:" read-back with the patient's exact words.
- Muted text `#4A5651` on `#E3EBE6` passes AA.
- "Don't submit deletes everything." It builds trust in a crowded room.
- The no-diagnosis and no-patient-flag rules; do not add health-state icons that imply severity.
