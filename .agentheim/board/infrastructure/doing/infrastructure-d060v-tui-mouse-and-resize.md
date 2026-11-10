---
id: infrastructure-d060v
title: The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-rch2v, infrastructure-mg284, infrastructure-h8w2n, infrastructure-sbk04]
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
SGR 1006 mouse reporting (`?1000h ?1006h`), switched on in both plain Windows Terminal and a Herdr
pane: click highlights a card, click on a highlighted card toggles selection, click on a tab
switches to it, click on an action-bar button fires that action, wheel scrolls the active tab. Resize re-renders at the new size. All four are confirmed available in
both environments (ADR-0086 amendment 2026-11-10, infrastructure-h8w2n).

Constraint (same amendment): no action may be reachable only by right-click. Herdr consumes
right-click for its own context menu and never forwards it, so any right-click affordance needs a
keyboard or left-click equivalent. Where right-click events do arrive (plain Windows Terminal),
ignore them without error.

Degrading to keyboard-only is a defensive fallback only (for example, a mouse report that fails to
parse), not an expected path: the probe found mouse passthrough working in both environments.

## Acceptance criteria
- [ ] Reducer tests map click coordinates to the right card across at least two layouts.
- [ ] Wheel events scroll the active tab.
- [ ] A click on a tab in the tab bar switches to that tab, and a click on an action-bar button fires the same effect as its key (reducer test).
- [ ] A resize event re-renders at the new size and keeps the highlight on the same card.
- [ ] Mouse reporting is switched off on every exit path (fake tty).
- [ ] A right-click report (press and release) changes no state and throws nothing (reducer test); no action is bound only to right-click.
- [ ] A malformed or truncated SGR mouse report is ignored without error, and keyboard input keeps working (reducer test).
- [ ] Click and wheel work inside a Herdr pane. [human-eye]

## Notes
The mouse-passthrough spike is done: ADR-0086 amendment (2026-11-10, infrastructure-h8w2n) records
yes for SGR left click, wheel, raw keys and resize in both Windows Terminal and a Herdr pane; the
one gap is right-click inside Herdr. The dependency on infrastructure-h8w2n is satisfied.
Narrowed by infrastructure-k3r7q. Retargeted to the tabbed one-column layout of infrastructure-sbk04
(depends on it): hit-testing maps tabs, one-row cards and action-bar buttons, not four columns.
