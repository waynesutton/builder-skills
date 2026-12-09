#!/bin/bash
# Checks the skill: the compose script on fixture pictures, the refusals in
# both scripts, and the rules that must stay true of the skill's files (no
# network, no recording, no posting). Makes no outside request.
# Run it after any edit: bash scripts/test.sh
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "$here")"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
pass=0; fail=0; skipped=0

ok() { pass=$((pass + 1)); echo "ok    $1"; }
bad() { fail=$((fail + 1)); echo "FAIL  $1"; }
skip() { skipped=$((skipped + 1)); echo "skip  $1"; }
# check <name> <command...>: passes when the command succeeds.
check() { local n="$1"; shift; if "$@" >/dev/null 2>&1; then ok "$n"; else bad "$n"; fi; }
# refuses <name> <command...>: passes when the command fails.
refuses() { local n="$1"; shift; if "$@" >/dev/null 2>&1; then bad "$n"; else ok "$n"; fi; }
# Width and height from the PNG header, so the checks need no image tool.
dims() { od -An -tu1 -j16 -N8 "$1" 2>/dev/null | awk '{print $1*16777216+$2*65536+$3*256+$4, $5*16777216+$6*65536+$7*256+$8}'; }
compose() { bash "$here/compose.sh" "$@"; }
capture() { bash "$here/capture.sh" "$@"; }

b="$root/assets/fixture-before.png"; a="$root/assets/fixture-after.png"

have_magick=""; command -v magick >/dev/null 2>&1 && have_magick="magick"
[ -z "$have_magick" ] && command -v convert >/dev/null 2>&1 && have_magick="convert"
have_ffmpeg=""; command -v ffmpeg >/dev/null 2>&1 && have_ffmpeg=1

# compose
if [ -z "$have_magick" ] && [ -z "$have_ffmpeg" ]; then
  skip "compose layouts (no ImageMagick or ffmpeg here)"
else
  check "compose writes a picture" compose --out "$tmp/c.png" "Before=$b" "After=$a"
  check "compose writes the small copy" test -s "$tmp/c-small.png"
  read -r lw lh <<< "$(dims "$tmp/c-small.png")"
  if [ -n "${lw:-}" ] && [ "$lw" -le 1200 ] && [ "$lh" -le 1200 ]; then ok "small copy is 1200 px or less (${lw}x${lh})"; else bad "small copy is 1200 px or less (${lw:-?}x${lh:-?})"; fi
  read -r cw ch <<< "$(dims "$tmp/c.png")"
  if [ -n "${cw:-}" ] && [ "$ch" -gt "$cw" ]; then ok "two wide stills stack vertically (${cw}x${ch})"; else bad "two wide stills stack vertically (${cw:-?}x${ch:-?})"; fi

  check "compose takes three stills" compose --out "$tmp/s.png" "1 Start=$b" "2 Open=$a" "3 Done=$b"
  read -r sw sh <<< "$(dims "$tmp/s.png")"
  if [ -n "${sw:-}" ] && [ $((sw * 9)) -le $((sh * 16)) ]; then ok "three stills stay at or under 16:9 (${sw}x${sh})"; else bad "three stills stay at or under 16:9 (${sw:-?}x${sh:-?})"; fi

  check "compose takes four stills" compose --out "$tmp/f.png" "1=$b" "2=$a" "3=$b" "4=$a"
  read -r fw fh <<< "$(dims "$tmp/f.png")"
  if [ -n "${fw:-}" ] && [ $((fw * 9)) -le $((fh * 16)) ]; then ok "four stills stay at or under 16:9 (${fw}x${fh})"; else bad "four stills stay at or under 16:9 (${fw:-?}x${fh:-?})"; fi

  check "compose supports --layout 16:9" compose --layout 16:9 --out "$tmp/w169.png" "1 Start=$b" "2 Open=$a" "3 Done=$b"
  read -r w16 h16 <<< "$(dims "$tmp/w169.png")"
  diff169=$(( ${w16:-0} * 9 - ${h16:-1} * 16 )); [ "$diff169" -lt 0 ] && diff169=$(( -diff169 ))
  if [ -n "${w16:-}" ] && [ "$diff169" -le 16 ]; then ok "16:9 layout matches 16:9 aspect (${w16}x${h16})"; else bad "16:9 layout matches 16:9 aspect (${w16:-?}x${h16:-?})"; fi

  check "compose supports --layout vertical" compose --layout vertical --out "$tmp/v.png" "1 Start=$b" "2 Open=$a" "3 Done=$b"
  read -r vw vh <<< "$(dims "$tmp/v.png")"
  if [ -n "${vw:-}" ] && [ "$vh" -gt $((vw * 2)) ]; then ok "vertical layout stacks in one column (${vw}x${vh})"; else bad "vertical layout stacks in one column (${vw:-?}x${vh:-?})"; fi

  ( cd "$root/assets" && compose --out "$tmp/rel.png" "Before=fixture-before.png" "After=fixture-after.png" ) >/dev/null 2>&1
  check "compose takes a path relative to the current folder" test -s "$tmp/rel.png"
