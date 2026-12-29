# Primordia artwork audit

Steam build 27697428, AGS 3.6.1.35. GPT-6, reasoning effort unavailable. The read-only source was the installed Mac ac2game.dat. The Windows archive was previously confirmed identical. All generated contact sheets and previews are local QA files and must stay out of the package.

## Coverage

The local manifest.json records source path, slot ID, width, height, grouping, input SHA-256, generator and changed output SHA-256. It also records room IDs and offsets and indexes 1,413 unvoiced or mixed candidate rows by source context and stable translation-catalog.csv ID. This conservative list includes choices, and the dialogue review covers voiced UI as well. Run inspect.ts, rooms.ts and manifest.ts from the staging directory with Node 26.15.1. The environment.ts function is applied in memory to the previous localized sprite set before calculating the output hashes. Check the integrated candidate against them after patching.

- 6,054 populated sprites, screened through 1,344 representative previews in s0.png through s4.png. Same-sized successive frames with less than 38 percent of green values differing by more than 25 were grouped. This method may miss an isolated animation change. All new key and sign states were also checked by size and ID.
- 157 decoded LZSS backgrounds across all 69 room files, grouped by room and sampled in r0.png through r3.png. Rooms 60 and 69 have flat dark 8-bit data rendered here as packed bytes. No clearly readable unlocalized words were identified in the room backgrounds. Room 17's sign is described by b8c2a35ca62b8c89-1. Room 34's small diagonal sign is not reliably legible as text at native size. eb888fa0d95f0e10-1 translates its spoken reading as הַקַּו הַכָּחֹל. The Metro M symbol, arrows and colored route marks remain unchanged.
- 61 changed sprite records. The prior 47 are 4846–4857 except the blank 4847, 6012–6021, 6022–6031, 6032–6043 and 2597–2600. These cover title, Gospel, selector, toolbar and keypad prompts.

## New shared overlays

Fourteen additional sprite records in environment.ts. Logical masters retain niqqud. The 5-pixel display follows the toolbar convention and suppresses combining marks. The positions and sizes of the controls remain unchanged. Shared labels stay Hebrew if the player changes languages before uninstall.

| Slot | Subject | Handling |
| --- | --- | --- |
| 609 | Technical drawing | The tiny heading appears to read Quantum-Magnet Coil. Hebrew סליל מגנט קוונטי. Left the technical identifier, sticky-note markings and indistinct fine print intact. |
| 855 | BATT. | סוללה |
| 2309 | EXIT sign | צא follows sign perspective. Retain the separate German slot 280. |
| 2593–2596, 3127–3128 | ENT and DEL | אשר and מחק in bright, medium and dim states. |
| 3199–3200 | Bridge DEL | מחק in both states. 3201–3202 are return arrows. |
| 3204 | Subway map | Metropol and all 16 stations anchored to GUI buttons 273–288. Compact labels match the dialogue and hotspot names. All center pixels preserved including the Calliope puzzle button. |
| 3313–3314 | INFO | מידע on both lit frames. 3315 is dark. |

The map uses names from the hotspot catalog entries starting at 5157cd3188fe56c3-1, the station readings &1263–&1282, de848a69262a7100-1 and 6ede337e4ec914bf-1. Very small stops retain abbreviations, including the three compass points, Harrington, New District and University. Keep all English puzzle input, codes, studio trademarks, alternate-language states, original concept art and credit portraits. The paper in 1417 has line and diagram marks with no reliably legible passage. The original English book remains for the English selector. No new dialogue images were identified.

## Verification

Run node test.ts 609 2309 3313 3314 855 2593 2594 2595 2596 3127 3128 3199 3200 3204 to decode the staged output into detail.png. Checked compact Hebrew order, bounds, bright and dim colors, map alignment and sign placement on this preview. manifest.ts checks every updated alpha byte, magenta transparency, record headers and offsets. The active build still needs live checks of the map, signs and rotated EXIT glyphs. This offline audit does not certify unseen animation or puzzle progression.
