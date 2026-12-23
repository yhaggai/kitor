#!/bin/zsh
set -eu
cd "${0:A:h}"
game="$HOME/Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/steamapps/content/app_7210/depot_7213"
app="$PWD/local/Runaway.app/Contents"
profile="${RUNAWAY_PROFILE:-$PWD/local}"
ini="$profile/runaway.ini"
data="$PWD/local/he"
preference=""
ini_input=/dev/null
[[ ! -f "$ini" ]] || ini_input="$ini"
case ${1:-auto} in
    auto) ;;
    he) preference=true ;;
    en) preference=false ;;
    *) echo "Usage: ./play.command [he|en]" >&2; exit 2 ;;
esac
if [[ ! -s "$data/hollywood.dat" && "${1:-}" == en ]]; then
    data="$app/Resources"
fi
[[ -s "$data/hollywood.dat" && -x "$app/MacOS/scummvm" ]] || { echo "Missing Runaway runtime or data" >&2; exit 1; }
if [[ -n "${preference:-}" ]]; then
    mkdir -p "$profile"
    tmp=$(mktemp "$profile/runaway.ini.XXXXXX")
    awk -v value="$preference" '
        /^\[/ { active = ($0 == "[scummvm]") }
        active && /^runaway_hebrew=/ { next }
        { print }
        active && $0 == "[scummvm]" { print "runaway_hebrew=" value; found=1 }
        END { if (!found) print "[scummvm]\nrunaway_hebrew=" value }
    ' "${ini_input:-/dev/null}" > "$tmp"
    mv "$tmp" "$ini"
fi
exec "$app/MacOS/scummvm" --config="$ini" --extrapath="$data" --no-fullscreen --subtitles --path="$game" hollywood:runaway
