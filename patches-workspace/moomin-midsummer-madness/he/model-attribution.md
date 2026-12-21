## Current local catalog

OpenAI Codex GPT-6 (effort unavailable) completed a fresh English-to-pointed-Hebrew draft and contextual proofreading of 4,692 entries. Plain Hebrew was derived by stripping niqqud. The earlier machine-pointed draft is historical. No automatic pointing was used for this retranslation.

Final catalog SHA-256 is `0a0b76cbc413a10b7cb413f3fe8746331f69bbc67a9b058041df8ef1144eab95`.

Local Node 26.15.1 and strict TypeScript checks passed for source English, paths, metadata, markup, placeholders, line breaks, matching base letters and 129 credit identity strings. Reviewed repeated credit roles and glossary spellings. Screened 3,866 explicit speakers and reviewed 123 agreement cases plus exceptions. Revised listener wording at 243, 2345 and 3460 and checked the new wording for Little My at 1120.

All 293 normalized pointed clusters have font mapping and measured width coverage. Offline bidi-js 1.0.3 conversion checked both columns and simulated dialogue wrapping found no overwide lines. No local game installation was available for live Unity rendering, audio confirmation or playthrough. The temporary TypeScript checks did not run the Python build or its test suite. See batch notes for uncertain readings and scene interpretations.

## Historical drafts and reviews

Draft translation: OpenAI Codex CLI, model gpt-6-luna, reasoning effort low, in isolated read-only batches of up to three concurrent calls. All 4,692 player-facing text fields were drafted; 231 valid lines were salvaged from four rich-text batches after a failed batch collector pass, and six rich-text lines were manually repaired after repeated tag loss or U+FFFD output. `catalog.csv` is the editable source of truth. See `manual-recovery.json` for the manual edits. Structural, markup, placeholder and number checks remain in `build.py`.

Niqqud draft: Nakdimon 0.2.1 cached ONNX model at `.tmp/nakdimon.onnx`, executed locally in 64-entry batches without sending dialogue to a service. 4,550 Hebrew-bearing entries received niqqud; 142 non-Hebrew entries were retained unchanged. A reviewed glossary pass reapplies marked canonical names while preserving all Hebrew base letters. Automated checks verify exact base-text preservation, placeholders, rich-text markup, stable paths and game asset startup. The full pointed text was not manually proofread line by line.

Dialogue agreement follow-up (0.1.1): Codex GPT-6 reviewed candidates grouped by scene against the pristine Windows GameDatabase. The review used the shipped `character_card` per line and compared the Russian and German localizations where they disambiguate forms of address. It covered corrections in the prologue, all four chapters, and the epilogue, including forms of address that differ only in niqqud. The catalog was screened for common agreement errors, and flagged passages were read in context. A complete human line-by-line proofread and in-game playthrough remain outstanding.

Character-name revision (2026-11-21): OpenAI Codex, GPT-6 (reasoning effort not exposed), replaced Misabel’s Hebrew name with אומללית / אוּמְלָלִית at the user’s request across all 31 matching catalog entries, both CSV Hebrew columns, reference JSON catalogs and character/pronunciation glossaries. Stable IDs and English source text were preserved. No package rebuild or in-game verification was performed for this editorial revision.

Follow-up for 0.1.3 (2026-11-21): GPT-6 standardized Shmantaf vowelization in 27 entries, preserving consonants and formatting. The literary plural שְׁמַנְטַפִים is attested at https://benyehuda.org/read/21434; singular שְׁמַנְטַף follows the user pronunciation. Misabel uses the user’s latest spelling אומללית / אוּמְלָלִית, superseding the earlier אומללת spelling. All 31 renamed rows are included in rebuilt patch assets. Reviewed readings are enforced in both font and database builds. The font spacing update was inspected using offline TMP atlas previews; no live game was interrupted.

Agreement follow-up for 0.1.3 (2026-11-21): GPT-6 (reasoning effort not exposed) screened all 3,866 explicit-speaker dialogue rows and reviewed flagged first-person, addressee, number and pointed-form cases against adjacent dialogue and the shipped English, Russian and German localizations. It corrected 123 stable dialogue rows in both CSV Hebrew columns and reference catalogs; agreement-review.json records the changes, evidence and limitations. speaker-agreement.json distinguishes 19 character cards, including the male-referenced bush child and female trainer sharing Woodie, and documents the artist’s grammatical convention and Someone’s undisclosed identity. This was a targeted agreement pass; a full literary proofread and live gameplay check remain pending.

Niqqud review (2026-11-27): OpenAI Codex GPT-6 screened the 4,692-row catalog for recurring errors and checked flagged dialogue against its scene and English source. The pass corrected 108 CSV entries and synchronized 103 matching entries in the reference draft. The comparison checked stable IDs, unchanged base text and markup, and availability of newly used pointed glyphs in the existing map. No package rebuild or live renderer verification was performed.

