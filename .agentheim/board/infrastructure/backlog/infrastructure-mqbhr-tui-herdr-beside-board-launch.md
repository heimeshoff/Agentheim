---
id: infrastructure-mqbhr
title: The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time
status: backlog
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-zvzed, infrastructure-c6q8x, infrastructure-mg284]
blocks: []
tags: [tui, herdr, launch]
related_adrs: [0082, 0086]
related_research: []
prior_art: []
---

## Why
Today's Herdr launch splits the focused pane to the right. Fired from the board, that pane is the
board itself, so it would halve on every launch. The builder wants the board to keep its pane and
sessions to open beside it.

## What
A Herdr effect interpreter on `lib/herdr-launch.mjs`, used when Herdr is the selected bridge:
- first launch: split the board pane (HERDR_PANE_ID) to the right and start the agent there; that
  pane becomes the session anchor
- later launches: split the anchor downward, never the board pane; the anchor advances
- a closed anchor is detected (`pane get`), then recovered via the board's right neighbour, else
  the first-launch rule runs again
- HERDR_PANE_ID unset: fall back to the ADR-0082 topology
- bridge kind vscode or none: clipboard

## Acceptance criteria
- [ ] With an injected spawn, launch 1 uses --pane <board pane> and --direction right.
- [ ] Launch 2 uses --pane <first session pane> and --direction down, and no later argv names the board pane as a split target while an anchor is alive.
- [ ] A closed anchor triggers the neighbour fallback, then the first-launch rule.
- [ ] An unset HERDR_PANE_ID takes the ADR-0082 path.
- [ ] A non-Herdr bridge selection falls to the clipboard.
- [ ] In a real Herdr, the board keeps its width through three launches. [human-eye]

## Notes
In backlog until the spike settles the pane env variables, non-focused split targeting,
pane get / pane neighbor behaviour and the focus choice. The topology above is ADR-0086 §3's
proposal and may be amended by the spike.
