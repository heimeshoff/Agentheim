---
id: infrastructure-a79w7
title: The terminal board marks blocked cards and shows what the highlighted card waits on and what waits on it
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-rch2v]
blocks: []
tags: [tui, dependencies, kanban]
related_adrs: [0038, 0086]
related_research: []
prior_art: []
---

## Why
Selecting cards to work on is only sensible when the builder can see which ones are blocked and by
what.

## What
A blocked marker on every card with a depends_on that is not done. Highlighting a card marks its
blockers and its dependents, including an indicator when one of them is scrolled out of view. A
legend line explains the glyphs. Dependency logic is imported from
`dashboard/app/board-dependencies.js`.

## Acceptance criteria
- [ ] A render snapshot shows a blocked card, a blocking card and an independent card distinctly.
- [ ] A test asserts the dependency logic is imported from dashboard/app/board-dependencies.js rather than re-implemented.
- [ ] With colour off, the cues are still distinguishable by glyph.
- [ ] A dangling depends_on id shows as blocked.

## Notes
None.

## Outcome

Added dashboard/tui/dependencies.mjs (cue computation; imports resolveHoverDependencies from app/board-dependencies.js; blocked rule mirrors ADR-0038 fail-closed, dangling = blocked). render.mjs draws the cue as the last character of each card cell, the +n off-screen count in column headers, and a legend line; reducer.mjs bodyHeight is now rows-4 to make room for the legend line. Intentional rendering change: board-80x24 and board-120x40 snapshots regenerated (legend line, card cell one column narrower for the cue). New tests in dashboard/test/tui-dependency-cues.test.mjs with a new snapshot dependency-cues-120x24.txt. Full dashboard suite passes (1147). Left for the builder [human-eye]: whether the glyph choice and legend wording read well in a real terminal, with and without colour.
