---
id: infrastructure-h8w2n
title: Builder runs the interactive TUI terminal probe and records verdicts
status: backlog
type: chore
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-d060v]
tags: [tui, herdr, spike]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-mg284]
---

## Why
infrastructure-mg284 was a partial run: an agent cannot press keys, click or drag. SGR mouse reporting
(1000/1006) under ConPTY, real-keyboard decoding and real-window resize were left PENDING, outside and
inside a Herdr pane. The mouse slice cannot be built honestly until these are observed.

## What
Run `node scripts/spikes/tui-terminal-probe.mjs` from the repo root twice: once in plain Windows Terminal,
once in a Herdr pane. Follow its four on-screen stages (keys, mouse, resize, osc52). Paste both
`===== VERDICT =====` blocks and the filled yes/no template into a findings note; amend ADR-0086's residual
unknowns 1 and 2 (mouse halves) accordingly. If mouse reports do NOT arrive in either place, name the
mitigation (keyboard-only v1, disable mouse stage) and report a follow-up. Then delete
`scripts/spikes/tui-terminal-probe.mjs`.

## Acceptance criteria
- [ ] VERDICT blocks for both environments are recorded.
- [ ] ADR-0086 residual unknowns 1 and 2 are closed or amended.
- [ ] The throwaway probe script is deleted.

## Notes
Builder-run (needs a human at the keyboard and mouse). Not a worker task.