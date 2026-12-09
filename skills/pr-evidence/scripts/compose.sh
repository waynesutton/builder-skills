#!/bin/bash
# Joins two to four stills into one labelled picture, plus a small copy for
# the model to read. Works offline and never uploads: the pictures can show
# private work, so nothing here may reach a network.
#
#   compose.sh [--style plain|arrows] [--theme light|dark] [--layout auto|16:9|vertical] --out <file.png> <label>=<image> ...
#   compose.sh --out fix.png "Before=before.png" "After=after.png"
#   compose.sh --style arrows --out fix.png "Before=before.png" "After=after.png"
#
# Styles:
#   plain    labelled tiles on a dark ground (ImageMagick, or ffmpeg with
#            no labels). Takes --layout.
#   arrows   one 16:9 board: the stills in a row, a pill label over each, an
#            arrow between them, and the last one outlined. A still labelled
#            Before is dimmed. Drawn by the same headless Chrome capture.sh
#            uses, with the system font, so it needs no ImageMagick.
#            --theme light (the default) is a cream board, dark a near
#            black one. The theme changes the board, not the stills.
#
# Layouts:
#   auto     keeps the joined picture at or under 16:9 (row if narrow enough,
#            2-column grid for 3 to 4 stills, vertical stack otherwise)
#   16:9     picks the tightest grid and frames the output to exact 16:9
#   vertical stacks all stills top to bottom in one column
#
# Writes <file.png> and <file>-small.png (longest side 1200 px or less).
# Stills are PNG or JPEG. ImageMagick draws the labels with a font file
# already on this machine (PR_EVIDENCE_FONT names another); nothing is
# downloaded. Without ImageMagick or a usable font, the pictures are joined
# with no labels and the script says so.
set -euo pipefail

die() { echo "compose: $*" >&2; exit 1; }

out=""
layout="auto"
style="plain"
theme="light"
pairs=()
while [ $# -gt 0 ]; do
  case "$1" in
    --out) [ $# -ge 2 ] || die "--out needs a file"; out="$2"; shift 2 ;;
    --style) [ $# -ge 2 ] || die "--style needs plain or arrows"; style="$2"; shift 2 ;;
    --theme) [ $# -ge 2 ] || die "--theme needs light or dark"; theme="$2"; shift 2 ;;
    --layout) [ $# -ge 2 ] || die "--layout needs auto, 16:9, or vertical"; layout="$2"; shift 2 ;;
    -h|--help) sed -n '2,31p' "$0"; exit 0 ;;
    -*) die "unknown option: $1" ;;
    *) pairs+=("$1"); shift ;;
  esac
done

[ -n "$out" ] || die "give --out <file.png>"
case "$out" in *.png) ;; *) die "--out must end in .png" ;; esac
case "$layout" in
  auto|16:9|vertical) ;;
  *) die "unknown --layout: $layout (use auto, 16:9, or vertical)" ;;
esac
case "$style" in plain|arrows) ;; *) die "unknown --style: $style (use plain or arrows)" ;; esac
case "$theme" in light|dark) ;; *) die "unknown --theme: $theme (use light or dark)" ;; esac
[ "${#pairs[@]}" -ge 2 ] || die "give at least two <label>=<image> pairs"
[ "${#pairs[@]}" -le 4 ] || die "four pictures at most, or it's too small to read"

