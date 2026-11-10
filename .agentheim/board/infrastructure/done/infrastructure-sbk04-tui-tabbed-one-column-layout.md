---
id: infrastructure-sbk04
title: The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-k7w2r, infrastructure-p9d4m, infrastructure-a79w7]
blocks: [infrastructure-d060v]
tags: [tui, layout]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-k7w2r, infrastructure-p9d4m, infrastructure-a79w7, infrastructure-rch2v]
---

## Why
Four side-by-side columns leave each column about a quarter of the pane. Titles then wrap over
several lines and the id and type do not fit. The builder wants the layout from their mock-up
(`.agentheim/knowledge/contexts/infrastructure/mockups/tui-tabbed-board-2026-11-10.png`, from another project's board). A tab bar across the
top names the columns with their counts. Below it, one column fills the full width, with one row per
task and the title on the right.

## What
Replace the four-column body (`dashboard/tui/layout.mjs` `columnWidths`/`layoutColumn`,
`render.mjs`) with a tabbed, single-column layout. Target shape:

```
agentheim · <project>                                         BC: all (b)
Backlog 10 │ Todo 0 │ Doing 0 │ Done 219
────────────────────────────────────────────────────────────────────────
design-system
[ ]  design-system-h7c2w     refactor  §26 Screens 1, 4 and 5 build the hea…
infrastructure
[ ]  infrastructure-a9x4p    bug       Live verification of the autoheal s…
moments
[ ]  moments-tnb8y           feature   Give a gesture on a shared perspect…  ⛓ 1
...
── ▲ needs: ✓ design-system-b7x4k ──────────────────────────────────────
                                   [Refine] [Promote] [Work]   ? help
```

- **Title line:** `agentheim · <project name>` on the left. The BC filter state sits on the right
  (see below).
- **Tab bar:** one tab per lifecycle column, in `COLUMN_ORDER`, showing the label and its card
  count (`Backlog 10 │ Todo 0 │ Doing 0 │ Done 219`). The active tab is reverse video. Left/Right
  switch tabs, and each tab remembers its own highlighted row and scroll. Then a rule line.
- **Body:** only the active tab's cards, at full width, grouped under BC header lines (bold or BC
  colour, as today). Each card is exactly one row: checkbox `[ ]`/`[*]`, dependency mark, id
  (padded to a shared id column), type (padded), then the title, truncated with an ellipsis to fit.
  A dependency count sits on the far right. Title wrapping and the blank gap line between cards
  (infrastructure-k7w2r) go away. Up/Down move one card, and scrolling keeps the highlight in view,
  with the BC header above the first visible card kept visible as today.
- **Dependency count:** a card with a non-empty `depends_on` shows `⛓ N` at the right edge
  (N = number of depends_on ids). The `!`/`<`/`>` marks and their colours stay
  (infrastructure-a79w7). The column-header `+n` hidden-related count moves onto the active tab.
- **Dependency footer line:** a rule line above the footer shows the highlighted card's
  dependencies: `▲ needs: ✓ <id> <id> …`, with ✓ marking a done id and the plain id for one not
  done. A dangling id is marked as missing. A card with no dependencies shows a plain rule.
- **Action bar (bottom line, right-aligned):** context-sensitive bracketed hints listing only the
  verbs that apply to the current selection, or to the highlighted card when nothing is selected
  (eligibility from the shared `eligibleFor`). Examples: `[Refine] [Promote]` on a backlog card,
  `[Work]` on a ready todo card, then `? help`. They are shaped as click targets for
  infrastructure-d060v. Status messages, the selection count line and the capture input line
  still take over the footer as today.
- **BC filter (`b`):** each press cycles all → each BC alphabetically → all. The title line shows
  `BC: all (b)` or `BC: <bc> (b)`. It filters every tab, and the tab counts reflect the filter.
  The selection survives filtering (a hidden selected card stays selected and still counts).
  The help box documents `b`, and `?` is added as an alias for help.

Rendering stays pure (`render(state,{cols,rows,color}) -> string[]`, exactly `rows` lines of `cols`
visible cells). The renderer is now Unicode-aware. Every glyph used (`·`, `│`, `─`, `…`, `▲`, `✓`,
`⛓`) must count as one cell in the width math. Where the terminal's width for a glyph is in doubt
(`⛓` is emoji-adjacent), pick a narrow substitute; with NO_COLOR the layout must still read
correctly from text alone.

