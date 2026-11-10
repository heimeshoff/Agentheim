---
id: infrastructure-d060v
title: The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
status: done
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

## Verifier note (iteration 1)
**REASONS:**
- Check 5 (BC README sync) fails: `readmeDelta` is `[]`, but the diff adds the terminal board's mouse layer. README line 185 ("Tab bar, BC filter and action bar (terminal board, infrastructure-sbk04)" bullet) ends with "...so a later mouse layer (infrastructure-d060v) can hit-test them; no mouse handling exists yet." — stale once this integrates.
- No README bullet records the new behaviour: SGR 1006 on at entry / off on every exit path; left click highlights, second click toggles selection; tab click switches; action-bar click fires the key's effect (only while nothing is selected); wheel scrolls active tab by 3 lines (or reader) without moving highlight; right/middle click, release, motion ignored; mouse inert while capturing input or help open; malformed/truncated reports swallowed.
- Checks 1-4 passed (criteria mapped to tests, lib 886/886, dashboard 1210/1210, scope clean, technical names only).

**SUGGESTED_FIX:** Return a `README_DELTA` with a `replace` op on the infrastructure-sbk04 "Tab bar, BC filter and action bar" bullet dropping "no mouse handling exists yet", plus a new terminal-board mouse bullet listing the rules above. No code change needed.

**ITERATION_HINT:** likely-fixable

## Outcome

Added a mouse layer to the terminal board in `dashboard/tui/mouse.mjs`, wired into `dashboard/tui/shell.mjs` and covered by `dashboard/test/tui-mouse.test.mjs`. SGR 1006 mouse reporting is enabled at entry and disabled on every exit path. A left click highlights a card and a second click toggles selection. A tab click switches tabs. An action-bar click fires the key's effect only while nothing is selected. The wheel scrolls the active tab (or reader) by 3 lines without moving the highlight. Right and middle clicks, release and motion are ignored, the mouse is inert during input capture or help, and malformed reports are swallowed. Iteration 2 added the BC README delta that drops the stale "no mouse handling exists yet" clause and records these rules.
