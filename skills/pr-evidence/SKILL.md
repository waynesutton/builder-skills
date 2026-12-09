---
name: pr-evidence
description: "Makes picture proof for a GitHub issue or pull request: a before and after pair, a mockup beside the real page, or two to four stills in order, joined into one labelled image with a short report and a draft comment. Captures local pages only with a locked down headless Chrome, uploads nothing, and never posts until the user says so. Use when the user says pr evidence, before and after, screenshot for the issue, show the fix, mockup beside the build, or wants an issue or PR to carry a picture."
---

# PR evidence

A reviewer believes a picture faster than a paragraph. This skill takes stills of a local page, joins them into one labelled image, and drafts the comment that goes with it. You post nothing until the user says to.

![A before and after board: the old page dimmed on the left, an arrow, the fixed page outlined on the right](assets/example-before-after.png)

`scripts/` sits beside this file. Run the scripts with `bash`.

## Quick use

The user asks in plain words, for example "pr evidence: the badge no longer clips the title, PR 42" or "before and after with arrows, dark board". The whole job is two commands per picture, then a draft:

```bash
bash scripts/capture.sh "http://localhost:5173/inbox" before.png
bash scripts/capture.sh "http://localhost:5173/inbox" after.png
bash scripts/compose.sh --style arrows --out fix.png "Before=before.png" "After=after.png"
```

Follow the steps below for the full flow.

## Never

- Record the screen or a window, or make a clip. Offer stills in order instead.
- Drive the user's real browser or desktop to get a shot. The capture script runs its own headless browser with an empty profile.
- Capture a page that is not on this machine. The script refuses anything but `http://localhost`, `http://127.0.0.1`, and `file:///`.
- Upload a picture to an image host, a paste site, or a gist.
- Run a writing `gh` command (`create`, `comment`, `edit`, `review`) before the user says to post, in their own words, in this conversation.
- Shoot real user data when demo or seed data shows the same thing. Ask first if only real data will do.
- Install anything. If Chrome, ImageMagick, or ffmpeg is missing, say which one and stop.

## What it needs

| Tool | For | If missing |
| --- | --- | --- |
| Chrome, Chromium, Edge, or Brave | `capture.sh` | set `CHROME_BIN`, or ask the user for screenshots |
| ImageMagick (`magick` or `convert`) | `compose.sh` plain style with labels | falls back to ffmpeg, no labels |
| ffmpeg | `compose.sh` plain style fallback | use `--style arrows`, which needs only Chrome |
| `gh` | step 7 and 8 only | write the draft and skip the command |

## Steps

1. **Say the claim** in one sentence a reviewer can check against the picture: "The unread badge no longer clips the title."

2. **Pick a work folder outside the repo** so a picture never lands in a commit:

   ```bash
   dir="${TMPDIR:-/tmp}/pr-evidence/<short-name>"; mkdir -p "$dir"
   ```

3. **Capture** each still. The page has to be running already. Start the dev server the way the project does, and stop it when you are done if you started it.

   ```bash
   bash scripts/capture.sh http://localhost:5173/inbox "$dir/after.png"
   bash scripts/capture.sh file:///abs/path/mockup.html "$dir/mockup.png" --size 390x844 --theme dark
   ```

   - Same `--size`, `--theme`, and route for every still in a set, or the comparison is not fair.
   - Below 500 wide (a phone), the page is shot inside a frame of that size, because Chrome's window can't go narrower. A page that forbids framing comes out blank. Shoot at 500 or wider if that happens.
   - If the shot shows a spinner or an empty state, add `--wait 2000` and shoot again.
   - A page behind a login shows the login screen, since the browser profile is empty. Use a seeded demo route, or ask the user for the shot.
   - **Before and after:** shoot before, make the change, shoot after. If the fix already landed, build the parent commit in a temporary worktree, shoot it on another port, then remove the worktree:

     ```bash
     git worktree add --detach "$dir/before-tree" <fix-commit>^
     # install, start on a spare port, capture, stop the server
     git worktree remove "$dir/before-tree"
     ```

