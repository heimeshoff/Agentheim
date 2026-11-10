---
id: infrastructure-p9d4m
title: Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with >
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-k7w2r]
blocks: []
tags: [tui, selection, dependencies, kanban]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-k7w2r, infrastructure-c6q8x, infrastructure-a79w7, infrastructure-rch2v]
---

## Why
Builder feedback after trying the help-box / layout slice (infrastructure-k7w2r): the highlighted
card does not need a `>` chevron because it is already highlighted; the chevron reads better as the
"this task depends on the highlighted one" mark than `)`; and selection should look like a checkbox.

## What
- **No cursor chevron.** The highlighted card is marked only by its highlight (reverse video,
  covering all its lines). Remove the `>` cursor marker.
- **Checkbox on every card.** Every card (every card is selectable) starts with `[ ]`, or `[*]` when
  selected — replacing the `*` selected marker. The checkbox sits on the card's first line only;
  continuation lines of a wrapped title indent to align under the title text.
- **Dependency marks after the checkbox:** `!` blocked, `<` the highlighted card depends on this one,
  and **`>` this task depends on the highlighted one** (replacing `)`). Whole-card colours unchanged.
- **NO_COLOR (builder decision):** NO_COLOR suppresses COLOUR only. Reverse video (and bold/dim,
  if used) are still emitted with colour off, so the highlighted card stays visible. The earlier
  rch2v rule "with NO_COLOR set, the output contains no SGR colour codes" stays true for colour
  codes (30-37, 90-97, 40-47, 100-107, 38;…, 48;…); tests asserting "no SGR at all" are narrowed
  to "no colour SGR" and must still fail if a colour code leaks.
- Update the help box (`dashboard/tui/help.mjs`) to describe `[ ]` / `[*]`, the highlight, and the
  `>` / `<` / `!` marks in plain words; the fail-closed help-coverage test stays green.

## Acceptance criteria
- [ ] No `>` cursor marker is rendered for the highlighted card; the highlight alone (reverse video) marks it, with colour on AND with NO_COLOR (render tests).
- [ ] Every card's first line starts with `[ ]`, or `[*]` when selected; wrapped continuation lines align under the title (render + snapshot tests).
- [ ] A card that depends on the highlighted card shows `>`; `)` is no longer rendered anywhere; `<` and `!` unchanged (render tests).
- [ ] With NO_COLOR set, the output contains no colour SGR codes but does contain the reverse-video code for the highlighted card; a test fails if a colour code leaks (shell/runBoard test).
- [ ] The help box describes the checkbox, the highlight and the `>` / `<` / `!` marks in plain words.
- [ ] Existing selection, launch, reader, capture and dependency-logic tests stay green; adjust only what the new markers legitimately change, and say which in OUTCOME.
- [ ] The cards read clearly in a real Herdr pane. [human-eye]

## Notes
Update the infrastructure README terminal-board bullets via README_DELTA `replace` ops (copy each
current bullet verbatim into `expected`): "Card layout (terminal board)" (cursor `>`, selected `*`),
"Dependency cues (terminal board)" (`)`), "Board selection (terminal board)" (`*` glyph / `>`
highlight), and the "Terminal board" bullet's NO_COLOR wording if it says no SGR at all.

## Outcome
Terminal board cards: every card's first line starts with `[ ]` (or `[*]` when selected), followed by the one-cell dependency mark (`!` blocked, `<` the highlighted card depends on this, `>` this depends on the highlighted one, `)` removed) and a space; wrapped continuation lines indent 5 cells under the title (`PREFIX` 3 -> 5 in `dashboard/tui/layout.mjs`). The `>` cursor chevron is removed from `render.mjs`; the reverse-video highlight alone marks the card. `palette.mjs` `paint` now keeps the `select` (reverse video) style when colour is off (NO_COLOR suppresses colour only); `overlayHelp` strips SGR from its plain underlay so the help box can still be sliced in by column. `help.mjs` MARK_ITEMS now describe `[ ]`/`[*]` and the highlight; `dependencies.mjs` CUE.dependent is `>`.

Tests adjusted because the markers legitimately changed (colour-off output now carries reverse video, so positional assertions strip SGR first): tui-board.test.mjs (snapshot test, scroll-highlight test, NO_COLOR render test and runBoard NO_COLOR test narrowed from "no SGR" to "no colour SGR" - a COLOUR_SGR regex covering 30-37, 90-97, 40-47, 100-107, 38;/48; - and each now also asserts the reverse-video code is present; the detector is itself checked against colour-on output), tui-dependency-cues.test.mjs (`)` -> `>`, colour-off test narrowed), tui-help-layout.test.mjs (cue, wrap and scroll-visibility tests), tui-select-launch.test.mjs (selected-glyph test). One test added: help box describes checkbox, highlight and the `>` `<` `!` marks, and `)` is gone. Snapshots regenerated deliberately (UPDATE_SNAPSHOTS=1): board-80x24.txt, board-120x40.txt, dependency-cues-120x24.txt (reader-md snapshots show only a CRLF phantom, content unchanged). Full dashboard suite: 1178 pass, 0 fail.

Left for the builder: [human-eye] the cards read clearly in a real Herdr pane.
