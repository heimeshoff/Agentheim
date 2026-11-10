---
id: infrastructure-fq5hh
title: Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [agentic-workflow-mdzxh, infrastructure-c6q8x]
blocks: []
tags: [tui, multiselect, modeling]
related_adrs: [0071, 0086]
related_research: []
prior_art: []
---

## Why
The builder wants to refine several tasks together and promote several together. The multi-select
slice restricts modeling actions to one id until the modeling skill has a multi-id grammar.

## What
Lift the one-id restriction: each modeling action uses `eligibleFor` for its verb and emits one
command in the grammar the modeling skill documents, e.g. `/agentheim:modeling promote a b c`.

## Acceptance criteria
- [ ] 5 selected with 3 promotable emits exactly one `/agentheim:modeling promote a b c` effect.
- [ ] The same holds for refine and for dismiss with their own eligibility.
- [ ] The action line shows a count per verb.
- [ ] Ineligible cards stay selected.

## Notes
The board fires dismiss as a command only; listing the cascade and confirming stays in the
modeling session.
