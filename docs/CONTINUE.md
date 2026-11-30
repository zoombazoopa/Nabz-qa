# Nabz: where things stand and how to continue

*Last updated 30 Nov 2026 by Claude Code. The submission deadline is **30 Nov 2026, 11:59 pm IST**.*

## Done (all in this repo)
**The app:**
- Static HTML/CSS/JS in Docker. Run `docker compose up` and open http://localhost:3000. It needs no keys and no `.env`.
- Tests: `bash tests/run.sh` passes 162 core and 42 edge tests.
- Fixed:
  - unique tokens
  - the stomach demo (blood denied, Dr. Mehta's painkillers question)
  - the real Wispr Flow API format, through the nginx `/wispr/` proxy
  - a simple "Bolna hai" barge-in
  - clean read-back answers
  - Hindi spoken in Devanagari
  - voice loading, so Marathi falls back to the Hindi voice
- Voice: 264 fixed lines are pre-recorded with ElevenLabs "Jessica" in `voice/`, so no key is needed. With an optional ElevenLabs key in Settings, the live voice speaks the read-back; otherwise the device voice does.
- UI redesign v1: dark OPD token board, parcha-style summary, calm patient kiosk.

**Submission materials** (in `docs/submission/`):
- `Nabz-pitch-deck.pdf`: 15 pages, made from `deck.html`
- `deck-text.md`
- `video-script.md`: about 2:45, with a recording checklist

**Design work** (in `docs/design/`):
- `reviews/`: 4 expert reviews (UI, UX/voice, accessibility, OPD clinician), plus `MERGED-PLAN.md`
- `mockup-v2/`: the clickable mockup of those suggestions. The user liked it but called its look "still AI slop".
- `design-directions/`: `RESEARCH.md` (AI-slop tells, plus real references to adapt) and `CONTENT.md` (shared content). Six directions were being built when this was written:
  1. Platform board
  2. Parcha
  3. Munich '72
  4. Civic
  5. Editorial
  6. Instrument

## Next steps, in order
1. **Pick a visual direction.**
   - Open `docs/design/design-directions/*/shot.png`, one per direction, or rebuild any that are missing, using the prompts in this file's history: same `CONTENT.md` and banned-tell list.
   - The user picks one, or a mix.
2. **Build v2 into the app** using `docs/design/reviews/MERGED-PLAN.md`.
   - First the A-items, which are bugs:
     - a voice "nahi" at Submit must confirm before deleting
     - answer buttons that suit the question type
     - the stale token input
   - Then B and C, in the chosen visual direction.
   - Keep the product rules, and keep the tests passing.
   - The age/sex step (C14) is optional.
3. **Update the deck and video script:**
   - mention the ElevenLabs pre-recorded voice
   - match the new UI labels
   - add the YouTube link on the last slide
   - regenerate the PDF:
     ```bash
     "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer --print-to-pdf=Nabz-pitch-deck.pdf file://$PWD/deck.html
     ```
4. **Make the final public repo.** `zoombazoopa/Nabz-qa` is now PUBLIC, with GitHub Pages live at https://zoombazoopa.github.io/Nabz-qa/ (use it for the hackathon's live-link bonus). For the final submission:
   - Create a new public repo named `Nabz` from the final version, and enable Pages there.
   - Update the repo and live links in the deck and README.
   - Then make `Nabz-qa` private.
   - `zoombazoopa/nabz-live` is a leftover public repo with only the site files and Pages off. Delete it from its Settings page.
5. **The user records the video:**
   - Chrome, http://localhost:3000, allow the mic.
   - Upload to YouTube as Unlisted, 3:00 or less.
6. **The user submits:** the public repo URL, the YouTube link and the deck PDF.

## Rules never to break
- No diagnosis.
- Never nudge the doctor. AI questions are labelled "AI-suggested · not from your list".
- Red flags are checked in code. The patient never sees one, and the queue is never reordered.
- The exact quote is on every summary line, or it shows "Needs check".
- No invented pilots, users or results.
- Never commit keys. The ElevenLabs key lives only in the git-ignored `.env`.
