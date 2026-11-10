---
id: infrastructure-d060v
title: The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
status: backlog
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-rch2v, infrastructure-mg284, infrastructure-h8w2n]
blocks: []
tags: [tui, mouse, resize]
related_adrs: [0086]
related_research: []
prior_art: []
---

## Why
Keyboard is the primary way to drive the board, but the builder wants the mouse to work where the
terminal allows it, and a Herdr pane changes size whenever a session opens beside it.

## What
SGR 1006 mouse reporting: click highlights a card, click on a highlighted card toggles selection,
wheel scrolls the column under the pointer. Resize re-renders at the new size. Where the spike
shows mouse passthrough fails, degrade to keyboard-only without error.

## Acceptance criteria
- [ ] Reducer tests map click coordinates to the right card across at least two layouts.
- [ ] Wheel events scroll the column under the pointer.
- [ ] A resize event re-renders at the new size and keeps the highlight on the same card.
- [ ] Mouse reporting is switched off on every exit path (fake tty).
- [ ] Click and wheel work inside a Herdr pane. [human-eye]

## Notes
In backlog until the spike reports whether a Herdr pane on Windows passes mouse reporting and
resize through to a Node child.
