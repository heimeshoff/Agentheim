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
Two steps, done by different people.

**Step 1: the builder observes (before promotion).** Run `node scripts/spikes/tui-terminal-probe.mjs` from
the repo root twice: (A) in plain Windows Terminal, no Herdr; (B) in a Herdr pane. Follow the four stages
(keys, mouse, resize, osc52); `q` moves on, `y`/`n` answers the last one. Paste each run's
`===== VERDICT =====` JSON block and its filled yes/no template under `## Findings` below, or paste them to
the conductor, who writes them in. Run A's `where` reads `NOT in a herdr pane`; run B's reads `herdr pane <id>`.

**Step 2: a worker records the outcome (after promotion).** Using only the pasted Findings (the worker
never runs the probe):
- Add a dated amendment to ADR-0086 that gives a yes/no per environment for SGR click, SGR wheel,
  real-keyboard raw keys and real-window resize. It closes the mouse halves of residual unknowns 1 and 2
  and takes mouse off the earlier amendment's "Still open" list.
- If any mouse verdict is `no`, the amendment names the mitigation for that environment: keyboard-only,
  with mouse reporting (`?1000h ?1006h`) never switched on there. The worker reports a follow-up that
  narrows infrastructure-d060v to match.
- Delete `scripts/spikes/tui-terminal-probe.mjs`, and `scripts/spikes/` too if it is then empty.

## Acceptance criteria
- [ ] `## Findings` holds two VERDICT JSON blocks: one whose `where` is `NOT in a herdr pane` and one whose `where` starts with `herdr pane`.
- [ ] ADR-0086 has a new dated amendment citing infrastructure-h8w2n, with a yes/no per environment for SGR click, SGR wheel, raw keys and resize.
- [ ] Mouse no longer appears as open in ADR-0086; any `no` mouse verdict has a named mitigation and a reported follow-up for infrastructure-d060v.
- [ ] `scripts/spikes/tui-terminal-probe.mjs` no longer exists, and nothing outside `.agentheim/` refers to it (grep).
- [ ] `node --test lib/test/*.test.mjs` stays green (no production code changes).

## Notes
Readiness gate: this task stays in `backlog/` until `## Findings` holds both VERDICT blocks. Step 1 needs a
person at the keyboard and mouse, and an agent cannot do it (see infrastructure-mg284's partial-run note).
Once the blocks are in, step 2 is mechanical worker work, so promote it then.

If a verdict block is missing a field or a stage was skipped (`osc52_pasted: null`, `mouse_events_total: 0`
after the builder says they did click), the worker records what is there, flags the gap in the amendment,
and stops. It does not re-run the probe or guess.

## Findings
_Pending: the builder pastes run A (Windows Terminal) and run B (Herdr pane) here._