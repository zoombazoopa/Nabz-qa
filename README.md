# Nabz

Nabz is a voice-first intake for the OPD waiting room. The patient (or a family member) picks a language, then talks or types to Nabz. It asks the questions the doctor chose, in the doctor's order, and writes down the patient's own words. The doctor gets a one-screen summary per token. A nurse sees red-flag alerts. Nabz never diagnoses and never gives the doctor hints.

Nabz is a static site (HTML, CSS, ES modules), with no build step, served by nginx.

![Doctor summary](docs/screenshots/doctor-summary.png)

## Run it

```
docker compose up
```

Then open http://localhost:3000.

There are no keys and no `.env` file needed. API keys are optional (see "Keys").

## Several devices

`docker compose up` also starts a small clinic sync service (`sync/`), so a tablet at the front desk, the nurse's phone and the doctor's computer share one clinic.

1. On the computer running Docker, run `docker compose up`.
2. Find its address: `ipconfig getifaddr en0` on a Mac.
3. On the other devices, on the same Wi-Fi, open `http://<that IP>:3000`.

The doctor and staff bars show "clinic sync: on" when the service is reachable, or "this device only" when it is not (the app keeps working locally and reconnects on its own). Conflicts are merged: patients by id (latest change wins), the nurse log is combined, and token numbers always come from the server so two tablets never hand out the same one. Device clocks should be roughly right, because "latest" is decided by timestamps.

Mic note: on plain http, tablet Chrome blocks the microphone. Open `chrome://flags`, find "Insecure origins treated as secure", add `http://<that IP>:3000`, enable it and relaunch. Typing and every other screen work without this.

Data stays on the clinic computer, in the Docker volume `clinic-data`. On GitHub Pages there is no sync service and the app is local-only.

## Try it in 2 minutes

Nabz opens on a **role chooser** (`#home`, also the default for an empty hash). Pick one of three journeys; each shows only its own screens, and "switch role" returns to the chooser.

1. **Patient** (`#patient`). Choose a language, say who is speaking, then describe the problem. Answer by typing, or by mic in Chrome (the mic needs `localhost` or https). "Bolna hai" cuts Nabz's speech short and starts listening. This screen is locked: no nav and no link to other roles, so it is the target for a QR code in the waiting room (`http://localhost:3000/#patient`).
2. **Doctor** (`#doctor:queue`). Tabs: Queue, Questions, Red flags (Settings and Demo sit quietly on the right). In Queue, tokens are in token order; red flags show only as a marker, and each row shows age and sex (M / F / Other) when known. Open one to see the summary: your question, said / denied / don't know / not asked, and the patient's exact words. "Incorrect" strikes a line. **Prescription is part of the queue**: the selected patient's sheet ends with a framed prescription panel (the **℞ Write prescription** key at the top of the sheet jumps to it). Write the prescription and an explanation (or use "Record explanation"), tick both consents, and press **Release / save**; the patient's saved Poochiye questions are listed in the panel, and the queue row shows **℞ released**. On the patient screen, the token view then offers **Suniye** (Nabz reads it aloud) and **Poochiye** (ask about the medicine). The old `#doctor:rx` link redirects to the queue.
   Screening is topic-only: the questions follow what the patient first described (Fever, Stomach pain, Chest / breathing; two topics take turns; an unrecognised complaint gets only the approved General questions), then one open question, "Iske alawa koi aur takleef hai?", whose exact answer is its own row, "Other symptoms (open question)". Every card on the patient screen can also be answered by voice: say the card's text, something close to it ("hindi mein", "mere papa ke liye", "badlo") or a slight mishearing.
3. **Hospital staff** (`#staff`). Only the nurse view: red-flag alerts with the exact quote and matched/unsure tags. Actions: See earlier, Keep in queue, Send to emergency. A log, and a "missed red flag" box to propose a phrase for the doctor to approve. (`#doctor:nurse` redirects here.)
4. **Demo for judges** (`#doctor:demo`, linked quietly on the chooser). Press "Play demo": 3 patients aloud, a fever patient, a stomach-pain patient who says "Khoon nahi aaya" (no flag), and a family member who says "seene mein dard, saans phool rahi" (red flag). The family patient now gets the chest questions, and each patient answers the open question ("nahi", "thoda sar dard bhi hai"). They land in the doctor Queue, and the red-flag one appears under Hospital staff.

## Keys (optional)

- The Wispr Flow API key and the Anthropic key go in **Settings**. They are kept in your browser's localStorage and sent only with the request that needs them.
- The browser can't call these APIs directly, so nginx proxies `/wispr/` to `platform-api.wisprflow.ai` and `/llm/` to `api.anthropic.com`. nginx access logging is off.
- Without keys, Nabz falls back to browser speech (Web Speech), then to typing. Without an Anthropic key it uses keyword matching plus the doctor's question order.
- `.env.example` is a placeholder only. Nothing reads it.

