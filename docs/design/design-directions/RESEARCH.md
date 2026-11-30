# Nabz design research dossier

Method: 12 web searches, read as search summaries only (pages were not opened). Where I found no source, I say so.

## Part 1. AI-slop tells (2025-26)

- Coloured left-border stripe on a card (`border-left: 4px solid`). One designer calls it the most recognisable signature.
- Purple/indigo/violet gradients (`from-violet-500 to-indigo-600`). Tailwind's palette leans purple.
- Inter or system sans as the only typeface. Changing the font is the cheapest fix.
- shadcn + Lucide icons + Tailwind spacing. Icon-in-circle on feature cards.
- One exaggerated radius on cards, buttons, inputs, badges and images, which flattens hierarchy.
- Shadow plus border plus tinted background on the same card; cards inside cards.
- Pill badge above the headline ("New", "Beta"); pulsing "Live" dot.
- Centred hero plus three identical icon/heading/text cards.
- Glassmorphism, gradient borders and gradient blobs.
- Emoji as icons: no source confirmed it, but it is widely assumed.

Caveat: these are defaults, not proof of AI use. The sources are mostly blogs and skill-file repos.

Sources:
- https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c
- https://github.com/Laith0003/ux-skill/wiki/How-to-detect-AI-slop-in-your-design
- https://21st.dev/blog/website-not-look-ai-generated
- https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c

## Part 2. Directions