## Acceptance criteria
- [ ] Render tests: line 2 is a tab bar listing every column with its count, and the active tab is reverse video.
- [ ] Left/Right switch the active tab. Each tab keeps its own highlighted row and scroll, and switching back restores them (reducer test).
- [ ] Only the active tab's cards render, full width, grouped under BC header lines. Each card is exactly one row holding checkbox, dependency mark, id, type and title, in that order, with id and type aligned across rows.
- [ ] A title longer than the space left is truncated with an ellipsis, and no card spans more than one line.
- [ ] A card with N depends_on ids shows `⛓ N` (or the chosen narrow glyph) at its right edge. A card without dependencies shows nothing there.
- [ ] The dependency footer line lists the highlighted card's depends_on ids, marking done ids with ✓ and dangling ids as missing. It shows a plain rule when there are none.
- [ ] The action bar lists only the verbs `eligibleFor` allows for the selection or the highlighted card (e.g. Refine and Promote on a backlog card, Work on a ready todo card, none for an ineligible card), followed by `? help`.
- [ ] `b` cycles the BC filter all → each BC → all. The title line shows the current filter, the body and the tab counts reflect it, and the selection survives a filter change.
- [ ] `?` opens help like `h`. The help box documents `b` and `?`, and the decoded-key-is-documented test stays green.
- [ ] Every rendered line is exactly `cols` cells wide, including lines with the non-ASCII glyphs, at at least two widths (e.g. 80 and 140).
- [ ] With NO_COLOR the active tab and the highlight are still distinguishable (reverse video), and every mark is still present as text.
- [ ] The live refresh keeps the highlight on the same card by id, and a resize re-lays-out without losing it (existing behaviour, re-asserted for the new layout).
- [ ] The layout matches the builder's mock-up in a real terminal / Herdr pane. [human-eye]

## Notes
- Mock-up: `.agentheim/knowledge/contexts/infrastructure/mockups/tui-tabbed-board-2026-11-10.png`. It shows a German-language
  board from another project. Labels here stay in English (`needs:`, `help`, `all`).
- The Herdr session status in the mock-up's title line (`w4:p1 claude · idle`) is deliberately out
  of scope. The builder excluded it; capture it separately if wanted, after infrastructure-mqbhr.
- Supersedes the README's "Card layout (terminal board)" bullet (wrapped multi-line titles, gap
  lines) and the column-header `+n` placement in "Dependency cues". Report a README delta that
  replaces those bullets in place.
- infrastructure-d060v (mouse and resize) now depends on this task, because its click hit-testing
  targets this layout: tabs, rows and action-bar buttons.
- Files: `dashboard/tui/layout.mjs`, `render.mjs`, `reducer.mjs` (tab and filter state,
  `bodyHeight` now subtracts title, tab bar, rule, dependency line and footer), `help.mjs`,
  `shell.mjs` (`b`, `?` key decoding), `dependencies.mjs` (the count helper).

## Outcome

The terminal board's four side-by-side columns are replaced by the builder's mock-up layout. `dashboard/tui/layout.mjs` drops `columnWidths`/`wrapText`/gap lines and gains Unicode-aware cell math (`cellWidth`, `truncateCells`, `fitCells`), one-row card text (`cardText`, `columnMetrics` with shared id/type columns and a right-hand `⛓ N` zone) and `layoutColumn(tickets)` (BC headers + one line per card). `render.mjs` draws the title line with `BC: all (b)`, the tab bar (active tab reverse video, counts reflect the filter, `+n` hidden-related on the active tab), the rule, the single column, the `▲ needs: ✓ … ? … (missing)` rule and the right-aligned action bar (`[Refine] [Promote] [Work] ? help`, from `eligibleFor`; dismiss stays key-only). It exports `tabRanges` and `actionBarRanges` as pure hit-test helpers for infrastructure-d060v (no mouse handling added). `reducer.mjs` gains `bc` filter state, the `filter` key (all -> each BC alphabetically -> all, highlight re-anchored by id per tab, selection untouched, a vanished BC drops the filter on refresh), `visibleTickets`, and `bodyHeight` = rows - 5. `shell.mjs` decodes `b` and `?`; `help.mjs` documents `b`, `?`, tab switching, `⛓ n` and the needs rule. `dependencies.mjs` gains `needsText`.

Decisions worth knowing: the glyph `⛓` (U+26D3) is kept because it is a single-cell BMP character with East Asian Width Neutral and no VS16 is emitted; it is exported as `CHAIN` from layout.mjs, so substituting a narrower glyph is a one-line change if a terminal disagrees. The action bar lists only Refine/Promote/Work (the mock-up trio); Dismiss remains available via `x`. A missing dependency reads `? <id> (missing)`.

Tests: new `dashboard/test/tui-tabbed-layout.test.mjs` (19 tests: tab bar and reverse video, per-tab row/scroll memory, one-row aligned cards, ellipsis, `⛓ N`, needs rule, action bar, filter cycle/selection, `b`/`?` decoding and help, exact cell widths at 80x24, 140x30 and 40x12 with and without colour, wide CJK titles, NO_COLOR, live refresh and resize). Existing tests that pinned the four-column / wrapped / gapped layout (`tui-board`, `tui-dependency-cues`, `tui-help-layout`, `tui-reader`, `tui-select-launch`, and the three snapshots) were updated to the new layout rather than deleted. Full `node --test test/*.test.mjs` run: 1195 pass, 0 fail. The criterion "matches the builder's mock-up in a real terminal / Herdr pane" is [human-eye] and remains for the builder.
