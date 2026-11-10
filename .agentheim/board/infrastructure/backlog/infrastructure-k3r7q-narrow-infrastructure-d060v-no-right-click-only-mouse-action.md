---
id: infrastructure-k3r7q
title: Narrow infrastructure-d060v - no right-click-only mouse action (Herdr keeps right-click)
status: backlog
type: chore
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-h8w2n]
blocks: []
tags: [tui, mouse, herdr, refine]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-h8w2n]
---

## Why
The h8w2n probe (ADR-0086 amendment 2026-11-10) found that in a Herdr pane SGR left click and wheel reach a Node child, but right-click does not: Herdr opens its own context menu and never forwards it. In plain Windows Terminal right-click did arrive. Mouse is therefore NOT keyboard-only anywhere, but right-click cannot carry behaviour.

## What
This narrows infrastructure-d060v (a REFINE note for it; do not build anything here). When d060v is refined/promoted:
- Its scope stays: click highlights a card, click on a highlighted card toggles selection, wheel scrolls the column under the pointer, resize re-lays-out. These are all confirmed available in both Windows Terminal and a Herdr pane.
- Add a constraint: no action may be reachable ONLY by right-click. Every right-click affordance (if any is ever wanted) needs a keyboard or left-click equivalent. Ignore right-click events without error where they do arrive.
- Replace its Notes line "In backlog until the spike reports..." with a pointer to the ADR-0086 amendment (spike done; the dependency on h8w2n is satisfied).
- Its "Where the spike shows mouse passthrough fails, degrade to keyboard-only" clause becomes a defensive fallback only; mouse reporting (`?1000h ?1006h`) is switched on in both environments.

## Acceptance criteria
- [ ] infrastructure-d060v's body states the no-right-click-only rule and cites the ADR-0086 amendment (2026-11-10, infrastructure-h8w2n).
- [ ] d060v's stale "in backlog until the spike reports" note is replaced.