**1. Painted signboard / Mumbai railway lettering**
- Look: heavy, high-contrast brush letterforms. Devanagari headline in a flat saturated field (yellow, red or white), a baseline rule, a Latin gloss below.
- Refs: ITF Yatra One, inspired by Mumbai local railway signs (https://typemag.squarespace.com/home/2017/9/13/the-story-of-yatra); Pooja Saxena's India Street Lettering (https://www.itsnicethat.com/articles/the-view-from-mumbai-indian-street-typography-graphic-design-101224); Sahapedia (https://www.sahapedia.org/street-graphics-art-hand-painted-signage).
- Patient: the question is one huge painted-style line on a flat colour block. Yes/No are big boards.
- Doctor: token numbers as the signboard headline, the rest plain.
- Risk: display faces are not system fonts and can't be loaded offline. Faking the brush look with a bold system face reads as costume. Heavy strokes blur Devanagari conjuncts.

**2. Railway / wayfinding signage**
- Look: one sans, white on a dark field, or black on yellow. Pictogram + text pairs in rigid modules. Arrows are the only decoration.
- Refs: Kinneir/Calvert Rail Alphabet (https://en.wikipedia.org/wiki/Rail_Alphabet); Ministry of Railways, Standard Signages at Stations 2023 (title only; the pictogram spec was not read; found via the Scribd result at https://www.scribd.com/document/734629500/Signages-Standard-Sizes); ATypI talk on Devanagari and Latin in metro signage (https://atypi.org/presentation/multilingual-directional-signage-in-indian-metros-challenges-of-integrating-devanagari-with-latin-and-regional-scripts/).
- Patient: dark band on top carrying the step ("Question 3 of 8"), then the question in large type. The yes/no buttons look like platform signs.
- Doctor: queue as a departures-style table.
- Risk: can feel institutional or cold. Sources note that signs are only part of wayfinding.

**3. Munich '72 flat colour-block system (Aicher)**
- Look: each function gets one colour. Pictograms sit on a square grid at 45 and 90 degrees. Light blue and white dominate.
- Refs: https://en.wikipedia.org/wiki/Otl_Aicher; https://www.smithsonianmag.com/innovation/this-graphic-artists-olympic-pictograms-changed-urban-design-forever-180978256/
- Patient: Yes = one solid colour, No = another, Don't know = a third, each with a geometric glyph. Doctor: the same colours mark answer types in the summary.
- Risk: colour meaning varies between users, and red/green is a problem for colour blindness. Always pair colour with a word.

**4. 1970s Indian public-health poster (red triangle)**
- Look: a single saturated vermilion shape (the inverted triangle), a flat-drawn family, a slogan in a bold hand or woodtype face. Two or three colours only.
- Refs: https://en.wikipedia.org/wiki/Red_triangle_(family_planning); https://portal.hearstmuseum.berkeley.edu/catalog/7af17899-c342-427f-ba7a-b27f98c649ee
- Patient: a confident vermilion shape as the brand mark and for the active answer. Doctor: a small triangle marks the token.
- Risk: the red triangle is tied to the coercive 1970s sterilisation drive. Use the flat, two-colour poster grammar, not the symbol itself.

**5. Solari split-flap / departures board**
- Look: monospaced white characters on black tiles with a hairline split, amber or white. Rows are strict.
- Refs: https://en.wikipedia.org/wiki/Split-flap_display; https://monocle.com/business/solari-italian-design-airport-signs/
- Patient: the token or wait number as flap tiles. Doctor: the queue IS the board, with rows of token, name, status and wait time. Strong, and fast to scan.
- Risk: an all-caps monospace layout is poor for Devanagari, which has no case and needs a Devanagari font. Use the board look for numerals only. Gimmicky if animated.

**6. Swiss / International style + Swiss pharma packaging**
- Look: asymmetric grid, flush-left ragged-right, one sans, a hairline rule system, large numerals, white space and one accent colour.
- Refs: https://smashingmagazine.com/2009/07/lessons-from-swiss-style-graphic-design; https://www.aboutswitzerland.eda.admin.ch/en/swiss-style-forever-the-story-of-a-graphic-design-tradition. Swiss pharma packaging sources were thin, so treat that part as weak.
- Patient: a small step number top left, the huge question, and a read-back list set as ruled rows. Doctor: a one-screen summary in a 12-column grid, with quotes in a distinct indented column.
- Risk: the most "tasteful" direction, but it can read as generic minimalism and look like a template. It needs one hard idea on top.

**7. Penguin / Marber-grid book cover**
- Look: horizontal bands (a title band, an image area, an author band). One flat colour per series, with a thin black border and rules.
- Refs: https://romekmarber.com/portfolio/penguin-grid; https://www.penguin.co.uk/discover/articles/penguin-modern-classics-design
- Patient: the screen is split in three bands: step, question, answers. Doctor: each patient is a "book cover" with a coloured band per chief complaint.
- Risk: colour-per-category can be arbitrary. Without images it may look like a stack of stripes.

**8. Neo-brutalism**
- Look: 2-5px black borders, hard unblurred offset shadows, flat clashing fills, big type.
- Refs: https://www.nngroup.com/articles/neobrutalism/; https://trends.daisyui.com/trend/neubrutalism/
- Patient: yes/no buttons with chunky black borders that "press" into their shadow. That is great for touch affordance. Doctor: bordered boxes on a plain ground.
- Risk: this is now itself a web trend, and the style is "unpolished" by design, which may undermine clinical trust. Parts of it (hard shadows, borders) are a slop-adjacent tell.

**9. Braun / Rams / Teenage Engineering instrument UI**
- Look: a warm off-white or grey chassis, small caps labels, colour-coded encoders matched to on-screen graphics, one orange accent.
- Refs: https://teenage.engineering/products/op-1/original/overview; https://www.designboom.com/technology/teenage-engineering-op-1-portable-synthesizer/; https://cdm.link/2020/09/teenage-engineering-ob-4-insane-radio-boom-box-with-surprises/
- Patient: a device-like panel with big labelled keys and a small "display" window for the question. Doctor: a dense instrument panel. Searches did not find a typographic analysis, so the type rules are my inference.
- Risk: tiny labels hurt elderly legibility. Reserve that density for the doctor screen.

**10. Paper forms, prescription pads and receipts (no web source found)**
- Look: ruled lines, boxed fields, rubber-stamp token numbers, thermal-print monospace with dashed tear lines.
- Patient: the read-back list is a printed slip with dotted leaders. Doctor: the summary is a prescription pad in reverse, with ruled rows and exact quotes in the margin.
- Risk: it can look like skeuomorphic decoration if overdone. I did not search for Japanese public UI or Indian Railways forms.

## Part 3. Ranking for Nabz

Criteria: elderly trust, doctor speed, distinctiveness, achievable in plain HTML/CSS with system fonts.

| # | Direction | Why |
|---|---|---|
| 1 | Railway / wayfinding (2), paired with Solari board for numerals (5) | Familiar to every patient. Doctor queue is naturally a board. All CSS. |
| 2 | Paper form / slip (10) | Read-back becomes a printed slip. Most culturally native. The one unsourced idea. |
| 3 | Munich colour-block (3) | Yes/No/Don't know colour plus glyph is strong for non-readers. |
| 4 | 1970s poster grammar (4), flat shapes only | Distinctive and Indian. Avoid the symbol. |
| 5 | Swiss grid (6) | Safest for the doctor side. Distinct only with one strong idea. |
| 6 | Penguin bands (7) | Good three-band phone layout. |
| 7 | Neo-brutalist (8), buttons only | Good touch affordance. Trend risk. |
| 8 | Braun/TE (9) | Doctor side only. |
| 9 | Painted signboard (1) | Most Indian, but not achievable with system fonts. |

Recommended hybrid: railway-sign structure + Munich colour-and-glyph answers + a paper-slip read-back + Swiss grid for the doctor screen. None of the four uses cards with side stripes, gradients or pills.

## System fonts (checked with `ls` on this Mac)

Installed: Kohinoor.ttc, KohinoorBangla.ttc, KohinoorTelugu.ttc (plus Gujarati), ITFDevanagari.ttc, Devanagari Sangam MN.ttc, DevanagariMT.ttc, Shree714.ttc, Bangla MN, Bangla Sangam MN, Telugu MN, Telugu Sangam MN. Only MuktaMahee is present, and it is not Devanagari, so Mukta is NOT installed. Yatra One and Noto Devanagari were not found.

- Railway sign (2): Kohinoor Devanagari, bold or semibold. Clean, even stroke and signage-like. Kohinoor Bangla and Telugu cover the other scripts.
- Solari numerals (5): `ui-monospace` or Menlo for digits only.
- Colour-block (3): Kohinoor, medium weight.
- Poster (4): Shree Devanagari 714 bold, which has a woodtype feel.
- Swiss grid (6): ITF Devanagari, the most neutral and "grotesque".
- Paper slip (10): Devanagari MT or Sangam MN for the body, and Menlo for token numbers.
- Doctor screen: ITF Devanagari or Kohinoor at 15-16px.
- Telugu and Bengali: use Kohinoor Telugu / Kohinoor Bangla for headings. Sangam MN faces are thinner, so use them at 18px and above.
- Caveat: these are Apple-only. Non-Apple kiosks and Android phones will fall back to Noto, so set the CSS stack accordingly and test on a real Android device.

## Part 4. Real products to adapt

Six more searches, search summaries only. No screenshot pages were opened, and Mobbin or Behance links were not surfaced, so open each URL to capture screens. Products I did not verify (NHS App itself, Ada, One Medical, Oscar, Practo, Swiggy/Zomato, CRED, DigiLocker/UMANG, NTES, Monzo, Arc, Linear, voice UIs) are not recommended here. Searches for Monzo, Ada and Seeing AI returned nothing usable.

| Product | URL | Screen/pattern to borrow | Copy concretely | Use |
|---|---|---|---|---|
| GOV.UK question pages | https://design-system.service.gov.uk/patterns/question-pages | One question per page | Back link top, question as the page heading, one action at the bottom, no side content. Rationale: https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/ | Patient |
| NHS service manual: question pages, radios, hint text | https://service-manual.nhs.uk/design-system/patterns/question-pages, https://service-manual.nhs.uk/design-system/components/radios | Single-question health page with radio answers | Question is the heading. Each radio has a hint line under it. An "or" divider separates "Don't know". Hint text carries "what counts as X", with no links in it | Patient |
| NHS "get the questions into order" | https://service-manual.nhs.uk/content/how-to-write-good-questions-for-forms/get-the-questions-into-order | Question sequencing | Order by the patient's mental model, not the doctor's form | Patient + question design |
| SBB Inclusive / SBB Mobile | https://www.sbb.ch/en/travel-information/apps/sbb-inclusive.html; design write-up https://www.unic.com/en/magazine/sbb-mobile-app-design-principles | Station board on a phone; the board of departures | Same data as the physical board, red reserved for disruption, light and dark modes. For Nabz: token queue rows (token, state, wait), with red only for urgent | Doctor |
| SBB station boards | https://www.sbb.ch/en/travel-information/stations/services-station/station-customer-information/general-display-board.html | Departures board | Fixed columns: type, time, destination, track, then an extra line only on disruption. Maps to token, complaint, wait, flag | Doctor |
| Zerodha Kite (honest read: spare, fast, keyboard-driven, but dense and not elderly-friendly) | https://zerodha.com/products/kite; philosophy https://zerodha.com/about/philosophy | Watchlist | Dense two-line rows, number alignment, keyboard shortcuts, no engagement tricks. Copy it for the doctor queue only | Doctor |
| Things 3 | https://blakecrosley.com/blog/design-study-things; https://www.macstories.net/reviews/things-3-beauty-and-delight-in-a-task-manager/ | List view | Neutral surface, colour reserved for meaning, one list item style, restrained | Doctor summary |
| Teenage Engineering | https://teenage.engineering/products/op-1/original/overview | Colour-coded control matched to screen graphic | Each answer type gets a colour matched to a key and a glyph | Patient answers |
| Be My Eyes | https://apps.apple.com/app/id905177575 | Accessibility-first flow | Only the award and a VoiceOver review were found, with nothing on layout. Treat it as a weak source | Weak |

Not used because no verifiable source: Practo, Swiggy/Zomato order tracking, CRED, DigiLocker/UMANG, Ada.

### Strongest six adapt-directly sources

Patient phone:
1. GOV.UK question pages (one thing per page).
2. NHS radios + hint text. This is the closest existing pattern for yes / no / don't know with a hint line.
3. Teenage Engineering colour-and-glyph pairing, using the Munich '72 colour logic from Part 2.

Doctor desktop:
4. SBB station board and SBB Mobile departures (queue rows).
5. Things 3 (neutral surface, colour only for meaning).
6. Zerodha Kite watchlist (dense rows, aligned numerals, keyboard). Add exact quotes as an indented second line under each row.

Combined with Part 3: a GOV.UK/NHS question structure, styled with railway-sign type and Munich-style answer colours, plus an SBB-style queue.
