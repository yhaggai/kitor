# Mutazione · Hebrew menu candidate

Steam macOS build 12954907 (app 1080750, depot 1080752). This candidate adds two adjacent choices to **Settings → Language**. From British English move left once for עברית בלי ניקוד or twice for עִבְרִית עִם נִקּוּד. Choose Apply. Both choices keep the original audio and all existing languages, including Arabic.

## Build and restore

From the repository root run

    bun kitor/tools/build_patch_packages.ts --platform osx --output dist patches-workspace/mutazione/he/patch.osx.candidate.json

The package builder verifies and assembles the checked-in deltas. The three inputs under Mutazione.app/Contents/Resources/Data must match the original SHA-256 values in [the manifest](patch.osx.candidate.json). Earlier experiments that replaced Arabic are incompatible. Kitor's patch lifecycle stages the changes, backs up only the listed files and uses the installation journal for restoration. The macOS decoder is xdelta3. The manifest schema also requires a Windows decoder reference for xdelta sources. This is the same file as pajama/he/payload/xdelta3.exe. No Windows game build is claimed.

## Source and coverage

[The translation catalog](translation-catalog.csv) stores pointed Hebrew in logical order. Preserve keys, control tags, placeholders, numbers and line breaks. The plain variant removes Hebrew combining marks and retains the same spelling. The language selector has its own labels in both variants. The catalog is a source snapshot. Editing it requires rebuilding and fingerprinting the deltas before packaging. No standalone generator is included.

The 12 I2 tables in resources.assets each append he-IL (pointed) and he (plain) after the original language columns. NonSystemStrings also has two new menu terms. Assembly-CSharp.dll registers both names and codes in LanguageSettingSelector, extends the non-Latin and RTL lists and selects the shared font. The texture in resources.assets.resS retains the Arabic glyphs. [The atlas map](audit/clusters.json) indexes the 376 additional clusters from U+E100 in order. See [glyph bounds](audit/bounds.json) and [the atlas proof](audit/proof.png).

Both Hebrew columns were decoded and compared against 11,124 source entries. All 189,477 original language values survived. Forward and reverse deltas were checked on copies. The staged macOS app launched. Switching between both modes, persistence, dialogue wrapping and reveal still need gameplay verification. Hebrew uses a single regular face. [Download the macOS beta](https://github.com/yhaggai/kitor/releases/download/patch-mutazione-he-v0.1.0-beta.1/mutazione-he-0.1.0-beta.1-osx.zip). Pointed Hebrew was checked at the harbor and on the ferry. Some styled text showed question marks.

## Pronunciation and voices

Readings inferred from spelling, pending audio review.

| English         | Hebrew     | Reference and usage                                                                                                                                                                                                    |
| --------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kai             | קַאי        | She/her, היא, address אַתְּ. Day1 56e0c2b8524b483fb8a4c36c31dba412 identifies her as Nonno's granddaughter. Casual introductions trail off. Fear shortens her speech to direct pleas in 308d4a2741434f40a10ee5a405158a45. |
| Nonno / Grandpa | נוֹנוֹ / סַבָּא | He/him, הוא, address אַתָּה. Day1 c869a8cfd29541d18acba82ade69d2f4 links both labels. Preserve Kai's family address.                                                                                                      |

## Scene review and build 12954907

The catalog uses table and id as a composite key. An unchanged ellipsis is a silent beat. Some identifiers, company names and placeholder text intentionally retain the source.

The original sharedassets1.assets contains dialogue JSON. Follow connected passages to distinguish branches. ChoiceText and KaiSays can differ when somebody interrupts Kai. Phone is a channel and requires scene context.

| Speaker          | Address and voice                                                                                            | Evidence                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Graubert / Graub | He/him, אתה. Teasing sea captain. Calls Kai פֵּרוּרִית יָם. Let him cut her off mid-word.                         | a357c227e487442bafd25dcd5ee61426 and ferry2_graubert_intro |
| Mori             | She/her, את. Her opening letter is tender and urgent. Preserve the short lines and final plea to both women. | bb60f804f7244378a761906e4f36aa56 and ferry1_moris_letter   |
| Karoo            | He/him, אתה. Repetition and measured verse turn to clipped urgency.                                          | fd136c6ef77243c6918973aa923d20b9 and ferry9_karoo_time     |
| Yoké / Yoke      | He/him, אתה. Formal, precise, then warm and reassuring when Kai looks pale.                                  | 713a7c68da914fae8c59e630581ca82c and just_met_karoo        |
| Spike            | He/him, אתה. Musical and informal. Calls Kai קַפְצִיצָה even when worried.                                       | 7c106af350f643c5bb335b94512239dc and Jitterbug lines       |
| Jell-A           | They/them. Avoid assigning a gender. Prefer the name or a gender-neutral construction.                       | ed1ec44d77ac4768b1bee6773af0df41                           |
| Manii            | She/her, היא. Preserve references to her work in the archive.                                                | 50a3add53a8640e0b593820053213aac                           |
| Miu              | She/her, את. Casual and direct, including the swimming directions.                                           | d0727909edf44c8eb21adac546bf9e4b                           |
| Tung             | He/him, אתה. Hesitant opening to his letter.                                                                 | 7803aa608dc54d71afe6a2e558c8a3af                           |
| Bopek            | He/him, אתה. Confirm the author of each part of the joint letters.                                           | ef73fef2e99e401eb5c16078d9c658ea                           |
| Ailin            | She/her, את. Moves between parent jokes and intimate confessions in her letters to Kai.                      | Ailin penpal branches and notification                     |
