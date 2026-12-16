#!/bin/zsh
set -eu
root="${0:A:h}/local-play"
case "${1:-pointed}" in
  pointed) edition=Hebrew ;;
  plain) edition=HebrewPlain ;;
  *) print -u2 "Use pointed or plain"; exit 2 ;;
esac
if [[ ! -d "$root/current/$edition.app" ]]; then
  print -u2 "Run npm run prepare:play in the Hebrew workspace first."
  exit 1
fi
cd "$root/current/$edition.app/Contents/Resources"
[[ ! -L "$root/saves" ]] || exit 1
mkdir -p -m 700 "$root/saves"
exec ../MacOS/AGS --windowed --localuserconf --user-data-dir "$root/saves" --translation "$edition"