fi

if [ -n "$have_magick" ]; then
  # Labels are drawn: the labelled picture is taller than the same one
  # made with a font that can't be read.
  err="$(compose --out "$tmp/lab.png" "Before=$b" "After=$a" 2>&1 >/dev/null)"
  if echo "$err" | grep -q "no labels"; then bad "compose finds a font for the labels"; else ok "compose finds a font for the labels"; fi

  "$have_magick" -size 360x640 xc:"#222831" "png:$tmp/p1.png"
  "$have_magick" -size 360x640 xc:"#393e46" "png:$tmp/p2.png"
  check "compose keeps narrow stills in a row" compose --out "$tmp/pr.png" "Before=$tmp/p1.png" "After=$tmp/p2.png"
  read -r pw ph <<< "$(dims "$tmp/pr.png")"
  if [ -n "${pw:-}" ] && [ "$pw" -gt "$ph" ] && [ $((pw * 9)) -le $((ph * 16)) ]; then ok "two portrait stills sit side by side under 16:9 (${pw}x${ph})"; else bad "two portrait stills sit side by side under 16:9 (${pw:-?}x${ph:-?})"; fi

  "$have_magick" -size 320x200 xc:"#445566" "jpeg:$tmp/j.jpg"
  check "compose takes a JPEG still" compose --out "$tmp/jp.png" "Before=$tmp/j.jpg" "After=$a"
else
  skip "label and JPEG checks (no ImageMagick here)"
fi

# ffmpeg fallback layout check (hide magick and convert from the path)
if [ -n "$have_ffmpeg" ]; then
  ffbin="$tmp/ffbin"; mkdir -p "$ffbin"
  ln -s "$(command -v ffmpeg)" "$ffbin/ffmpeg"
  if env PATH="$ffbin:/usr/bin:/bin" bash "$here/compose.sh" --layout 16:9 --out "$tmp/ff.png" "1=$b" "2=$a" "3=$b" >/dev/null 2>&1; then
    read -r ffw ffh <<< "$(dims "$tmp/ff.png")"
    ffdiff=$(( ffw * 9 - ffh * 16 )); [ "$ffdiff" -lt 0 ] && ffdiff=$(( -ffdiff ))
    if [ "$ffdiff" -le 16 ]; then ok "ffmpeg fallback builds 16:9 grid (${ffw}x${ffh})"; else bad "ffmpeg fallback builds 16:9 grid (${ffw}x${ffh})"; fi
  else
    bad "ffmpeg fallback builds 16:9 grid"
  fi
else
  skip "ffmpeg fallback (no ffmpeg here)"
fi

