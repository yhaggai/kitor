# Runaway Hebrew renderer for macOS and Windows

Based on ScummVM 3afde3e269f (December 22, 2026). The renderer uses native macOS CoreText with Arial Bold at 20 pixels and the game's 28-pixel line height. The original game's English font remains active for lines without Hebrew. The separate menu and caption drawing paths both use the CoreText line renderer when a Hebrew character is present.

Apply renderer.patch and then picker.patch to a clean source checkout of that revision using patch -p1 for each, copy both hebrew_render.h and hebrew_win32.cpp into engines/hollywood/runaway/runaway1/, and configure on macOS with the following command.

    ./configure --disable-all-engines --enable-engine=hollywood --disable-debug --with-sdl-prefix=/opt/homebrew/opt/sdl2 --disable-flac --disable-mad --disable-vorbis --disable-theoradec --disable-freetype2

Append LIBS += -framework CoreText -framework CoreGraphics to config.mk, then make -j8.

Tested in the first playable hospital scene and options screen. The first compiled prototype correctly displayed טְעִינָה, שְׁמִירָה, יְצִיאָה and כְּתוּבִיּוֹת. The subsequent build adds measured widths, word wrapping and Hebrew dialogue rendering, with a fix for the residual shortcut squares. The separate English menu remains available with the original ScummVM data archive.

## ID-based build

The renderer uses stage and record IDs. See the Steam language selector below for current launch behavior.

To regenerate the overlay with Node 24.10.0 run `node build.ts local/Runaway.app/Contents/Resources/hollywood.dat local/he`. The builder reads the three editable CSVs, checks their source IDs and text, then adds runaway/he.dat to a staged copy and checks the English member and Hebrew payload before replacing the overlay.

The current renderer.patch includes chapter artwork substitution and right-side Hebrew choice bullets. Use the current hebrew_render.h with it. The ID-based build has since been verified in the opening and chapter 2. See ../RENDERING.md for diagnostic evidence. Test-only patches are separate and must not be included in the playable build.

## Current Steam language selector

Apply picker.patch after renderer.patch and rebuild hollywood.dat with the current catalog. The Steam version uses the previously disabled video definition row for text language. Its English resource language stays fixed so the dub and data selection remain unchanged. The overlay adds menu.textLanguage and menu.hebrew. The launcher supplies the overlay in both modes and remembers the Options choice via runaway_hebrew in the profile. The original data archive remains available in the app. For rollback, local/BeforePicker.app and local/pre-picker.command preserve the earlier app and launcher.

## Original macOS build verification before Windows support

Extracted the full source archive for 3afde3e269f into a new directory. Applied both patches with `patch -p1 -F0` in the order above, then copied only hebrew_render.h. All 23 patch file entries applied without offsets or fuzz. The 627 Hollywood C++ source and header files in the patched extraction matched the development tree. That development tree additionally held two diagnostic headers. Neither was needed in the clean build. The configure command above and make -j8 completed, and the clean executable reported ScummVM 2026.4.1git with SDL 2.32.10 on macOS. Neither it nor the installed app contained the instrumentation strings checked for the choice, timing, picker and film tests. This verifies the source build and version command. The installed app remained in place for play.

| Input           | SHA-256                                                          |
| --------------- | ---------------------------------------------------------------- |
| Source archive  | 23816b5850d1cc6637981a41e1e93dc95fec034dd5639b0837ba848ed303840e |
| renderer.patch  | 4c6f1f8240ffae3df59da9fa90e68f5576c662a7c7166312d9afe27b649e9442 |
| picker.patch    | 6b7e68597b69fc774c4ff751bbc73998c4f0f8b9f0ee779dbf50f1099ddae449 |
| hebrew_render.h | 75f817e0a97d9bc6827ea70ba282cea27bcad0687b1e3b79afe434e89483c31f |

## Windows x64

The Windows backend shapes right-to-left text and niqqud with Uniscribe. It uses the same shaped run for width measurement and GDI rasterization. Copy both renderer files as above on either platform.

The macOS cross-build used LLVM-MinGW 20261215, SDL2 2.32.10 and static zlib 1.3.2. Set SDL_PREFIX and ZLIB_PREFIX to their Windows target prefixes and put the toolchain on PATH.

    CC=x86_64-w64-mingw32-clang CXX=x86_64-w64-mingw32-clang++ ./configure --host=x86_64-w64-mingw32 --disable-all-engines --enable-engine=hollywood --disable-debug --with-sdl-prefix="$SDL_PREFIX" --with-zlib-prefix="$ZLIB_PREFIX" --disable-flac --disable-mad --disable-vorbis --disable-theoradec --disable-freetype2 --disable-libcurl
    echo 'LIBS += -lusp10 -lgdi32' >> config.mk
    make -j8

For this cross-build llvm-rc rejected the hyphenated gui-icons.dat identifier. Omit that line in dists/scummvm.rc and supply gui/themes/gui-icons.dat alongside the executable. If macOS make generates a literal leading `-n` line in dists/scummvm_rc_engine_data*.rh, remove that line before retrying the resource step. Move stale dists/.deps/scummvm.d outside the build tree before retrying. Include the matching x64 SDL2.dll for playback.

The resulting PE32+ binary imports ScriptStringAnalyse, ScriptStringOut, ScriptString_pSize and ScriptStringFree. Native Windows playback and visual checks remain pending.
