# pr-evidence skill

## Problem

Wayne has a personal `pr-evidence` skill that makes before and after pictures for issues and PRs. He wants a version in builder-skills that works for anyone and is safe to run. The personal copy was tied to Threadbear, and its own test run failed 14 of 45 checks because ImageMagick could not find a font by name.

## Scope

- Add `skills/pr-evidence` with `capture.sh`, `compose.sh`, and `test.sh`, registered in every list `npm run check` reads, in the Sharing group.
- No Threadbear tools in the skill text. Any agent that reads a `SKILL.md` can follow it.
- Fix the label font: look for a font file on the machine, fall back to no labels with a message.
- Tighten inputs: match the whole capture address, refuse `file://` network shares, check the first bytes of every still, refuse paths ImageMagick reads as patterns.
- Find Chrome, Chromium, Edge, or Brave on macOS and Linux. Stop Chrome after 60 seconds. Check the port before shooting.
- Phone sized captures: Chrome's window cannot go under 500 wide, so shoot those inside a frame.
- `--style arrows`: a 16:9 board with pill labels, arrows, a dimmed Before and an outlined last still, drawn by Chrome with the system font.
- README section with install and usage.
- Port the same script fixes to Wayne's local copy.

## Out of scope

Video or screen recording. Uploading to any image host. Windows without bash. Committing, pushing, or an npm release.

## Verify

- `bash skills/pr-evidence/scripts/test.sh` passes with 0 failed.
- `npm run check` has 0 errors.
- Three demo sets (before and after, mockup beside build at phone size, three steps) render and were looked at.
- A captured page cannot reach a public address: tested with a fetch to an IP literal under the capture flags.
