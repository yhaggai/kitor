# Windows resource-only verification

Tested PR revision `03532f5f` on Windows using the owned Steam app 7210, depot 7213, manifest 4586120946186974236.

## Results

| Check                                            | Unpointed                    | Pointed sample               |
| ------------------------------------------------ | ---------------------------- | ---------------------------- |
| Input delta SHA-256 and decoded output SHA-256   | Pass                         | Pass                         |
| Stock `Runaway.exe`                              | Application error at startup | Application error at startup |
| Official 64-bit ScummVM daily detection          | Failed with `0xC0000374`     | Failed with `0xC0000374`     |
| Official 32-bit ScummVM daily detection          | Pass                         | Pass                         |
| Official 32-bit ScummVM game initialization      | Pass                         | Pass                         |
| Stock Steam resource restoration                 | Pass                         | Pass                         |
| On-screen RTL, wrapping and subtitle readability | Unverified                   | Unverified                   |

The stock executable also showed `Application error` with both original resources, before applying either delta. Steam was running and the game was installed from the entitled account. This baseline error prevents attributing the native launch failure to the patch.

The official 64-bit ScummVM daily from build `848ccca9` failed even for baseline detection and version queries with exit code `-1073740940` (`0xC0000374`). The pinned 64-bit daily `3afde3e2` also failed on the version query. The official 32-bit daily `2026.4.1git38121-g848ccca952a` (December 23, 2026, SDL 2.32.10) worked. It detected the original and both modified copies as `hollywood:runaway`, reporting `Runaway: A Road Adventure (GOG/Windows/English)`. This is the detector label for the Steam data.

The 32-bit build reached the Hollywood engine's game initialization with both variants in a disposable copy of the owned installation. The test used a separate profile with the experimental-game advisory disabled and subtitles enabled. The Windows computer-use helper repeatedly timed out while opening the game window, so in-game text, choices, inventory, and subtitle timing could not be visually verified. Game screenshots have not been captured.

## Resource-level inspection

Decoded the actual patched dialogue records against the original resource. The unpointed variant changed 5,592 records, of which 481 contain an inserted line break. The pointed sample changed one record, `stage202-large.643`.

Local bitmap previews reconstructed the patched caption-font pixels and visual-order records directly from both decoded resources. The previews show Brian's opening introduction and Gina's plea in readable right-to-left order, with the punctuation at the expected left-hand end of these sentences. A long unpointed example contains two lines. The pointed sample displays the expected Hebrew consonants and precomposed niqqud, although the vowel marks are small at the original font resolution. These isolated bitmap previews do not establish the positioning, clipping, wrapping or readability of subtitles in the running game.

The sample continues to use uppercase glyph slots, which may corrupt unrelated English uppercase text. The unpointed variant leaves menu labels and static chapter artwork in English. The pointed proof changes a single subtitle and cannot provide a full pointed translation.

## Restoration

Both patched files were staged outside the Steam directory and checked against the manifest before installation. After each variant, the original resource files were restored from verified backups. Final SHA-256 checks on the installed game matched the original manifest:

| File                    | SHA-256                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `Runaway.exe`           | `097cc177f49d75ba46e249e77a857fc5670ad0e8ac25ffdfef69a0c5f6dcd134` |
| `Resource/Resource.000` | `75faf209b26388dde04090ec5063b60836789f410d2436f881192f4799fd4e75` |
| `Resource/RESOURCE.003` | `5738084d1d6626bcb575ad0bcff5e8ead9d981490497944dde86891a907b3b1b` |

The original executable was never replaced. The decoded full resources, local logs, and resource-level previews were kept on the testing machine.

## Final unpointed package retest

The unpointed resource-only package `runaway-he-0.1.0-resource-beta.1.zip` was built locally from the two verified deltas. It contains only `patch.json`, those deltas, and the existing shared Windows xdelta3 decoder. The universal archive declares Windows and macOS plans for the same owned Windows data. Its SHA-256 is `ad8f8f73fcea68a2211a995d25b0566247a109644f6ee1e5d55e91d665f49542` (806,124 bytes).

- A Windows rebuild using Node 24.10.0 and FriBidi 1.0.18 wrote all 5,592 entries with no skips. Both generated resources matched the package's installed SHA-256 values exactly.
- The owned-game Windows lifecycle validator passed, verifying both original fingerprints, two selective backups, correct installed output, uninstall, and unrelated file preservation. The dedicated Runaway detection regression also passed with both original and patched resources.
- The original Windows Steam launch was retried through the running client. Direct `Runaway.exe` continued to show `Application error` on the unmodified installation, including with process-only Windows XP and 16-bit color compatibility options. Applying the final package to the installed Steam data gave the same error.
- Official 32-bit ScummVM `2026.4.1git38121-g848ccca952a` detected the final patched Steam installation, opened the Runaway window, and initialized the Hollywood engine using the expected three resource signatures. Subtitles were enabled. On-screen text and later gameplay are still awaiting visual verification.
- After the final package test, the original two resource files and executable were checked again and matched the original manifest byte for byte.

The packaged translation is unpointed only. The pointed sample is historical evidence and is excluded from the archive. The local validator ran on Windows; a native macOS package lifecycle round-trip remains pending.

The existing package and hydration test suite passed six of seven tests locally. The remaining generic test could not create a temporary symbolic link because the Windows account returned `EPERM`; the same failure occurred outside the sandbox. The Runaway-specific package build and lifecycle regression both passed.