## Current retranslation by batch (zero-based source indices)

The first fresh pointed draft and contextual review by OpenAI Codex (GPT-6, effort unavailable) covered dialogue_prologue_veranda_cutscene_start phrases 0–12. Plain text derived by removing marks. Phrase 2 keeps the listener unspecified per the veranda notes. Node 26.15.1.

GPT-6 (effort unavailable), Node 26.15.1 — drafted and reviewed source.json indices 0–20 inclusive directly with niqqud. Chapter 3 first quest uses the trainer, artist and bush child respectively. Woodie and Angostura readings inferred from spelling. Font map checked offline.

GPT-6 (effort unavailable) drafted and reviewed source indices 21–30, chapter 3 quests 2 and 3. Woodies collectively rendered as יַלְדֵי הַיַּעַר.

GPT-6 (effort unavailable) drafted and reviewed source indices 31–204 inclusive. Character cards follow the glossary. Credit roles translated, company and employee strings copied exactly from current English including whitespace. Hemulen, Woodie, Emma and moray readings are editorial. Source 0–204 plus the 13 veranda start phrases are now covered.

GPT-6 (effort unavailable) drafted and reviewed source 205–256, tank reactions through the attic spider greeting. No listener assigned for the web-cleaning joke. The spider is addressed as Grandpa in jest.

GPT-6 (effort unavailable) drafted and reviewed source indices 257–380. Attic and balcony exchanges checked against speaker cards, emotions and addressees. The repeated Groke curse uses עַד הַגְּרוֹק. The slingshot is רוּגַטְקָה. Tags checked in sequence for indices 0–380.

GPT-6 (effort unavailable) drafted and reviewed source indices 381–561. Balcony, dining room and inventory addressed by speaker and addressee. The crab is addressed formally in masculine singular. The English newline at 549 is retained. Ordered tags and line counts checked through 561.

GPT-6 (effort unavailable) drafted and reviewed source 562–743. The kitchen question at 579 stays listener-neutral. The two breakfast variants retain distinct markup. The bubble hat rhyme at 701 uses בּוּעָה / רְגוּעָה. Checked tag order, newline counts, base letters and offline clusters.

GPT-6 (effort unavailable) drafted and reviewed indices 744–935. The catfish joke at 772 links the Hebrew fish name to feline whiskers. Repeated mirror scenes preserve singular versus plural address. Both refusal line breaks retained. Chapter 1 dialogue complete.

GPT-6 (effort unavailable) drafted and reviewed source 936–1074. Propertius is localized as אֲבִיזָרְיוּס, a misreading of אֲבִיזָרִים in חֲדַר הָאֲבִיזָרִים. Keep this pairing for the reveal, lair, key and journal. The wigs take feminine plural. Retained the source newline at 1063.

GPT-6 (effort unavailable) drafted and reviewed indices 1075–1245 including the forecast minigame, pier and initial prop-room scenes. S’Tage rendered בַּ׳מָה. Source ambiguity at 1086 (empty_fishtank_fishing_rod) repeats the woodpecker noise response from 1089 despite the rod ID. Kept a neutral response about preferring noise to diving. In-game referent pending.

GPT-6 (effort unavailable) drafted and reviewed source 1246–1410, including the ghost trap, Emma’s correction and the weather puzzle. The imagined villain takes masculine forms, the ghost noun takes feminine forms, and Papa addresses Mymble and Snorkmaiden in feminine plural. Both paper boat IDs retained.

GPT-6 (effort unavailable) drafted and reviewed source 1411–1610, through chapter 2 and the first park inventory. Forecast clues match the pier dialogue. The frog takes feminine singular, berries masculine plural. Mameluke rendered מַמְלוּק from spelling. Normalized paper boat terminology in earlier stage descriptions.

GPT-6 (effort unavailable) drafted and reviewed 1611–1829. Woodie roles checked separately. Trainer and Daisy take feminine plural, artist and bush child masculine singular. Keeper warnings at 1622, 1628 and 1644 avoid fixing a listener. At 1725 “conductors” interpreted as ticket inspectors alongside police. Daisy rendered דֵּיְזִי from spelling.

GPT-6 (effort unavailable) drafted and reviewed source 1830–2025. The trainer and Little My receive feminine plural in 1845. The owner is unknown until 1924, with a generic owner noun in 1916 and a neutral direct call in 1923. Five flowers counted in masculine Hebrew. Preserved separate inventory interaction IDs including whitespace variants.

GPT-6 (effort unavailable) drafted and reviewed source 2026–2190. Syrup recipe cues and five-flower clue maintained. Preserved F.F. for the mailbox. Cross-checked the well prediction and policeman joke (2112, 2072), the feminine note to Fillyjonk and both readings of the premiere poster (2150, 2182).

