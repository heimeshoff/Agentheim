---
id: infrastructure-mg284
title: Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting
status: doing
type: spike
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-d060v, infrastructure-mqbhr]
tags: [tui, herdr, spike]
related_adrs: [0082, 0086, 0065]
related_research: []
prior_art: []
---

## Why
ADR-0086 (terminal kanban board) rests on assumptions about Herdr panes and Windows terminals
that no documentation confirms. Two later slices (mouse, launching beside the board) cannot be
built honestly until these are observed on a live install.

## What
A throwaway Node probe, run in Windows Terminal and inside a real Herdr pane on the builder's
machine. Record one verdict per item, and amend ADR-0086 wherever a finding contradicts it.

Probe:
- raw-mode key input and SGR mouse reporting (1000/1006) under ConPTY, outside and inside a Herdr pane
- terminal resize events reaching the Node child inside a Herdr pane
- OSC 52 clipboard passthrough inside a Herdr pane
- whether HERDR_PANE_ID / HERDR_TAB_ID / HERDR_WORKSPACE_ID exist and survive the chain
  shim -> launch.mjs -> board process
- `pane split --pane <id>` targeting a pane that is NOT focused, then `agent start` into it
- `pane neighbor` when there is no neighbour, and `pane get` on a closed pane id
- `--focus` versus no focus on the session pane (record what each does; the builder picks)

If, mid-spike, the mitigation is already known and cheap, record it and stop.

## Acceptance criteria
- [ ] A findings note exists with one verdict per probe item and the raw command output behind it.
- [ ] ADR-0086 is amended, or explicitly confirmed, for every finding.
- [ ] Every negative finding names a mitigation and has a follow-up backlog item reported.

## Notes
Needs a live Herdr on the builder's machine (Herdr 0.9.0; the binary is not on Git Bash PATH).
Findings feed the mouse slice and the beside-the-board launch slice, which wait in backlog on this.
