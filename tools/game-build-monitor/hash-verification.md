# Supported builds recovered from original files

On 2026-11-16, the original SHA-256 values from the patch plans below matched the installed files or retained original backups. For the cached Steam depots, each verified original also matched the depot file's path, size, and SHA-1. Where a file was already patched, the SHA-256 and depot checks used the retained original. These checks establish the patch's source-file baseline.

| Patch | Store and platform | Build evidence | SHA-256 matches |
| --- | --- | --- | --- |
| [UNDERTALE](../../patches-workspace/undertale/he/patch.json) | Steam macOS | App 391540, cached depot 391542 manifest `1593483711954100372`. Verified the backed-up `game.ios`. | 1 of 1 |
| [Space Quest I (EGA)](../../patches-workspace/sq1/he/patch.json) | Steam Windows and macOS | App 10110, cached depot 10111 manifest `6725209980292758062`. Verified the `2016_SpaceQuestCollection/sq1` data against both platform plans, which expect the same originals. | 9 of 9 per plan |
| [Day of the Tentacle Remastered](../../patches-workspace/day-of-the-tentacle-remastered/he/patch.osx.candidate.json) | Steam macOS | App 388210, cached depot 388214 manifest `2376453229416774441`. Verified the original archive and the other guarded files from the installation and backups. | 5 of 5 |
| [Jenny LeClue](../../patches-workspace/jenny-leclue/he/patch.json) | Steam macOS | Steam's content log records build 24043907 and depot 319872 manifest `8849404721773343611` committed to the same Steam install the patch journal references. Verified the originals from that journal. | 4 of 4 |
| [Disco Elysium](../../patches-workspace/disco-elysium/he/patch.json) | Steam macOS | App 632470, cached depot 632473 manifest `3514503533443935223`. Verified the five guarded files in the local Steam installation. | 5 of 5 |
| [The Secret of Monkey Island Special Edition native patch](../../patches-workspace/monkey-se-native/he/patch.windows.candidate.json) | GOG Windows | The installation's `goggame-1207666253.info` records product 1207666253 and build `50953075782223848`. Verified all four guarded files in that installation. | 4 of 4 |

## Owlboy Steam build 26574659

On 2026-11-17, the clean Windows and macOS depot files were checked against their Steam SHA-1 hashes before comparison against the patch's SHA-256 requirements.

- macOS depot 115805, manifest `409618040785163464`. All 17 original hashes matched the bundled `steam-138-4809/patch.zip` that Kitor selects on macOS.
- Windows depot 115801, manifest `4002365934342145975`. Seven of the 17 original hashes differed from release `0.2.0-beta.2-kitor2-download1`. The registry records this mismatch for that exact manifest and patch version. The supported Windows manifest remains unrecorded.

## 2026-11-17 audit

| Patch | Store and platform | Build evidence | Original hashes matched |
| --- | --- | --- | --- |
| Space Quest I (EGA) | GOG Windows | Build `59441489525262901`. The original DOS data from the verified Steam depot passed the patch SHA-256 checks and had the same MD5 hashes as the GOG manifest. | 9 of 9 |
| Space Quest II | Steam Windows and macOS via ScummVM | App 10110, build `1302634`, depot 10111 manifest `6725209980292758062`. A fresh Steam download of `2016_SpaceQuestCollection/sq2` matched the original MD5 checks in the published package. Both platform plans share these inputs. | 9 of 9 per plan |
| Space Quest II | GOG Windows | Build `59441499654619266`. Its public file manifest matched the original MD5 checks in the published package. | 9 of 9 |
| Monkey Island 2 Special Edition (native) | Steam Windows and GOG Windows | The retained original `monkey2.pak` matched the patch SHA-256, the Steam depot 32461 manifest `7019039573050115999` SHA-1, and the GOG build `15751` manifest MD5. | 1 of 1 |
| Owlboy | Steam macOS | Build `26574659`, depot 115805 manifest `409618040785163464`. All 17 clean originals matched Steam SHA-1 and the SHA-256 values in the bundled macOS package that Kitor selects for `138-4809`. | 17 of 17 |

Police Quest I (EGA), Steam build `1306244`, depot 494741 manifest `427993029009177791`, failed the published patch's original MD5 checks for `VOL.0` and `LOGDIR`. Five other guarded inputs matched. Owlboy Windows build `26574659` failed seven of 17 original SHA-256 checks.

On 2026-11-18, the English Windows 1.4.0 offline installer was downloaded through the existing Kitor GOG connection. Its extracted receipt identifies product 1207667183, build `50773165089695575`. All 19 guarded original files, including `GrimFandango.exe`, `DATA000.LAB`, and 17 font files, matched the patch SHA-256 values and the same build's public GOG MD5 or chunk MD5 hashes. The selective extraction also passed the installer's integrity checks. This establishes the original-file baseline. Native Windows gameplay was not run during this audit.

For patches that only install replacement files and record no original fingerprints, the first baseline needs source fingerprints tied to an earlier verified run, or an install and in-game smoke test against an identified store build. Space Quest I VGA, III and V still need that evidence. After that test, record the hashes of the game resources the patch depends on for future manifest comparisons. Rows with no public build require an identified offline installer or store installation before they can be verified. The retained GOG originals for native Monkey Island 1 already support its GOG baseline, but Steam denied access to its depot manifest during this audit.

Space Quest IV's Steam CD data in depot 10111, manifest `6725209980292758062` (build `1302634`), matched all 30 SHA-256 checks in Kitor's Steam import list. This includes `RESOURCE.MAP` and `RESOURCE.000`, the two original inputs read by the Hebrew patch builder. Windows and macOS use the same DOS CD files through ScummVM. The patch notes document earlier in-game verification of this edition. This audit checked the source files.

Silver Pines Steam Windows build `26489514` (2026-11-06), depot 2333001 manifest `7642143874526224503`, failed both original SHA-256 checks in the published Hebrew patch `0.1.1-download1`. The clean `sharedassets0.assets` and English localization bundle both matched the SHA-1 in Steam's manifest. The supported older manifest has yet to be identified.

## 2026-11-21 Moomin alert baseline

Moomin: Midsummer Madness Steam Windows patch `0.1.1`, build `26355427`, uses depot `4463521`, manifest `5209053138090660751`. All five original files in `patch.windows.candidate.json` matched their recorded SHA-256 and the cached depot manifest SHA-1. The originals are retained in Steam’s `steamapps/content/app_4463520/depot_4463521` download. Comparing this verified manifest with current manifest `6372969767257979387` (build `26803369`) identifies changes to the database bundle, `catalog.bin`, and `Assembly-CSharp.dll`. This is a source-file comparison, not a gameplay compatibility check.
