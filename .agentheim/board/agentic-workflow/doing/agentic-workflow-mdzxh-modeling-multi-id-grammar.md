---
id: agentic-workflow-mdzxh
title: The modeling skill accepts several task ids for refine, promote and dismiss, handled together in one session
status: doing
type: feature
context: agentic-workflow
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-fq5hh]
tags: [tui, modeling-skill, multi-id, multiselect]
related_adrs: [0071, 0022, 0073, 0017, 0059, 0086]
related_research: []
prior_art: []
---

## Why
The builder wants to select several cards and refine them together, or promote them together.
`skills/modeling/SKILL.md` documents refine, promote and dismiss for one task only; only `work` has
a multi-id contract (ADR-0071). Without a documented grammar, whether a session honours
`promote a b c` is a per-session guess.

## What
Write an ADR and update `skills/modeling/SKILL.md`:
- `promote a b c` — readiness check per id, per-id result reported, the ready ones are promoted
  and the rest stay in backlog with the reason (partial success allowed).
- `refine a b c` — one session works the named tasks with awareness of each other (shared
  questions asked once, overlaps and splits surfaced), then auto-promotes each that becomes ready.
- `dismiss a b c` — plan each id, show the UNION of all cascades once, take one yes/cancel
  confirm, keep every ADR-0022/ADR-0073 guard (any member in doing/ or done/ refuses the whole set).
- Ids resolve by exact id; an unknown id is named and the session asks before continuing.

## Acceptance criteria
- [ ] skills/modeling/SKILL.md documents the multi-id form of refine, promote and dismiss, and a live-tree `node --test` lint fails if any of the three is missing.
- [ ] The single-id forms and the dashboard trash-can command are unchanged.
- [ ] The ADR names the partial-failure behaviour for each verb.
- [ ] The task or ADR records that the runtime behaviour of the grammar is "prose-only, unenforced" beyond the presence lint.

## Notes
Dismiss confirmation defaults to the existing single yes/cancel over the union cascade (the DISMISS
flow already forbids per-task confirmations). If the builder wants a typed count instead, that is a
one-line change to this task before it is worked.
