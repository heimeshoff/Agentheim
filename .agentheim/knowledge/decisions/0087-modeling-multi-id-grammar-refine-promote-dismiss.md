---
id: ADR-0087
title: `modeling` multi-id grammar — refine, promote and dismiss accept several exact ids; per-verb partial-failure rules; prose-only beyond a presence lint
scope: agentic-workflow
status: accepted
date: 2026-11-10
related_tasks: [agentic-workflow-mdzxh]
related_adrs: [71, 22, 73, 17, 59, 86]
---

# ADR-0087: `modeling` multi-id grammar — refine, promote and dismiss accept several exact ids

## Context

Only `work` has a documented multi-id contract (ADR-0071). `skills/modeling/SKILL.md` documents
REFINE, PROMOTE and DISMISS for a single task, so whether a session honours `promote a b c` is a
per-session guess. The terminal kanban board (ADR-0086) will let the builder multiselect cards and
seed such commands (blocks infrastructure-fq5hh), which needs the grammar to be a documented
contract. The dashboard stays read-only (ADR-0017): the skills own all lifecycle changes.

## Decision

`skills/modeling/SKILL.md` gains a top-level **"Multi-id grammar"** section. Ids are space- or
comma-separated, resolved by **exact id** only; an unknown id is **named** and the session **asks
before continuing** (drop it or stop) — never a near-miss guess, never a silent skip. The
single-id forms and the dashboard trash-can command (`/agentheim:modeling dismiss <id>`) are
unchanged. Per-verb behaviour, including partial failure:

- **`promote <id-1> <id-2> …`** — PROMOTE's readiness check and styleguide gate run per id; a
  per-id result is reported; ready ids are promoted, the rest stay in `backlog/` with the reason.
  **Partial success is allowed** — one not-ready id never blocks the others.
- **`refine <id-1> <id-2> …`** — one session works all named tasks with awareness of each other
  (a shared question is asked once; overlaps and possible splits are surfaced), then auto-promotes
  each task that cleared the readiness bar (REFINE step 7, per task); the rest stay in `backlog/`
  with a one-line reason. **Partial success is allowed.**
- **`dismiss <id-1> <id-2> …`** — plan each id, show the **UNION of all cascades once**
  (deduplicated, grouped by BC), take **one** yes/cancel confirm (the DISMISS flow already forbids
  per-task confirmations). Every ADR-0022 / ADR-0073 guard is kept; if **any** member of the union
  is in `doing/` or `done/`, the **whole set is refused** and nothing is deleted. **All-or-nothing**
  — deliberately the opposite of promote/refine, because a delete is irreversible and the confirm
  covers exactly the set shown. (A typed-count confirm instead of yes/cancel remains a one-line
  alternative if the builder wants it.)

**Enforcement status: prose-only, unenforced.** The only mechanical check (ADR-0059) is a live-tree
presence lint, `lib/modeling-multi-id-grammar-section.mjs` with its `node --test`, which fails if
the section or any of the three multi-id forms disappears from `skills/modeling/SKILL.md`. Nothing
verifies at runtime that a session honours the grammar; unlike `work`'s DAG gate there is no
fail-closed code path for it.

## Consequences

- The TUI (infrastructure-fq5hh) can seed `/agentheim:modeling promote a b c` and friends against a
  documented contract.
- A session that ignores the grammar is a prose-compliance failure, caught by the builder or
  verifier, not by code.
- Mechanizing the dismiss union check further (a CLI multi-id plan) is out of scope here.
