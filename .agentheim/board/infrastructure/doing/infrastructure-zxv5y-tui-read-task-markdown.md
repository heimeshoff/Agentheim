---
id: infrastructure-zxv5y
title: The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-rch2v]
blocks: []
tags: [tui, reader, markdown]
related_adrs: [0086, 0017]
related_research: []
prior_art: []
---

## Why
Deciding whether to refine, promote or work a card needs its why, what and acceptance criteria.
The builder should not have to leave the board or open the browser to read them.

## What
- Enter on a card opens a reader view; Esc or q returns to the board with highlight and selection
  intact; arrows, PageUp/PageDown, Home/End scroll.
- Extract the root-confined path resolver behind `/api/doc` into a shared function used by both the
  route and the board.
- A small markdown-to-lines renderer for the terminal: headings, lists, checkboxes, code fences,
  emphasis, links, wrapped to the pane width. (`marked` is bundled for the browser only.)

## Acceptance criteria
- [ ] The /api/doc tests pass unchanged.
- [ ] A `..` path escape is rejected by the shared resolver.
- [ ] Renderer snapshots cover each supported element and wrapping at two widths.
- [ ] Reducer tests cover open, scroll and close, and that selection survives a round trip.
- [ ] A task reads comfortably in a Herdr pane. [human-eye]

## Notes
Frontmatter is shown as a compact header (id, type, status, depends_on), not raw YAML.
