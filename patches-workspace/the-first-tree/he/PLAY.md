# The First Tree in Hebrew for macOS

Requires the installed Steam macOS build 4680982 (555150), and Node.js 26.15.0. Extract the archive. Open Terminal in the extracted TreeHebrew folder and run `node install.ts`. For a custom Steam library, pass the path to TheFirstTree.app as the first argument. The installer verifies the original assemblies and creates a separate The First Tree Hebrew.app one directory above TreeHebrew. No npm install is needed.

Open the new app. Press F8 (Fn+F8 on some Macs) to toggle Hebrew over the original Steam language. Use English in Steam for UI translation. Turn on subtitles under Options (אֶפְשָׁרוּיוֹת → כְּתוּבִיּוֹת). Audio remains English. Launching outside Steam may leave Steam features unavailable. The app uses the original game’s saves and preferences. The language choice is saved under Kitor.Tree.Hebrew.

For rollback, quit the Hebrew copy and launch the untouched original from Steam. Move the separate Hebrew app and extracted installer folder to Trash to remove them. Do not delete your save folder.