# compose refusals
refuses "compose refuses an unknown layout" compose --layout banner --out "$tmp/bad.png" "Before=$b" "After=$a"
refuses "compose refuses a label with shell characters" compose --out "$tmp/q.png" "A \$(touch $tmp/pwned); \`id\`=$b" "B=$a"
refuses "the label ran nothing" test -e "$tmp/pwned"
refuses "compose refuses a label with a percent escape" compose --out "$tmp/q.png" "%[fx:w]=$b" "B=$a"
refuses "compose refuses a label starting with @" compose --out "$tmp/x.png" "@/etc/hosts=$b" "After=$a"
refuses "compose refuses one picture" compose --out "$tmp/x.png" "Only=$b"
refuses "compose refuses five pictures" compose --out "$tmp/x.png" "1=$b" "2=$a" "3=$b" "4=$a" "5=$b"
refuses "compose refuses a missing file" compose --out "$tmp/x.png" "Before=$tmp/none.png" "After=$a"
refuses "compose refuses a non-png output" compose --out "$tmp/x.jpg" "Before=$b" "After=$a"
refuses "compose refuses an output folder that isn't there" compose --out "$tmp/nope/x.png" "Before=$b" "After=$a"

# A file named .png that is really an SVG pointing at another file.
echo "PRIVATE" > "$tmp/private.txt"
printf '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300" height="60"><image xlink:href="%s/private.txt" width="300" height="60"/></svg>' "$tmp" > "$tmp/fake.png"
refuses "compose refuses an SVG saved as .png" compose --out "$tmp/x.png" "Before=$tmp/fake.png" "After=$a"
cp "$b" "$tmp/-version.png"
( cd "$tmp" && compose --out "$tmp/dash.png" "Before=-version.png" "After=$a" ) >/dev/null 2>&1
if [ -z "$have_magick" ] && [ -z "$have_ffmpeg" ]; then skip "a file name starting with a dash"; else check "a file name starting with a dash is a file, not an option" test -s "$tmp/dash.png"; fi
cp "$b" "$tmp/frame[0].png"
refuses "compose refuses a path ImageMagick would read as a pattern" compose --out "$tmp/x.png" "Before=$tmp/frame[0].png" "After=$a"

# arrows board. Drawn by Chrome, so it must work with no ImageMagick or ffmpeg.
if bash "$here/compose.sh" --style arrows --out "$tmp/ar.png" "Before=$b" "After=$a" >/dev/null 2>&1; then
  ok "arrows board writes a picture"
  read -r aw ah <<< "$(dims "$tmp/ar.png")"
  if [ "${aw:-0}" -eq 3200 ] && [ "${ah:-0}" -eq 1800 ]; then ok "arrows board is exactly 16:9 (${aw}x${ah})"; else bad "arrows board is exactly 16:9 (${aw:-?}x${ah:-?})"; fi
  read -r asw ash <<< "$(dims "$tmp/ar-small.png")"
  if [ "${asw:-9999}" -le 1200 ] && [ "${ash:-9999}" -le 1200 ]; then ok "arrows small copy is 1200 px or less (${asw}x${ash})"; else bad "arrows small copy is 1200 px or less (${asw:-?}x${ash:-?})"; fi
  if [ -n "$have_magick" ]; then
    apx() { "$have_magick" "png:$1" -format '%[hex:u.p{6,6}]' info: 2>/dev/null | cut -c1-6 | tr 'a-f' 'A-F'; }
    if [ "$(apx "$tmp/ar.png")" = "FAF7F0" ]; then ok "arrows board is light by default"; else bad "arrows board is light by default ($(apx "$tmp/ar.png"))"; fi
    compose --style arrows --theme dark --out "$tmp/ard.png" "Before=$b" "After=$a" >/dev/null 2>&1
    if [ "$(apx "$tmp/ard.png")" = "12161B" ]; then ok "arrows board takes --theme dark"; else bad "arrows board takes --theme dark ($(apx "$tmp/ard.png"))"; fi
  else
    check "arrows board takes --theme dark" compose --style arrows --theme dark --out "$tmp/ard.png" "Before=$b" "After=$a"
  fi
  check "arrows board takes four stills" compose --style arrows --out "$tmp/ar4.png" "1=$b" "2=$a" "3=$b" "4=$a"
  check "arrows board needs no ImageMagick or ffmpeg" env PATH="/usr/bin:/bin" bash "$here/compose.sh" --style arrows --out "$tmp/ar2.png" "Mockup=$b" "Built=$a"
