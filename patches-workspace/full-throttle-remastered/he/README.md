# Full Throttle Remastered Hebrew patch

Kitor supports a local, reversible Hebrew patch for Windows Steam build 5061015. The executable fingerprint and archive signature select the native build. The patch adds loose overrides and leaves the game archive intact.

Put the verified ZIP identified in provenance.json in %LOCALAPPDATA%/Kitor/local-patches. Kitor always recognizes the supported Windows install and launches it natively. It offers patch installation when the archive digest matches. A Windows debug build can also use KITOR_FULL_THROTTLE_PREVIEW for a local review archive. The English text-language slot is used by the native renderer, and subtitles must be enabled.

The TypeScript build tooling takes the Windows Steam archive, the original Hebrew Adventure patch, and the matching Hebrew revision B ft.la1. The local translation workspace supplies speech.he.csv, speech-overrides.he.csv, ui.he.csv, and object-labels.he.csv beside the build scripts. These catalogs and the built ZIP are separately held local inputs. Install dependencies with bun install, then run:

    bun build-windows-patch.ts FULL.DATA CLASSIC_PATCH CLASSIC_HEBREW.LA1 OUTPUT --bzip2 PATH_TO_BZIP2

Steam checks covered the opening cinematic, developer commentary, a gameplay warning, the Load menu, and the Bonus screens. The newer aircraft-panel text is packaged locally and awaits an in-game panel check. The English and Hebrew covers, Hebrew banner, and three Hebrew screenshots are hosted on Kitor’s Cloudflare asset service.
