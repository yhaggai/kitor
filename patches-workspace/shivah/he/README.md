# The Shivah (השבעה)

Steam app 252370, build 25476221, AGS 3.6.1.35. Windows depot 252371
manifest 5476786838798098765 contains the same CLIB v30 archive inside
Shivah.exe as macOS depot 252372 manifest 769425048344350808 in
Shivah.app/Contents/Resources/ac2game.dat. Both have identical acsetup.cfg.
The original hashes in patch.json restrict installation to these inputs.

[Catalog 97](../../../patches-metadata/097_the_shivah.json) credits ניב באר,
גל שמש and צביקה הרמתי. Extract only Hebrew.tra with 7-Zip from the
referenced Shivah-Heb.exe. Never run the GOG executable delta on Steam.
The unchanged dictionary uses game ID 1149729797, ASCII mode, bytes
224–250 and native AGS RTL. translations.json is a generated logical-order
inventory by original ordinal. The supplied unpointed text is unchanged.

## Build from the repository root

Use Node 22.18+ and Bun. Set SHIVAH_MAC to the original Resources directory
and SHIVAH_WIN to the original Windows depot directory, both absolute paths.

```sh
dir=patches-workspace/shivah/he
(cd "$dir" && npm ci && npm run typecheck)
node "$dir/package.ts" /path/to/Hebrew.tra "$SHIVAH_MAC" "$SHIVAH_WIN"
bun kitor/tools/build_patch_packages.ts --output dist/patches "$dir/patch.json"
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches "$dir/patch.json"
export SHIVAH_MAC SHIVAH_WIN
cargo test --release --locked --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test shivah
```

The checked-in payload is sufficient to package. Kitor reconstructs the
archive from original ranges, redirecting TTF slots 3 and 7–12 to remapped
Noto Sans Hebrew (SIL OFL, from sq6/he/fonts). The engine keeps its existing
point sizes. The patch appends [language] translation=Hebrew to the settings.
Uninstall restores the two originals and removes Hebrew.tra and the license.

## Opening card

Room 16 uses sprites 482 and 483 for the question and reply. Edit the
logical-order, pointed text in opening.ts. The original two-colour palette
loses vowel dots and merges others into letter strokes at this resolution.
Only the bitmap renderer strips the marks. RTL marks anchor punctuation
before Canvas draws each line. The engine fades both images as before.
The lifecycle test checks the rendered pixel hashes in both installed files.

Moishe is the Yiddish form of משה (מֹשֶׁה), inferred from the written joke.
The narrator introduces a male visitor and Rabbi Moishe. The visitor asks
a straightforward question and the rabbi replies with a deadpan question.
No audio pronunciation was verified.

## Verification

The harness checked detection, selective backup, save preservation and
byte-for-byte restoration on disposable copies of both depots on macOS.
With the environment variables omitted only fixture detection runs.
On Apple Silicon a staged app showed Hebrew menu buttons and opening
narration, plus both halves of the opening joke. The engine warns about
the untouched agsfnt6.wfn. The offline font sheet covers all 27 letter
forms, including final forms. The shared face does not preserve all original
style differences. Later scenes, save/load, native Windows play and the
end-to-end managed download remain unverified. Release and banner URLs
are planned destinations pending publication.

## Font and artwork update

Release revision 2 adds an original unpointed Hebrew pixel face in font slots
3 and 7–12. It uses OFL Latin outlines with the original metrics. The title,
Ravnet banner, map labels, business cards, signs and selected clue graphics
are localized while email addresses and the JDM clue retain their input
strings. The short Ravnet login label clears its field and places the colon
on the right as requested.

Staged macOS AGS checks covered the Hebrew title, the five title buttons,
one wrapped opening subtitle, and the Ravnet login. The menu uses 10-point
slot 8 in 80-pixel controls. Run menu-fit.ts with the clean archive, the
reconstructed archive and the new Hebrew.tra to check the five button widths.
Run font-review.ts with the clean, previous and reconstructed archives to
rebuild the comparison and all seven contact sheets. The package preserves
the original game files on rollback. Native Windows gameplay, save/load and
a full playthrough remain outside the observed verification.