else
  skip "arrows board (no Chrome, Chromium, Edge or Brave here)"
fi
refuses "compose refuses an unknown theme" compose --style arrows --theme sepia --out "$tmp/x.png" "Before=$b" "After=$a"
refuses "compose refuses an unknown style" compose --style video --out "$tmp/x.png" "Before=$b" "After=$a"
refuses "arrows board refuses an SVG saved as .png" compose --style arrows --out "$tmp/x.png" "Before=$tmp/fake.png" "After=$a"

if env PATH="/usr/bin:/bin" /bin/bash -c 'command -v magick || command -v convert || command -v ffmpeg' >/dev/null 2>&1; then
  skip "no-compositor message (one is in the system path)"
else
  out="$(env PATH="/usr/bin:/bin" bash "$here/compose.sh" --out "$tmp/n.png" "Before=$b" "After=$a" 2>&1)"
  if [ $? -ne 0 ] && echo "$out" | grep -q "found neither"; then ok "compose says so when no compositor is installed"; else bad "compose says so when no compositor is installed"; fi
fi

# capture refusals. None of these reach Chrome.
refuses "capture refuses a public address" capture "https://example.com" "$tmp/w.png"
refuses "capture refuses https on localhost" capture "https://localhost:3000" "$tmp/w.png"
refuses "capture refuses a lookalike host" capture "http://localhost.evil.test/" "$tmp/w.png"
refuses "capture refuses a host hidden behind user info" capture "http://localhost:x@evil.test/" "$tmp/w.png"
refuses "capture refuses a host hidden behind a backslash" capture "http://localhost\\@evil.test/" "$tmp/w.png"
refuses "capture refuses another address by number" capture "http://127.0.0.2:3000/" "$tmp/w.png"
refuses "capture refuses a file:// network share" capture "file://server/share/page.html" "$tmp/w.png"
refuses "capture refuses a bad size" capture "http://localhost:3000" "$tmp/w.png" --size "12x;id"
refuses "capture refuses a bad theme" capture "http://localhost:3000" "$tmp/w.png" --theme sepia
refuses "capture refuses a bad wait" capture "http://localhost:3000" "$tmp/w.png" --wait soon
refuses "capture refuses an unknown option" capture "http://localhost:3000" "$tmp/w.png" --record
refuses "capture refuses a non-png output" capture "http://localhost:3000" "$tmp/w.jpg"
refuses "capture refuses a missing CHROME_BIN" env CHROME_BIN="$tmp/no-chrome" bash "$here/capture.sh" "file://$tmp/p.html" "$tmp/w.png"

