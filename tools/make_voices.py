#!/usr/bin/env python3
"""Pre-render Nabz's FIXED spoken lines with ElevenLabs, once, into voice/<lang>/*.mp3 + voice/manifest.json.

The API key is read from ELEVENLABS_API_KEY in the repo's .env file (git- and docker-ignored) or the environment. It is only sent to
api.elevenlabs.io and is never written anywhere. The app needs no key: it just plays the committed mp3 files,
and falls back to the device voice for any line without a clip (e.g. the patient's own words read back).

Usage:
  python3 tools/make_voices.py --list            # show voices on your account (pick one with --voice)
  python3 tools/make_voices.py --dry-run         # show what would be generated and the character cost
  python3 tools/make_voices.py [--voice ID] [--model eleven_v3] [--only hi]
"""
import argparse, hashlib, json, os, pathlib, subprocess, sys, tempfile, time, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = "https://api.elevenlabs.io"
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"


def key():
    k = os.environ.get("ELEVENLABS_API_KEY") or ""
    env = ROOT / ".env"  # git- and docker-ignored
    if not k and env.exists():
        for line in env.read_text().splitlines():
            if line.strip().startswith("ELEVENLABS_API_KEY="):
                k = line.split("=", 1)[1].strip().strip('"').strip("'")
    if not k:
        sys.exit("No key: paste it after ELEVENLABS_API_KEY= in the repo's .env file (ignored by git).")
    return k


def call(method, path, k, body=None, raw=False):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"xi-api-key": k, "Content-Type": "application/json", "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
            return data if raw else json.loads(data)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{e.code} {e.read().decode(errors='replace')[:300]}") from None


def credits_note(k):
    """Credits left, if the key may read the subscription (a restricted key may not; that's fine)."""
    try:
        sub = call("GET", "/v1/user/subscription", k)
        return f"credits used {sub.get('character_count')} of {sub.get('character_limit')}"
    except RuntimeError:
        return "credit balance not visible to this key (fine)"


def manifest_lines():
    """Bundle data.js + core.js + tools/voice-manifest.js (imports/exports stripped) and run it in JavaScriptCore."""
    src = ""
    for f in ["js/data.js", "js/core.js"]:
        t = (ROOT / f).read_text()
        t = subprocess.run(["perl", "-0pe", r"s/^import\s*\{[^}]*\}\s*from\s*[^;]+;//mg; s/^export\s+//mg"],
                           input=t, capture_output=True, text=True, check=True).stdout
        src += t + "\n"
    src += (ROOT / "tools/voice-manifest.js").read_text()
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
        fh.write(src)
    try:
        out = subprocess.run([JSC, fh.name], capture_output=True, text=True, check=True).stdout
    finally:
        os.unlink(fh.name)
    return json.loads(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--voice", default=os.environ.get("ELEVENLABS_VOICE_ID", ""))
    ap.add_argument("--model", default="eleven_v3")
    ap.add_argument("--only", default="", help="comma-separated language codes, e.g. hi,mr")
    a = ap.parse_args()

    lines = manifest_lines()
    if a.only:
        keep = set(a.only.split(","))
        lines = [l for l in lines if l["lang"] in keep]
    chars = sum(len(l["say"]) for l in lines)

    if a.dry_run:
        for l in lines:
            print(l["lang"], "|", l["say"])
        print(f"\n{len(lines)} clips, {chars} characters")
        return

    k = key()
    if a.list:
        for v in call("GET", "/v1/voices", k)["voices"]:
            lab = v.get("labels") or {}
            print(v["voice_id"], "|", v["name"], "|", v.get("category"), "|", lab.get("accent", ""), lab.get("gender", ""), lab.get("language", ""))
        print("\n" + credits_note(k))
        return
    if not a.voice:
        sys.exit("Pick a voice: run --list, then pass --voice <voice_id>.")

    print(f"{len(lines)} clips, {chars} characters; {credits_note(k)}")

    out_dir = ROOT / "voice"
    man_path = out_dir / "manifest.json"
    man = json.loads(man_path.read_text()) if man_path.exists() else {}
    done = fail = 0
    for l in lines:
        h = hashlib.sha1(f"{l['say']}|{a.voice}|{a.model}".encode()).hexdigest()[:12]
        rel = f"voice/{l['lang']}/{h}.mp3"
        if (ROOT / rel).exists():
            man[l["key"]] = rel
            continue
        body = {"text": l["say"], "model_id": a.model, "language_code": l["lang"]}
        try:
            try:
                audio = call("POST", f"/v1/text-to-speech/{a.voice}?output_format=mp3_44100_64", k, body, raw=True)
            except RuntimeError as e:
                if "language" not in str(e).lower():
                    raise
                body.pop("language_code")
                audio = call("POST", f"/v1/text-to-speech/{a.voice}?output_format=mp3_44100_64", k, body, raw=True)
        except RuntimeError as e:
            fail += 1
            print("FAIL", l["key"], e)
            if fail >= 3 and done == 0:
                sys.exit("Stopping: the first requests all failed.")
            continue
        (ROOT / rel).parent.mkdir(parents=True, exist_ok=True)
        (ROOT / rel).write_bytes(audio)
        man[l["key"]] = rel
        done += 1
        print("ok", l["key"])
        man_path.write_text(json.dumps(man, ensure_ascii=False, indent=0, sort_keys=True))
        time.sleep(0.3)
    out_dir.mkdir(exist_ok=True)
    man_path.write_text(json.dumps(man, ensure_ascii=False, indent=0, sort_keys=True))
    print(f"\nGenerated {done}, failed {fail}, manifest has {len(man)} lines.")


if __name__ == "__main__":
    main()
