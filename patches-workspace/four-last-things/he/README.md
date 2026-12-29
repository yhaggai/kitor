## Kitor integration

The Windows Steam candidate uses the standard Kitor lifecycle and a single pinned BSDIFF change. Kitor records its backup and removes the 25 created files on uninstall. The generated release inputs are hosted on Cloudflare. Build from the repository root with `KITOR_PACKAGE_GAMES=four-last-things bun kitor/tools/validate_game_packages.ts` in a POSIX shell. To regenerate the plan from the standalone release run `python kitor_plan.py path/to/payload.zip` and register the resulting payload with Kitor's input tool. The following instructions are only for the separate standalone ZIP.

# Four Last Things • Hebrew for Windows

For a local copy of Steam build 26276780. Keep this folder together. Close the game and extract the ZIP before running these commands in PowerShell from the extracted folder. Adjust the game location if needed.

```powershell
python -m pip install bsdiff4
python install.py install "C:\SteamLibrary\steamapps\common\Four Last Things"
```

Choose English (language 1) for Hebrew. This patch uses the English translation slot in Four Last Things. The selector may still say English. Other languages retain their original text. Audio is unchanged. The installer checks the original assembly and keeps Managed/Assembly-CSharp.four-original for rollback. Remove the patch before a Steam update or file verification.

```powershell
python install.py remove "C:\SteamLibrary\steamapps\common\Four Last Things"
```

If files changed, the installer stops. Keep the backup. Never restore an older assembly over a newer game build. The artwork includes game imagery and is intended for personal use with this copy. Kitor Four derives from David Libre Bold under the bundled SIL Open Font License.

## Developer notes

Source IDs, speakers and scene context are in source.json. Edit logical pointed text in catalog.csv. See NOTES.md and visual-assets/README.md for coverage. In the Kitor workspace copy the unmodified game to dist/four-stage. Build visual-assets/build.ps1 then stage.ps1. Use Python 3.11 with fontTools, uharfbuzz and Pillow in dist/four-tools, .NET SDK 9.0.320 and Mono.Cecil 0.11.6 at the paths in stage.ps1. Use package.py with the pristine game directory and bsdiff4 to generate the ZIP. Probe builds run automated scene checks, change language temporarily, share local game preferences and quit on their own. Never package a probe.