4. **Compose** one picture from two to four stills. Labels are plain words.

   ```bash
   bash scripts/compose.sh --out "$dir/fix.png" "Before=$dir/before.png" "After=$dir/after.png"
   bash scripts/compose.sh --out "$dir/flow.png" "1 Start=$dir/a.png" "2 Open=$dir/b.png" "3 Done=$dir/c.png"
   ```

   Add `--style arrows` for a lighter board: the stills in one row on a 16:9 canvas, a pill label over each, an arrow between them, the last one outlined, and a still labelled `Before` dimmed. It suits two stills, or three to four narrow ones. Chrome draws it, so it needs no ImageMagick. The board is light (cream) unless you add `--theme dark`. That flag colours the board only. The stills keep whatever theme they were captured in.

   ```bash
   bash scripts/compose.sh --style arrows --out "$dir/fix.png" "Before=$dir/before.png" "After=$dir/after.png"
   ```

   Without `--style`, the default layout keeps the result at or under 16:9: a row if it fits, a 2x2 grid for three or four, a vertical stack otherwise. `--layout 16:9` pads to exactly 16:9. `--layout vertical` forces one column. It also writes `<name>-small.png`.

5. **Look once** at `<name>-small.png`, not the full picture. Check two things:
   - The picture shows the claim. If it does not, say so. Do not post a picture that does not prove the point.
   - No secret, token, email, customer name, or private text is visible. If one is, stop and tell the user what you saw and where.

6. **Write `report.md`** in the work folder: the claim, what changed, commit or branch, the commands you ran, what you checked and the result, and anything you did not test.

7. **Check what `gh` can do** for the target repo. Both are read only:

   ```bash
   gh issue comment --help | grep -q -- '--attach' && echo attach-supported
   gh api repos/<owner>/<repo> --jq '.permissions.push'
   ```

   `--attach` uploads the picture to GitHub as part of the comment. Count on it only when the flag exists and push is `true`. Anything else, including an error, means the user attaches the picture by hand.

8. **Draft**, then stop. Show the user the picture path, the report path, the title and body, and the exact command:

   ```bash
   gh pr comment <N> --repo <owner>/<repo> --body-file "$dir/comment.md" --attach "$dir/fix.png#Before and after"
   ```

   Without attach support, leave `--attach` out and tell the user to drag the picture into the comment box after the text is posted. End with this line:

   **Not posted. Waiting for you.**

9. **After the user says to post**, run that one command and nothing else. Report the link it prints. If it fails, show the error and do not retry with a different upload path.

10. **Clean up** stills you did not use. Leave the final picture and `report.md` until the user has posted.

If your agent host can show a file to the user (a preview pane, a pinned file), use that for the picture and the report. Otherwise print the full paths.

## What the scripts refuse

`capture.sh` matches the whole address, so `http://localhost:x@other.host/` is refused. Chrome runs with every outside name mapped to nothing and all non loopback traffic sent to a dead proxy, so a page cannot load or send anything off the machine. It runs with a temporary profile that is deleted after, and it is stopped after 60 seconds (`PR_EVIDENCE_TIMEOUT`).

`compose.sh` takes PNG and JPEG only and checks the first bytes of each file, so an SVG or script saved as `.png` is refused. Labels are letters, digits, spaces, and `. _ # : / ( ) -` only. Labels use a font already on the machine: a system font file for the plain style (`PR_EVIDENCE_FONT` picks another `.ttf`), the system UI font for the arrows board. No web fonts, no outside scripts.

## Files

| File | What it does |
| --- | --- |
| `scripts/capture.sh` | One still of a local page through headless Chrome |
| `scripts/compose.sh` | Joins labelled stills into one picture plus a small copy |
| `scripts/test.sh` | Checks both scripts and the rules above. Run after edits |
| `assets/fixture-*.png` | Two small pictures the tests use |