# capture, live. Needs a Chrome on this machine.
printf '<!doctype html><style>body{margin:0;background:#fff}@media (prefers-color-scheme:dark){body{background:#000}}</style><body><script>setTimeout(function(){document.body.style.background="#f00"},1500)</script>' > "$tmp/p.html"
if capture "file://$tmp/p.html" "$tmp/p.png" --size 400x300 >/dev/null 2>&1; then
  ok "capture pictures a local page"
  read -r pw2 ph2 <<< "$(dims "$tmp/p.png")"
  if [ "${pw2:-0}" -eq 800 ] && [ "${ph2:-0}" -eq 600 ]; then ok "the picture is twice the window size (${pw2}x${ph2})"; else bad "the picture is twice the window size (${pw2:-?}x${ph2:-?})"; fi
  check "capture takes --theme dark" capture "file://$tmp/p.html" "$tmp/pd.png" --size 400x300 --theme dark
  check "capture takes --wait" capture "file://$tmp/p.html" "$tmp/pw.png" --size 400x300 --wait 2500
  if [ -n "$have_magick" ]; then
    px() { "$have_magick" "png:$1" -format '%[hex:u.p{10,10}]' info: 2>/dev/null | cut -c1-6 | tr 'a-f' 'A-F'; }
    if [ "$(px "$tmp/p.png")" = "FFFFFF" ]; then ok "light is the default theme"; else bad "light is the default theme ($(px "$tmp/p.png"))"; fi
    if [ "$(px "$tmp/pd.png")" = "000000" ]; then ok "dark theme reaches the page"; else bad "dark theme reaches the page ($(px "$tmp/pd.png"))"; fi
    if [ "$(px "$tmp/pw.png")" = "FF0000" ]; then ok "wait lets a late change land"; else bad "wait lets a late change land ($(px "$tmp/pw.png"))"; fi
  fi
  printf '<!doctype html><body style="margin:0"><script>document.body.style.background=innerWidth===390&&innerHeight===700?"#00ff00":"#ff0000"</script>' > "$tmp/n.html"
  check "capture takes a phone sized window" capture "file://$tmp/n.html?a=1&b=2" "$tmp/n.png" --size 390x700
  read -r nw nh <<< "$(dims "$tmp/n.png")"
  if [ "${nw:-0}" -eq 780 ] && [ "${nh:-0}" -eq 1400 ]; then ok "the phone picture is the asked size (${nw}x${nh})"; else bad "the phone picture is the asked size (${nw:-?}x${nh:-?})"; fi
  if [ -n "$have_magick" ]; then
    if [ "$(px "$tmp/n.png")" = "00FF00" ]; then ok "a phone sized page is laid out at its own width"; else bad "a phone sized page is laid out at its own width ($(px "$tmp/n.png"))"; fi
  fi
  refuses "capture fails when nothing answers on the port" capture "http://127.0.0.1:9/" "$tmp/dead.png"
  refuses "a phone sized capture fails on a dead port too" capture "http://127.0.0.1:9/" "$tmp/dead.png" --size 390x700
  refuses "a failed capture leaves no picture" test -e "$tmp/dead.png"
else
  skip "live capture (no Chrome, Chromium, Edge or Brave here)"
fi

# rules that must stay true of the files
scripts=("$here/compose.sh" "$here/capture.sh")
none() { local n="$1" pat="$2"; shift 2; if grep -n -E -- "$pat" "$@" >/dev/null 2>&1; then bad "$n"; else ok "$n"; fi; }
none "scripts make no network call or install" '(^|[^a-z])(curl|wget|npx|npm (i|install|ci)|brew|apt|apt-get|pip|scp|ssh|nc) ' "${scripts[@]}"
none "scripts never eval" '(^|[^a-z])eval ' "${scripts[@]}"
none "scripts never record or grab the screen" 'screencapture|record-window|ScreenCaptureKit|avfoundation|recordVideo|x11grab|gdigrab' "${scripts[@]}"
none "scripts never call gh or git" '(^|[^a-z])(gh|git) ' "${scripts[@]}"
none "nothing names an upload host" '0x0\.st|imgur|vercel|before-and-after|transfer\.sh' "${scripts[@]}" "$root/SKILL.md"
none "nothing loads a web font or outside script" 'fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr' "${scripts[@]}" "$root/SKILL.md"
check "capture maps every outside name to nothing" grep -q 'MAP \* ~NOTFOUND' "$here/capture.sh"
check "capture sends non-loopback traffic to a dead proxy" grep -q 'proxy-server=http://127.0.0.1:9' "$here/capture.sh"
check "capture uses a throwaway profile" grep -q 'user-data-dir=\$profile' "$here/capture.sh"
check "skill ends at the not-posted line" grep -q 'Not posted. Waiting for you.' "$root/SKILL.md"
check "skill forbids recording" grep -q 'Record the screen or a window' "$root/SKILL.md"
check "skill forbids wide strips over 16:9" grep -q '16:9' "$root/SKILL.md"
check "skill forbids posting before a go-ahead" grep -q 'before the user says to post' "$root/SKILL.md"
check "skill checks repo push permission" grep -q 'permissions\.push' "$root/SKILL.md"
check "skill looks for secrets before drafting" grep -q 'secret' "$root/SKILL.md"

echo
echo "$pass passed, $fail failed, $skipped skipped"
[ "$fail" -eq 0 ]
