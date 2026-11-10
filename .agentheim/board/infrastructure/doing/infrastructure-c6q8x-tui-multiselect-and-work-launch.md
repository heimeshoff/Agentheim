---
id: infrastructure-c6q8x
title: The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command
status: doing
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
