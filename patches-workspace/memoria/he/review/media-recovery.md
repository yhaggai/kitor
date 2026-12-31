# Movie recovery

The first build used the recovered early catalog. The second restored seven later editorial changes in both resolutions, covering the mask, the garden visitor and the princess. The catalog contains 182 ASS lines. The opening art table adds 22 captions over the existing credits and title. Inspected original frames for 006/007 and 034/035, including the backgrounds credit at 57 seconds. The original role text remains in the image. These checks do not establish the appearance of the Hebrew in the game.

Run npm ci and npm run typecheck. Run node media.ts with the verified game videos directory, an unused private output directory and translation-catalog.csv as the three arguments. The builder compares original stream metadata, encoded audio and video stream hashes and existing ASS tracks, then reads back Hebrew text. Generated movies stay outside version control.

Run node --test verify-movies.test.ts with MEMORIA_MOVIES pointing to the current output. For the negative test MEMORIA_MOVIES_41 points to the earlier build from catalog commit 271d3a45. All three checks passed locally, including cue timing checks against the original English timestamps and the opening art table. Live language selection, visibility, position and playback still need verification.
