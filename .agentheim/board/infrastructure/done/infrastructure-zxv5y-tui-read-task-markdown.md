---
id: infrastructure-zxv5y
title: The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable
status: done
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

## Merge-conflict note (iteration 1)

- **Sibling:** infrastructure-a79w7 (integrated), with infrastructure-fq5hh resolving its own render.mjs conflict ahead of this one — zxv5y's resolve dispatch is deferred until fq5hh lands so it resolves once, against the final base.
- **Resolution allow-list:** dashboard/tui/render.mjs (re-derived after fq5hh landed)
- **New base SHA:** b868c76230289237dcf15ea12943e09c54c28afb
- **Salvage:** .agentheim/salvage/infrastructure-zxv5y-merge-conflict.patch

## Outcome
Terminal board reader view delivered. New modules: `dashboard/doc-resolve.mjs` (`resolveDocFile(root, rawPath)` -> 200/400/403/404, wraps the existing `resolveInRoot` guard; `handleDoc` in `read-api.mjs` now delegates to it with identical status codes and messages, existing /api/doc tests pass unchanged), `dashboard/tui/markdown.mjs` (markdown to wrapped `{text, style}` lines), `dashboard/tui/reader.mjs` (frontmatter split, reader lines, scroll bounds, `loadDoc`), `dashboard/tui/reader-render.mjs`. Wiring is small: reducer gains `reader` state, `enter` key, `doc` event and a reader key branch; render delegates when `state.reader` is set; shell decodes Enter/PageUp/PageDown/Home/End, interprets the `open-doc` effect via `loadDoc`, and Ctrl-C exits even from the reader. File reading lives in reader.mjs because an existing test forbids `node:fs` in shell.mjs. Tests: `dashboard/test/tui-reader.test.mjs` (resolver `..` rejection, each markdown element, snapshots at two widths, reducer open/scroll/close, selection round trip, shell end-to-end incl. an escaping ticket path refused). Merge resolution: the only conflict was the import block of `dashboard/tui/render.mjs`; resolved by keeping all imports (renderReader, verbCountsHint, dependencyCues/LEGEND, selectedTicket) - the sibling's dependency cues, LEGEND line, bodyHeight rows-4 and per-verb action line are untouched and the reader delegation remains. No test or snapshot needed changing. After the merge: dashboard suite 1162 pass, lib 886 pass, 0 failures. Left for the builder [human-eye]: comfort of reading a task in a Herdr pane. Emphasis markers are stripped (no inline bold/italic ANSI); styling is per line.
