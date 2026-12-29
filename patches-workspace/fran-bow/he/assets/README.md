# Fran Bow reading layers

The Windows Unity build exposes 93 sprite translation records. These include menu and inventory controls, chapter titles, signs, letters, charts, recipes, riddles, and the 20 illustrated spreads in León’s journal. The count refers to this translation table. Decorative lettering in unrelated scene art may still be visible.

From the Hebrew patch directory with dependencies installed, run the following with Node 24.

```powershell
node assets/inventory.mts "C:\path\to\Fran Bow_Data" > build/inventory.json
node assets/build.mts
```

The first command requires an existing build directory. It reads Unity v22 object tables and follows each English sprite pointer. Compare its JSON to assets/index.json before updating the patch for a different game build. The second command is included in staging. It checks inventory coverage, rejects missing glyphs and emits layout metrics in build/asset-layout.json.

Edit all Hebrew in labels.json in logical order with full niqqud. Each block is an array containing left, top, width, height, maximum font size, text, ink color, optional paper color, rotation in degrees, and alignment. Dimensions refer to the original sprite rectangle in pixels. HarfBuzz handles Hebrew positioning with David Libre Bold. Numeric groups including dotted dates retain their order.

Only the rendered text uses selective niqqud. In display.json, keep lists the exact pointed forms to retain for names, transliterations and difficult readings. keepIn limits a reading to a specific sprite key and zero-based block, distinguishing Fran’s surname from the ordinary pronoun and protecting the incantation. spell supplies full unpointed spelling where removing vowel marks alone would lose a necessary letter. The build rejects unpointed Hebrew words in the master except letter abbreviations, unused rules and changes to consonants other than yod and vav. Review display spelling when editing the master.

60 sprites replace isolated text. Another 33 use a transparent child layer with local paper backgrounds to cover English prose on illustrated originals. The runtime reuses the original pivot and scale. It disables reading layers when switching away from Hebrew. No game textures are rewritten. Uninstall with the containing patch.

Preserve the circled letter and numeric matrix on the nurse’s note, fictional glyphs and Latin pronunciation guide on journal spread 14, handwritten signatures and logos. They are intentional. Mixed illustrations need checking in context, particularly while switching pages and while scene elements fade.
