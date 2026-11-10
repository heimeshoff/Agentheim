---
id: infrastructure-m70rr
title: A capture prompt line on the terminal board launches a modeling session from typed text
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-c6q8x]
blocks: []
tags: [tui, capture, prompt]
related_adrs: [0086, 0017]
related_research: []
prior_art: []
---

## Why
An idea that comes up while looking at the board should be capturable from the board, as the web
board's prompt bar allows.

## What
A key opens a one-line input with the usual editing keys. Enter emits one
`/agentheim:modeling <text>` launch effect through the shared command builder and the board's
effect interpreter; Esc cancels. While the input is open, board keys are not interpreted.

## Acceptance criteria
- [ ] Reducer tests cover typing, backspace, cursor movement and Esc.
- [ ] Enter emits exactly one capture effect carrying the typed text verbatim, including quotes.
- [ ] An empty line emits nothing.
- [ ] The command text is identical to what the web board produces for the same input.
- [ ] Typing q or space in the input does not quit or toggle selection.

## Notes
Launches through whichever interpreter exists when this is worked (clipboard, or Herdr once the
beside-the-board slice has shipped).
