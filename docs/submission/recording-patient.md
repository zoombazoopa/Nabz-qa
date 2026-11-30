# Recording the live patient part

You record this part yourself, speaking to Nabz for real. Claude records the doctor and staff part afterwards, using these same patients, and edits the final video.

## Before you press record (2 minutes)
1. **Start the app.** The clinic data is already reset, so tokens start at 1. If you reset again later, run this in a terminal:
   ```bash
   cd "/Users/chinmay/Desktop/Claude Code/nabz" && docker compose down -v && docker compose up -d --build
   ```
2. **Open Chrome** at http://localhost:3000 and tap **मरीज़ / Patient**.
3. **Clear Chrome's old test data.** Press ⌥⌘J, type `localStorage.clear()`, press Enter, then reload the page.
4. **Allow the microphone** when Chrome asks. Turn the volume up, so Jessica's voice is captured in the recording.
5. **Find a quiet room.** Make the Chrome window phone-sized, or zoom so the patient screen fills it.
6. **Start the screen recording:**
   - Press ⇧⌘5 and choose "Record Selected Portion" over the Chrome window.
   - Under **Options**, set Microphone to your mic, then click Record.
   - The recording will pick up your voice and Nabz's voice together.

## How to speak
- Wait for the **orange "अब बोलिए" lamp** before you speak. Speak naturally; you don't need to use the button words.
- If Nabz asks something in a different order, just answer truthfully as the same patient.
- If it mishears you, that's fine. At the read-back, say **"Badlo"** and fix the line. It shows the safety net working.
- Don't worry about length or pauses: Claude trims the gaps in the edit. Record one continuous take per patient if you can.

## Patient 1: stomach pain (you are the patient)
Shows: only stomach questions, Dr. Mehta's own painkiller question, "no blood" understood, and no diagnosis.

| Nabz asks | You say |
|---|---|
| कौनसी भाषा? (language) | "Hindi." |
| Patient or family? | "Main patient hoon." |
| Age | "Pachpan saal." |
| Sex | "Purush." |
| Tell me your problem | "Pet mein dard hai, do din se. Khoon nahi aaya." |
| Where is the pain? | "Naabhi ke upar." |
| Worse after food? | "Haan, khane ke baad badhta hai." |
| Any vomiting? | "Ek baar hui thi." |
| Taken a painkiller? | "Haan, Brufen li thi." |
| (any point, once) | "Mujhe kya hua hai?" Nabz replies: "Doctor aapka note padhkar batayenge." |
| Anything else? | "Nahi, bas itna hi." |
| Read-back: Sahi hai? | "Haan, sahi hai." |
| Send to the doctor? | "Haan, bhej dijiye." The screen shows token 1. |

## Patient 2: family member, chest pain (red flag, which the patient never sees)
Tap **Phir se shuru** / start a new patient, or reload `#patient`.
Shows: the family wording ("unhe"), chest-only questions, and that nothing on the patient's screen changes even though the nurse gets an alert.

| Nabz asks | You say |
|---|---|
| Language | "Hindi." |
| Patient or family? | "Mere bhai ke liye." |
| Age | "Paintalis saal." |
| Sex | "Purush." |
| Tell me their problem | "Bhai ko do din se seene mein dard hai, aur saans phool rahi hai." |
| Spreads to arm, jaw or back? | "Haan, baayen haath mein jaata hai." |
| Sweating? | "Haan, thoda pasina aata hai." |
| Breathless even at rest? | "Haan, baithe baithe bhi." |
| Heart problem before? | "Pata nahi." |
| Any medicine for it? | "Nahi, kuch nahi liya." |
| Anything else? | "Thodi ghabrahat bhi hai." |
| Read-back | "Haan, sahi hai." |
| Send? | "Haan, bhej dijiye." The screen shows token 2. |

## Optional: 2–3 lines to camera (for the start or end)
- "In an Indian OPD, a doctor gets about two minutes per patient. Most of it goes on questions the patient could answer while waiting."
- "Nabz asks this doctor's own questions, in the patient's language, before they walk in."
- "It never diagnoses, and the patient never sees a red flag. The nurse decides."

## When you're done
Stop the recording: click the stop button in the menu bar, or press ⌘⌃Esc. Then tell Claude where the file is; it's usually on your Desktop, named "Screen Recording …". Don't touch the doctor or staff screens: Claude records those next, using tokens 1 and 2.
