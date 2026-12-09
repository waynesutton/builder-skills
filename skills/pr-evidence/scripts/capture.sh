#!/bin/bash
# Takes one still of a local page with headless Chrome. Never the screen,
# never a recording, and never a page on another machine.
#
#   capture.sh <url> <out.png> [--size WxH] [--theme light|dark] [--wait ms]
#   capture.sh http://localhost:5173/settings after.png --wait 2000
#   capture.sh file:///tmp/mockup.html mockup.png --size 390x844 --theme dark
#
# url     http://localhost, http://127.0.0.1 or file:/// only, so a pasted
#         link can't point the shot at a private site.
# --size  the window in CSS pixels, default 1240x820. The picture is twice
#         that in each direction, so text stays sharp.
# --theme what the page sees as the reader's colour scheme, default light.
# --wait  extra page time in ms before the shot, for pages that load data
#         after they open. Default 0.
#
# Uses a Chrome, Chromium, Edge or Brave already on this machine (or
# CHROME_BIN), with a throwaway profile. Installs and downloads nothing.
set -euo pipefail

die() { echo "capture: $*" >&2; exit 1; }
usage() { sed -n '2,18p' "$0"; }

[ $# -ge 1 ] || { usage; exit 1; }
case "$1" in -h|--help) usage; exit 0 ;; esac
[ $# -ge 2 ] || die "usage: capture.sh <url> <out.png> [--size WxH] [--theme light|dark] [--wait ms]"
url="$1"; out="$2"; shift 2
size="1240x820"; theme="light"; wait_ms="0"
while [ $# -gt 0 ]; do
  case "$1" in
    --size) [ $# -ge 2 ] || die "--size needs WxH"; size="$2"; shift 2 ;;
    --theme) [ $# -ge 2 ] || die "--theme needs light or dark"; theme="$2"; shift 2 ;;
    --wait) [ $# -ge 2 ] || die "--wait needs milliseconds"; wait_ms="$2"; shift 2 ;;
    *) die "unknown option: $1" ;;
  esac
done

# The whole address is matched, not just its start: "http://localhost:x@host/"
# starts like a local page and is not one. file:// needs an empty host, so it
# can't name a network share.
re_http='^http://(localhost|127\.0\.0\.1)(:[0-9]{1,5})?(/[^[:space:]]*)?$'
re_file='^file:///[^[:space:]]*$'
if [[ ! "$url" =~ $re_http ]] && [[ ! "$url" =~ $re_file ]]; then
  die "only http://localhost, http://127.0.0.1 and file:/// pages: $url"
fi
case "$out" in *.png) ;; *) die "the picture must end in .png" ;; esac
[ -d "$(dirname -- "$out")" ] || die "no such folder: $(dirname -- "$out")"
[[ "$size" =~ ^[0-9]{2,4}x[0-9]{2,4}$ ]] || die "size is WxH, like 1240x820"
case "$theme" in light) scheme=1 ;; dark) scheme=0 ;; *) die "theme is light or dark" ;; esac
[[ "$wait_ms" =~ ^[0-9]{1,5}$ ]] || die "wait is milliseconds, 0 to 99999"

# Ask the port before starting Chrome. A dead port inside a frame would
# give a blank picture and no error. This is a loopback connection only.
if [[ "$url" =~ $re_http ]]; then
  host="${BASH_REMATCH[1]}"; port="${BASH_REMATCH[2]#:}"; port="${port:-80}"
  if ! (exec 3<>"/dev/tcp/$host/$port") 2>/dev/null; then
    die "nothing is listening at $host:$port. Start the page first"
  fi
fi

find_chrome() {
  local c
  if [ -n "${CHROME_BIN:-}" ]; then
    [ -x "$CHROME_BIN" ] || die "CHROME_BIN is not a program: $CHROME_BIN"
    echo "$CHROME_BIN"; return
  fi
  for c in \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium" \
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"; do
    if [ -x "$c" ]; then echo "$c"; return; fi
  done
  for c in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge brave-browser; do
    if command -v "$c" >/dev/null 2>&1; then command -v "$c"; return; fi
  done
  die "no Chrome, Chromium, Edge or Brave found; set CHROME_BIN. This installs nothing"
}
chrome="$(find_chrome)"

# A throwaway profile, so the shot never touches the user's own browser
# (its logins, history, extensions).
profile="$(mktemp -d)"
trap 'rm -rf -- "$profile"' EXIT

args=(--headless=new --disable-gpu --hide-scrollbars --no-first-run
  --no-default-browser-check --disable-extensions --disable-sync
  --disable-background-networking --disable-component-update
  --force-device-scale-factor=2 "--blink-settings=preferredColorScheme=$scheme"
  "--user-data-dir=$profile"
  # Every name but this machine resolves to nothing, and anything that is
  # not loopback goes to a proxy that isn't there. The page can't pull in or
  # send out anything, by name or by number.
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"
  "--proxy-server=http://127.0.0.1:9"
  "--window-size=${size/x/,}" "--screenshot=$out")
[ "$wait_ms" -gt 0 ] && args+=("--virtual-time-budget=$wait_ms")

# Chrome's window can't be narrower than 500, so a phone sized page would
# be laid out at 500 and cut off. Below that, the page goes in a frame of
# the asked size and the shot is of the frame. A page that forbids framing
# (X-Frame-Options, frame-ancestors) comes out blank this way.
target="$url"
if [ "${size%x*}" -lt 500 ]; then
  # sed, not ${var//}: newer bash reads & in a replacement as the match.
  src="$(printf '%s' "$url" | sed -e 's/&/\&amp;/g' -e 's/"/\&quot;/g' -e 's/</\&lt;/g')"
  printf '<!doctype html><html><body style="margin:0;overflow:hidden;background:#fff"><iframe src="%s" style="display:block;border:0;width:%spx;height:%spx"></iframe>' \
    "$src" "${size%x*}" "${size#*x}" > "$profile/frame.html"
  target="file://$profile/frame.html"
fi

# A page that never finishes loading would hang the agent, so Chrome gets
# a time limit. The watchdog's output is closed so a caller reading this
# script's output isn't kept waiting on it.
limit="${PR_EVIDENCE_TIMEOUT:-60}"
[[ "$limit" =~ ^[0-9]{1,4}$ ]] || die "PR_EVIDENCE_TIMEOUT is seconds"
rm -f -- "$out"
"$chrome" "${args[@]}" "$target" >"$profile/chrome.log" 2>&1 &
pid=$!
( sleep "$limit"; kill "$pid" 2>/dev/null ) >/dev/null 2>&1 &
dog=$!
status=0
wait "$pid" 2>/dev/null || status=$?
{ kill "$dog" && wait "$dog"; } 2>/dev/null || true

if [ ! -s "$out" ]; then
  tail -n 5 "$profile/chrome.log" >&2 || true
  [ "$status" -gt 128 ] && die "Chrome was stopped after ${limit}s and wrote nothing to $out"
  die "nothing was written to $out (is the page running?)"
fi
echo "$out"
