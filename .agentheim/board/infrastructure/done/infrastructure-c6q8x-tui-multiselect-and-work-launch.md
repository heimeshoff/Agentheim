---
id: infrastructure-c6q8x
title: The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [agentic-workflow-vfdhc, infrastructure-rch2v]
blocks: [infrastructure-mqbhr, infrastructure-fq5hh, infrastructure-m70rr]
tags: [tui, multiselect, launch, clipboard]
related_adrs: [0071, 0017, 0086]
related_research: []
prior_art: []
---

## Why
The builder wants to select several tasks and work on only those, together, in one session.

## What
- Space toggles selection on the highlighted card; a key selects or clears the whole column;
  Esc clears the selection. Selection survives a live refresh by id.
- An action line shows the count each action applies to, e.g. `work 3 of 5`.
- The work action emits ONE `/agentheim:work <eligible ids>` launch effect; ineligible cards stay
  selected; with nothing eligible it emits nothing and says why.
- With nothing selected, an action applies to the highlighted card.
- Refine, promote and dismiss act on the highlighted card only (one id) in this slice.
- Effect interpreter for the no-bridge case: copy the command to the clipboard (win32 PowerShell
  Set-Clipboard, macOS pbcopy, Linux wl-copy / xclip / xsel, then OSC 52, then print in the status
  line). The board never moves a task file (ADR-0017).

## Acceptance criteria
- [ ] 5 selected with 3 eligible emits exactly one work effect carrying exactly those 3 ids.
- [ ] The 2 ineligible cards remain selected afterwards.
- [ ] Zero eligible emits no effect and shows a message.
- [ ] The clipboard interpreter picks the right command per platform (injected platform and spawn) and reaches the OSC 52 and status-line fallbacks when each earlier one fails.
- [ ] Modeling effects in this slice carry exactly one id.
- [ ] A test asserts no write or rename under .agentheim/.
- [ ] A selected card is distinguishable from the highlighted card without colour (glyph).

## Notes
Command text and eligibility come from dashboard/app/modeling-command.js and
dashboard/app/selection-actions.js — import them, do not re-implement.

## Outcome

Terminal board multi-select and work launch (slice 2 of ADR-0086).

- `dashboard/tui/reducer.mjs`: state gains `selection` (ids) and `message`; keys `space`, `column`, `escape`, `work`, `refine`, `promote`, `dismiss`; a `status` event. Eligibility via `eligibleFor` and command text via `workCommandFor`/`refineCommandFor`/`promoteCommandFor`/`dismissCommandFor` (imported, not re-implemented). Work emits ONE `{type:'launch', action, ids, command}` with only the eligible ids and keeps ineligible ones selected; zero eligible emits nothing and sets a message. Refine/promote/dismiss emit exactly one id (the highlighted card). Selection is pruned to still-existing ids on refresh.
- `dashboard/tui/clipboard.mjs`: `copyToClipboard(text, {platform, spawn, osc52})` — per-platform command chain, then OSC 52, then `via:'status'`; `windowsHide: true`.
- `dashboard/tui/shell.mjs`: decodes space/a/w/r/p/x and a lone Esc byte; interprets launch effects with the clipboard (new injectable `platform`/`spawn` options) and shows the result in the status line.
- `dashboard/tui/render.mjs`: `*` selection glyph in the second marker cell (`>*` highlighted+selected), action line (`N selected  work X of N`) and message in the footer; footer help text shortened.
- Snapshots `board-80x24.txt` / `board-120x40.txt` were regenerated intentionally (footer help text changed only).
- Tests: `dashboard/test/tui-select-launch.test.mjs` (11) — drive the reducer and the shell (fake tty, recording spawn) for 5-selected/3-eligible, ineligible-stay-selected, zero-eligible, per-platform commands, OSC 52 and status fallbacks, one-id modeling effects, glyph, and a real-tree run asserting nothing under `.agentheim/` changes. Full suites: dashboard 1141 pass, lib 878 pass.