## Voice

- **Nabz's own fixed lines** are pre-recorded clips in `voice/`, played without any key at runtime:
  - the prompts
  - the doctor's questions, in both the patient and family-member forms
  - "Aapka token N hai"
- They cover Hindi, Marathi, Telugu, Bengali and English: 334 lines, about 5 MB.
- **Voice credit:** the clips were generated once with [ElevenLabs](https://elevenlabs.io) (voice "Jessica", model `eleven_v3`) by `tools/make_voices.py`.
- **Everything else** uses the device's own voice:
  - the read-back of the patient's own words
  - prescriptions
  - AI-suggested questions
- **Optional live voice:** with an ElevenLabs key in Settings (stored only in this browser, sent only to ElevenLabs via nginx's `/tts/`), lines without a clip are spoken live in the same voice. Without a key, the device voice is used.
- If the device has no voice for a language, Nabz says so on screen and the patient reads instead.
  - Marathi falls back to a Hindi voice, since both use Devanagari.
  - Hindi is sent to the voice in Devanagari, while the screen stays in Roman Hindi.
- **To regenerate the clips:**
  1. Put `ELEVENLABS_API_KEY=...` in a local `.env` file. It's ignored by git and Docker.
  2. Run `python3 tools/make_voices.py --list` to pick a voice.
  3. Run `python3 tools/make_voices.py --voice <id>`. Clips that already exist are skipped.

## Architecture

```
index.html -> js/app.js (DOM, speech, network, storage)
                 |-- js/core.js  (pure logic: red flags, reducer, guards, views)
                 |-- js/data.js  (languages, strings, question bank, demo scripts)
                 `-- css/style.css

browser <-> nginx :3000 --/wispr/--> Wispr Flow REST
                        --/llm/----> Anthropic Messages API
        --/sync/----> sync/server.py :8787 (clinic db in volume clinic-data)
state: localStorage per device; the optional sync service merges them
```

- `index.html`: loads the app.
- `js/app.js`: patient, doctor and nurse screens, speech in and out, calls to the proxies, localStorage.
- `js/core.js`: all decisions, with no DOM, network or storage. It is what the tests run.
- `js/data.js`: the five languages (Hindi, Marathi, Telugu, Bengali, English), translated strings, the seed question bank, red-flag seed phrases and the 3 demo scripts.
- `css/style.css`: the visual system.
- `js/sync.js`: optional clinic sync client (relative `sync/` URLs, so static hosting just stays local).
- `sync/`: the sync service (Python standard library only) and its Dockerfile.
- `nginx.conf`, `Dockerfile`, `docker-compose.yml`: serve on :3000 and proxy the APIs and the sync service.
- `tests/`: the test suites and `run.sh`.

## Safety rules enforced in code

- The patient screen never shows a red flag.
- Red-flag detection is code, not the AI. It runs on every utterance before any AI call. If a negation is unclear, Nabz flags.
- The AI can never clear a flag. It can only add one.
- The queue stays in token order. A flag adds a badge and nothing else.
- The doctor gets no hints and no diagnosis. AI output with any field beyond complaints, answers and questions is dropped, and diagnosis-like text is filtered out.
- Questions come from the doctor's approved bank, in the doctor's order. A question the AI adds is capped at 6 in total and labelled "AI-suggested · not from your list". A question the doctor adds by voice is asked only after the doctor confirms it.
- Every quote must be an exact substring of what the patient said. Otherwise the line shows "Needs check".
- Unknown or possibly misheard medicine names show "Needs check".
- A prescription is read aloud in another language only if the translation keeps every medicine name and number. Otherwise Nabz reads the original.
- Medicine questions are answered only by quoting the doctor's prescription or explanation. Anything else is saved for the doctor.
- A prescription is released to the patient only with the text, an explanation, the doctor's consent and the patient's consent.
- The patient's name is never sent in an API payload.
- Token numbers come from one persisted counter that never goes down.
- A nurse's missed-red-flag proposal becomes a phrase only after the doctor approves it.

## Tests

```
bash tests/run.sh
```

It runs on macOS JavaScriptCore, with no Node needed. Current result: 216 core tests, 42 edge-case tests, 16 merge tests and the sync service checks, all passing.

## Limits

- Nabz has not been tested in a clinic. Nothing here is a pilot or a result.
- The real Wispr Flow path and the mic paths need a key and Chrome. Without them you are using the typing and keyword fallbacks.
- Dr. Mehta is a fictional demo doctor. The question bank is demo content, not clinical guidance.
- Data lives in each browser's localStorage. Without the optional sync service there is no sharing between devices; with it, deleting a patient on one device does not remove them from the others, and there are no accounts.

## Built at

Built during the India Runs on Voice hackathon (Nov 2026).