labels=()
files=()
coders=()
for p in "${pairs[@]}"; do
  case "$p" in *=*) ;; *) die "expected <label>=<image>, got: $p" ;; esac
  label="${p%%=*}"
  file="${p#*=}"
  [ -n "$label" ] || die "empty label in: $p"
  [ "${#label}" -le 40 ] || die "label over 40 characters: $label"
  # Plain words only. ImageMagick reads % and @ in a label as instructions
  # (a property, a file to read), so anything but these characters is refused.
  [[ "$label" =~ ^[A-Za-z0-9\ ._#:/()-]+$ ]] || die "a label is letters, digits, spaces and . _ # : / ( ) - only: $label"
  [ -f "$file" ] || die "no such image: $file"
  # A full path can't be read as an option, and these characters mean
  # something to ImageMagick inside a file name (a frame, a pattern).
  case "$file" in /*) ;; *) file="$PWD/$file" ;; esac
  case "$file" in *[][%*?]*) die "an image path can't hold [ ] % * or ?: $file" ;; esac
  # The first bytes decide the kind, not the name: ImageMagick would read
  # an SVG or script saved as .png and follow what it says.
  sig="$(od -An -tx1 -N8 "$file" | tr -d ' \n')"
  case "$sig" in
    89504e470d0a1a0a) coder="png" ;;
    ffd8ff*) coder="jpeg" ;;
    *) die "not a PNG or JPEG picture: $file" ;;
  esac
  labels+=("$label")
  files+=("$file")
  coders+=("$coder")
done
case "$out" in /*) ;; *) out="$PWD/$out" ;; esac
[ -d "$(dirname -- "$out")" ] || die "no such folder: $(dirname -- "$out")"

small="${out%.png}-small.png"
bg="#12161b"
magick_bin=""
if command -v magick >/dev/null 2>&1; then magick_bin="magick"
elif command -v convert >/dev/null 2>&1; then magick_bin="convert"; fi

if [ "$style" = "plain" ] && [ -z "$magick_bin" ] && ! command -v ffmpeg >/dev/null 2>&1; then
  die "need ImageMagick (magick or convert) or ffmpeg, and found neither"
fi

work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT

# The arrows board is a small page of the stills, shot by capture.sh with
# its usual lock down. The stills are copied in under plain names, so no
# path or label text has to be escaped into the page: labels are already
# limited to characters that mean nothing in HTML.
if [ "$style" = "arrows" ]; then
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  n="${#files[@]}"
  board_w=1600; board_h=900; pad=56; arrow_w=112
  img_w=$(( (board_w - 2 * pad - arrow_w * (n - 1)) / n ))
  img_h=$(( board_h - 2 * pad - 60 ))
  if [ "$theme" = "dark" ]; then
    c_bg="#12161b"; c_text="#e8e6e1"; c_pill="#1c2128"; c_line="#333b46"; c_arrow="#a8a29e"
    c_accent="#5b8def"; c_shadow="rgba(0,0,0,.45)"; c_glow="rgba(91,141,239,.28)"
  else
    c_bg="#faf7f0"; c_text="#44403c"; c_pill="#fff"; c_line="#d9d3c7"; c_arrow="#57534e"
    c_accent="#2a62c9"; c_shadow="rgba(60,50,30,.13)"; c_glow="rgba(42,98,201,.22)"
  fi
  body=""
  for i in "${!files[@]}"; do
    ext="png"; [ "${coders[$i]}" = "jpeg" ] && ext="jpg"
    cp -- "${files[$i]}" "$work/still-$i.$ext"
    cls="item"
    [ "$i" -eq $((n - 1)) ] && cls="$cls last"
    [ "${labels[$i]}" = "Before" ] && cls="$cls dim"
    [ "$i" -gt 0 ] && body+='<svg class="arrow" viewBox="0 0 112 64" width="112" height="64" fill="none" stroke="'"$c_arrow"'" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 46C34 14 68 8 94 30"/><path d="M80 12l15 19-23 5"/></svg>'
    body+="<div class=\"$cls\"><span class=\"pill\">${labels[$i]}</span><img src=\"still-$i.$ext\" alt=\"\"></div>"
  done
  write_board() { # <file> <zoom>
    cat > "$1" <<EOF
<!doctype html><meta charset="utf-8"><style>
html{zoom:$2}
html,body{margin:0;background:$c_bg}
.board{width:${board_w}px;height:${board_h}px;box-sizing:border-box;padding:${pad}px;display:flex;align-items:center;justify-content:center;font:500 19px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:$c_text}
.item{display:flex;flex-direction:column;align-items:flex-start;gap:14px}
.item img{display:block;max-width:${img_w}px;max-height:${img_h}px;border-radius:12px;outline:1px solid $c_line;box-shadow:0 10px 28px $c_shadow}
.pill{background:$c_pill;border:1px solid $c_line;border-radius:999px;padding:5px 14px}
.last .pill{background:$c_accent;border-color:$c_accent;color:#fff}
.last img{outline:2px solid $c_accent;box-shadow:0 14px 36px $c_glow}
.dim{opacity:.62;transform:scale(.93)}
.arrow{flex:none}
</style><div class="board">$body</div>
EOF
  }
  write_board "$work/board.html" 1
  write_board "$work/board-small.html" 0.375
  bash "$here/capture.sh" "file://$work/board.html" "$out" --size "${board_w}x${board_h}" >/dev/null
  bash "$here/capture.sh" "file://$work/board-small.html" "$small" --size 600x338 >/dev/null
  echo "$out"
  echo "$small"
  exit 0
fi

# Width and height from the PNG header. Every picture measured here is a
# PNG this script wrote, so no other tool is needed.
img_dims() {
  od -An -tu1 -j16 -N8 "$1" | awk '{print $1*16777216+$2*65536+$3*256+$4, $5*16777216+$6*65536+$7*256+$8}'
}

# The first font file ImageMagick can draw with. A font name ("Helvetica")
# only works where ImageMagick was built with a font list, and many
# installs have none, so this looks for files instead.
pick_font() {
  local f
  for f in "${PR_EVIDENCE_FONT:-}" \
    /System/Library/Fonts/Helvetica.ttc \
    /System/Library/Fonts/Supplemental/Arial.ttf \
    /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf \
    /usr/share/fonts/dejavu/DejaVuSans.ttf \
    /usr/share/fonts/TTF/DejaVuSans.ttf \
    /usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf \
    /usr/share/fonts/liberation/LiberationSans-Regular.ttf \
    /usr/share/fonts/noto/NotoSans-Regular.ttf \
    /usr/share/fonts/truetype/noto/NotoSans-Regular.ttf; do
    [ -n "$f" ] && [ -f "$f" ] || continue
    if "$magick_bin" -font "$f" -pointsize 28 label:Ab "png:$work/probe.png" >/dev/null 2>&1; then
      echo "$f"; return 0
    fi
  done
  return 1
}

# Score (0..10000) for how tightly a WxH block fills a 16:9 frame without cropping.
fill_16x9() {
  local w="$1" h="$2"
  local a=$((w * 9)) b=$((h * 16))
  if [ "$a" -le "$b" ]; then
    echo $(( (a * 10000) / b ))
  else
    echo $(( (b * 10000) / a ))
  fi
}

# Compute exact 16:9 canvas dimensions containing WxH without upscaling or cropping.
frame_16x9_dims() {
  local w="$1" h="$2" tw="$1" th="$2"
  if [ $((w * 9)) -lt $((h * 16)) ]; then
    tw=$(( (h * 16 + 8) / 9 ))
    th="$h"
  elif [ $((w * 9)) -gt $((h * 16)) ]; then
    tw="$w"
    th=$(( (w * 9 + 15) / 16 ))
  fi
  echo "$tw $th"
}

n="${#files[@]}"
tiles=()
tw=()
th=()

# Step 1: render each labelled (or resized) tile and record its dimensions.
font=""
if [ -n "$magick_bin" ]; then
  font="$(pick_font)" || echo "compose: no usable font found, so the picture has no labels. Name them in the report, or set PR_EVIDENCE_FONT to a .ttf file." >&2
  # Each label is its own argument after "label:", already checked above to
  # be plain words, so nothing in it is read as an option or a command.
  for i in "${!files[@]}"; do
    tile="$work/tile-$i.png"
    if [ -n "$font" ]; then
      "$magick_bin" "${coders[$i]}:${files[$i]}" -resize "1200x800>" \
        -background "$bg" -fill "#e8e6e1" -font "$font" -pointsize 28 \
        -gravity center "label:${labels[$i]}" +swap -append \
        -bordercolor "$bg" -border 16 "png:$tile"
    else
      "$magick_bin" "${coders[$i]}:${files[$i]}" -resize "1200x800>" \
        -bordercolor "$bg" -border 16 "png:$tile"
    fi
    read -r w h <<< "$(img_dims "$tile")"
    tiles+=("$tile")
    tw+=("$w")
    th+=("$h")
  done
else
  echo "compose: ImageMagick not found, so the picture has no labels. Name them in the report." >&2
  for i in "${!files[@]}"; do
    tile="$work/tile-$i.png"
    ffmpeg -v error -y -i "${files[$i]}" \
      -vf "scale='min(1200,iw)':'min(800,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2" \
      -frames:v 1 "$tile"
    read -r w h <<< "$(img_dims "$tile")"
    tiles+=("$tile")
    tw+=("$w")
    th+=("$h")
  done
fi

# Step 2: compute candidate bounding boxes and choose the arrangement.
row_w=0; row_h=0
vert_w=0; vert_h=0
for i in "${!tw[@]}"; do
  row_w=$((row_w + tw[i]))
  [ "${th[$i]}" -gt "$row_h" ] && row_h="${th[$i]}"
  [ "${tw[$i]}" -gt "$vert_w" ] && vert_w="${tw[$i]}"
  vert_h=$((vert_h + th[i]))
done

grid_w=0; grid_h=0; r1_h=0; r2_h=0
if [ "$n" -ge 3 ]; then
  r1_w=$((tw[0] + tw[1]))
  r1_h="${th[0]}"; [ "${th[1]}" -gt "$r1_h" ] && r1_h="${th[1]}"
  if [ "$n" -eq 3 ]; then
    r2_w="${tw[2]}"; r2_h="${th[2]}"
  else
    r2_w=$((tw[2] + tw[3]))
    r2_h="${th[2]}"; [ "${th[3]}" -gt "$r2_h" ] && r2_h="${th[3]}"
  fi
  grid_w="$r1_w"; [ "$r2_w" -gt "$grid_w" ] && grid_w="$r2_w"
  grid_h=$((r1_h + r2_h))
fi

mode="vertical"
case "$layout" in
  vertical)
    mode="vertical"
    ;;
  auto)
    if [ $((row_w * 9)) -le $((row_h * 16)) ]; then
      mode="row"
    elif [ "$n" -ge 3 ] && [ $((grid_w * 9)) -le $((grid_h * 16)) ]; then
      mode="grid"
    else
      mode="vertical"
    fi
    ;;
  16:9)
    s_row="$(fill_16x9 "$row_w" "$row_h")"
    s_vert="$(fill_16x9 "$vert_w" "$vert_h")"
    best="$s_row"; mode="row"
    if [ "$s_vert" -gt "$best" ]; then
      best="$s_vert"; mode="vertical"
    fi
    if [ "$n" -ge 3 ]; then
      s_grid="$(fill_16x9 "$grid_w" "$grid_h")"
      if [ "$s_grid" -gt "$best" ]; then
        mode="grid"
      fi
    fi
    ;;
esac

# Step 3: assemble the tiles using the chosen arrangement.
assembled="$work/assembled.png"
if [ -n "$magick_bin" ]; then
  case "$mode" in
    row)
      "$magick_bin" -background "$bg" -gravity center "${tiles[@]}" +append "$assembled"
      ;;
    vertical)
      "$magick_bin" -background "$bg" -gravity center "${tiles[@]}" -append "$assembled"
      ;;
    grid)
      "$magick_bin" -background "$bg" -gravity center "${tiles[0]}" "${tiles[1]}" +append "$work/row1.png"
      if [ "$n" -eq 3 ]; then
        row2="${tiles[2]}"
      else
        "$magick_bin" -background "$bg" -gravity center "${tiles[2]}" "${tiles[3]}" +append "$work/row2.png"
        row2="$work/row2.png"
      fi
      "$magick_bin" -background "$bg" -gravity center "$work/row1.png" "$row2" -append "$assembled"
      ;;
  esac

  if [ "$layout" = "16:9" ]; then
    read -r aw ah <<< "$(img_dims "$assembled")"
    read -r fw fh <<< "$(frame_16x9_dims "$aw" "$ah")"
    "$magick_bin" "$assembled" -background "$bg" -gravity center -extent "${fw}x${fh}" "png:$out"
  else
    mv -- "$assembled" "$out"
  fi
else
  # ffmpeg fallback (no labels)
  case "$mode" in
    row)
      inputs=(); chain=""; refs=""
      for i in "${!tiles[@]}"; do
        inputs+=( -i "${tiles[$i]}" )
        chain+="[$i:v]pad=iw:${row_h}:0:(oh-ih)/2:color=${bg}[v$i];"
        refs+="[v$i]"
      done
      ffmpeg -v error -y "${inputs[@]}" \
        -filter_complex "${chain}${refs}hstack=inputs=${n}" -frames:v 1 "$assembled"
      ;;
    vertical)
      inputs=(); chain=""; refs=""
      for i in "${!tiles[@]}"; do
        inputs+=( -i "${tiles[$i]}" )
        chain+="[$i:v]pad=${vert_w}:ih:(ow-iw)/2:0:color=${bg}[v$i];"
        refs+="[v$i]"
      done
      ffmpeg -v error -y "${inputs[@]}" \
        -filter_complex "${chain}${refs}vstack=inputs=${n}" -frames:v 1 "$assembled"
      ;;
    grid)
      if [ "$n" -eq 3 ]; then
        ffmpeg -v error -y -i "${tiles[0]}" -i "${tiles[1]}" -i "${tiles[2]}" \
          -filter_complex "[0:v]pad=iw:${r1_h}:0:(oh-ih)/2:color=${bg}[a];[1:v]pad=iw:${r1_h}:0:(oh-ih)/2:color=${bg}[b];[a][b]hstack=inputs=2,pad=${grid_w}:ih:(ow-iw)/2:0:color=${bg}[r1];[2:v]pad=${grid_w}:${r2_h}:(ow-iw)/2:(oh-ih)/2:color=${bg}[r2];[r1][r2]vstack=inputs=2" \
          -frames:v 1 "$assembled"
      else
        ffmpeg -v error -y -i "${tiles[0]}" -i "${tiles[1]}" -i "${tiles[2]}" -i "${tiles[3]}" \
          -filter_complex "[0:v]pad=iw:${r1_h}:0:(oh-ih)/2:color=${bg}[a];[1:v]pad=iw:${r1_h}:0:(oh-ih)/2:color=${bg}[b];[a][b]hstack=inputs=2,pad=${grid_w}:ih:(ow-iw)/2:0:color=${bg}[r1];[2:v]pad=iw:${r2_h}:0:(oh-ih)/2:color=${bg}[c];[3:v]pad=iw:${r2_h}:0:(oh-ih)/2:color=${bg}[d];[c][d]hstack=inputs=2,pad=${grid_w}:ih:(ow-iw)/2:0:color=${bg}[r2];[r1][r2]vstack=inputs=2" \
          -frames:v 1 "$assembled"
      fi
      ;;
  esac

  if [ "$layout" = "16:9" ]; then
    read -r aw ah <<< "$(img_dims "$assembled")"
    read -r fw fh <<< "$(frame_16x9_dims "$aw" "$ah")"
    ffmpeg -v error -y -i "$assembled" \
      -vf "pad=${fw}:${fh}:(ow-iw)/2:(oh-ih)/2:color=${bg}" -frames:v 1 "$out"
  else
    mv -- "$assembled" "$out"
  fi
fi

# Step 4: write the small copy (longest side 1200 px or less).
if command -v sips >/dev/null 2>&1; then
  cp -- "$out" "$small"
  sips -Z 1200 "$small" >/dev/null
elif [ -n "$magick_bin" ]; then
  "$magick_bin" "png:$out" -resize "1200x1200>" "png:$small"
else
  ffmpeg -v error -y -i "$out" \
    -vf "scale='if(gte(iw,ih),min(1200,iw),-2)':'if(gte(iw,ih),-2,min(1200,ih))'" \
    -frames:v 1 "$small"
fi

echo "$out"
echo "$small"
