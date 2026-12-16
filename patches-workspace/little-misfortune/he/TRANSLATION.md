# Hebrew translation progress

The Steam macOS build 4197939 contains 3,157 Speech Manager entries. Extract the unchanged English text and row context to a local file with:

```sh
node patches-workspace/little-misfortune/he/extract-source.ts \
  "/path/to/Little Misfortune.app/Contents/Resources/Data/resources.assets" \
  output/little-misfortune/source.en.json
```

`translation.he.tsv` holds the authored Hebrew in logical order by original line ID. The first pass covers all 43 main-menu entries, 6 introduction entries, 76 bedroom entries, 44 fort entries, 41 hallway entries, 29 kitchen entries, and 55 backyard entries, including choice branches and preserved control-only lines. The TSV uses literal `\r` for original carriage returns. It uses directly authored niqqud. The editing agent was GPT-6 via Codex. The reasoning effort was unavailable. Proper-name readings in `pronunciation.json` await audio review where indicated.

Pass the extracted JSON as the optional third command-line argument after the atlas output directory when running the atlas builder. The builder encodes pointed graphemes and right-to-left visual order for the prototype TMP renderer. The staged assembly assigns the translated line IDs to the Hebrew slot and retains English for untranslated IDs. Control-only entries retain the original engine text. The initial marker implementation was superseded by the cluster-aware reveal described in RENDERING.md.

The staged app was launched with the 239-entry build and registered and selected Hebrew. A separate 294-entry app bundle was staged through the backyard. Its payload was checked against the generated atlas and text tables. Visual verification in the running scene is still pending. The opening atlas contact sheet was reviewed offline. It shows 27 letter forms and 194 pointed clusters, plus the maqaf. It does not verify styled faces or glyph positioning in the game.

The next pass covers all 84 puppy scene entries and all 66 lakeshore entries, including both puppy branches and the fortune-cookie exchange. The user reported switching the session to Astra 6.3 before this draft. The active model variant and reasoning effort were unavailable to the agent. The 444-entry app bundle includes this pass and has not been visually checked in these scenes.

The gpt-6.3-astra pass covers source positions 445–590 (one-based), from Digsite through BridgeHouse. Reasoning effort was unavailable. The choices in 2698, 940, 2704, 1522 and 2708 distinguish telling George from keeping quiet.

The same pass reused 268 matching rows by exact source, owner and text type or verbatim variable token. Each occurrence keeps its own line ID. These matches still need scene review.

The gpt-6.3-astra continuation drafted 323 additional rows across CaveForest, FairyCave, TheClub, TheSewer, Vasbymora and BeforePark. Previously matched entries retain their own IDs. The draft reaches the park entrance.

The next gpt-6.3-astra pass covers 316 further entries from FolketsPark through Nest, including the three player questions, grave inscriptions, and the first runestone. The 1,497-entry draft includes previously matched lines from later scenes.

The gpt-6.3-astra continuation completed TSV data rows 1,498–3,157. Rows 1,498–1,614 finish the street scenes, followed by WaitForBus through the final controller prompts, credits and references. Reasoning effort was unavailable. Earlier pass attribution above is unchanged.

Both Steam depots produced identical 3,157-row English inventories. The 3,093 Hebrew rows contain authored niqqud. All 64 variable-only references remain in the native path. Line 3878 retains both carriage returns. The source has no inline rich-text tags. Preserve the Japanese question phonetically in 2289, 4249, 4281 and 4265 so the later request for its meaning still works. The closing deal and glitter exchanges echo 4373 and 767. The unpointed option removes marks from the same glyphs without rewriting words, changing punctuation or adding matres lectionis.

Scope is the Speech Manager inventory. Baked artwork, audio and strings outside the table have no coverage guarantee. Audio pronunciation review, scene-by-scene playthrough and review of the matched repetitions remain pending.