GPT-6 (effort unavailable) drafted and reviewed source 2191–2382. The unseen poet uses first-person and unmarked constructions. All 15 poem choices retain the highlighted colours or flowers. The crow couplet rhymes שחור / לעצור. Preserve כַּלּוֹת הָאַרְיֵה for the play. Toffles rendered טוֹפְלִים from spelling. Edward’s reply at 2371 avoids a gendered listener.

GPT-6 (effort unavailable) drafted and reviewed source 2383–2549. Repeated boat, ring and gemstone interactions share fresh wording. The dragon joke links the children’s game to sleeping Mymble. Little My calls the megaphone a צַעֲקוֹן before borrowing it.

GPT-6 (effort unavailable) drafted and reviewed source 2550–2674. Kept the double meaning of “in your dreams” for the knights. Match 2637 to the poet’s offer with אֶת לִבִּי וְאֶת נִשְׁמָתִי.

GPT-6 (effort unavailable) drafted and reviewed source 2675–2815. Moomintroll names the device נַשְׁפוֹן at 2812, echoed by Little My at 2705. Edward mistakes her for a biting pest before hearing her through the megaphone.

GPT-6 (effort unavailable) drafted and reviewed source 2816–2970. Matched the portrait clues, the proposal at 2902 and its quotation at 2637. At 2930 “groken” may be a typo or a Groke pun. Kept the broken ring explicit and added the Groke as an exclamation.

GPT-6 (effort unavailable) drafted and reviewed source 2971–3124. Used מַיְיבֶּל־יָם for the mermaid pun. Emma’s correction at 3094 distinguishes חֲדַר הָאֲבִיזָרִים from הַמְּאוּרָה שֶׁל אֲבִיזָרְיוּס. Preserved the lost voice and hanging jokes.

GPT-6 (effort unavailable) drafted and reviewed source 3125–3284. Matched the sewing basket clue to the spider and the bark boat to the opening. Used neutral listener phrasing for unresolved stage interactions at 3200–3231. The moray is feminine throughout the dining room.

GPT-6 (effort unavailable) drafted and reviewed source 3285–3419. Used בַּיִת לַצִּפּוֹר for the search and שְׁעוֹן קוּקִיָּה for the reveal. The officer addresses one apparent chief at 3354, while Snorkmaiden addresses both disguised children at 3418.

GPT-6 (effort unavailable) drafted and reviewed source 3420–3554. Both performances rhyme זנב / עכשיו, then שמחים / פורחים in the longer version. Preserved two children portraying one chief at 3489 and 3532. At 3435 the listener is unspecified, so the Hebrew expresses regret without a gendered endearment.

GPT-6 (effort unavailable) drafted and reviewed source 3555–3747. Matched the nest, dry sticks and stove cues and preserved the bird’s feminine speech. Editorial transliterations from the English, absent from the local glossary, are גַּפְסִי (3622) and נִיבְּלִינְגִים (3633).

GPT-6 (effort unavailable) drafted and reviewed source 3748–3913. Kept the bird feminine and the nestlings plural. Used צְמִיד הַקַּרְסוֹל and then צָמִיד for the anklet. Preserved trailing blank lines at 3785, 3789 and 3895.

GPT-6 (effort unavailable) drafted and reviewed 3914–3996 and 4010–4070. Rechecked the previously translated 3997–4009 against prologue-veranda-addressees.md, counted once. Used a neutral protest for 3999 and masculine singular when Mymble asks Moomintroll to take the bowl. Matched the test scene to the flood dialogue while retaining its distinct tags.

GPT-6 (effort unavailable) reviewed inventory 4071–4187 and journal 4188–4373. Preserved TEMP_Item at 4097, 4098 and 4118. Used the item ID and journal 4215 to resolve “Captains list” at 4090 as a captain’s hat. Read “Colar” at 4142 as שַׁרְשֶׁרֶת based on the chapter 2 inventory response at 1055, pickup at 1509 and journal at 4221. No separate necklace item exists. The item sprite remains unverified. Kept the dialogue nickname נַשְׁפוֹן for Trumppump. Matched 3137 to the singular bubble hat elsewhere.

GPT-6 (effort unavailable) drafted and reviewed 4374–4691. Copied personal and company names, trailing spaces and FMOD attribution from source, translated headings, humorous comments and roles. English-slot display label is עִבְרִית. Preserved <Eng> and placeholder. Reviewed long bubbles at 805, 816, 3227–3230 and 4027. Full source and metadata check, authored marks, ordered markup, digits including the documented 2D exception, and static dialogue widths checked locally. No bundle or renderer verification implied.
