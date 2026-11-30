# Nabz Round 2 build: design (30 Nov 2026)

**Source of truth:** `ROUND2-BRIEF.md` and Prompt v7, both in the planning folder. The user asked for an unattended overnight run, so every choice below is Claude's call, recorded so the user can review it.

## Intent
- Ship a judge-runnable Nabz prototype by 30 Nov, 11:59 pm IST:
  - a public repo where `docker compose up` shows the app on :3000 with no keys
  - a demo video script under 3 minutes
  - pitch deck text and a PDF
- Success means a judge runs one command and plays the 3 demo patients. The safety rules hold in code.

## Goals
- Fix the brief's bugs 2–4. Bug 1 is already fixed.
- Docker plus nginx.
- Keys are optional and kept in Settings; without one the app shows "key not set".
- Polish the screens.
- README, video script and deck.

## Non-goals
- New features.
- A backend database.
- Accounts.

## Anti-goals
- Any diagnosis.
- Any hint for the doctor.
- Reordering the queue.
- A flag visible to the patient.
- Invented pilots or results.
- Secrets in git.

## Approaches considered
1. **Keep the static seed and serve it with nginx (chosen).** It's already tested (106 tests, 30 of 30 edge cases) and has no build step, which suits the deadline.
2. Rewrite in React/Vite. This rejects the tested code and adds a build step. There's no gain before the deadline.
3. Add a Node backend. There's no need for one, since the brief wants localStorage only. A backend adds a key-handling surface.

## Decisions (Claude's calls)
- **Wispr Flow (bug 4):**
  - Follow the documented REST API:
    - `POST https://platform-api.wisprflow.ai/api/v1/dash/api`
    - `Authorization: Bearer <key>`
    - body `{audio: base64 16 kHz mono WAV, language: ["hi"]}`
    - response `.text` / `.detected_language`
  - The browser can't be shown to make this call directly, because CORS isn't documented. So nginx proxies `/wispr/` to that host.
  - The key is pasted in Settings, kept in localStorage, and sent only in that request's header.
  - The browser encodes the WAV: mic → AudioContext → resample to 16 kHz → PCM16 WAV.
  - The Settings field is the key only, with the endpoint preset.
- **LLM:**
  - Keep the Anthropic Messages call shape, through an nginx proxy at `/llm/`, with the key from Settings.
  - Default model `claude-haiku-4-5`, editable.
  - Without a key, Nabz uses keyword matching plus the bank order. This path already exists.
- **Mic vs TTS (bug 5):**
  - Keep it simple. While Nabz speaks, show a big "Bolna hai" (tap to talk) button.
  - Tapping it stops the TTS and starts listening.
  - Drop any automatic mic-level monitoring.
- **Tokens (bug 2):** a single increasing counter, kept in localStorage. It never goes down, even when demo patients are removed or the demo runs twice.
- **Stomach demo (bug 3):**
  - The keyword fallback and the demo's canned LLM must record "khoon nahi" as `s5 blood: denied`, quoting the exact words.
  - The plan must include `s6 painkillers?`.
  - The demo utterances match `demo-script.md`.
- **Edge cases:** turn `extra-tests/edge-cases-tail.js` (a stale bundle) into a test file that runs against the current `core.js`, from `tests/run.sh`.
- **Deck PDF:** an HTML deck printed with headless Chrome, which is installed. Text-heavy, under 30 pages.
- **Git identity:** set for this repo only, as `zoombazoopa` with the GitHub no-reply address.

## Left to the builder
- Exact visual styling, within the frontend-design pass. It must keep large patient text and a one-screen doctor summary.
