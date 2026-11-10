---
id: infrastructure-fq5hh
title: Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session
status: done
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

## Merge-conflict note (iteration 1)

- **Sibling:** infrastructure-a79w7 — terminal board dependency cues (integrated to main first)
- **New base SHA:** e40961587a9dc406b72898799d6e0f029a1e3f21
- **Resolution allow-list:** dashboard/tui/render.mjs
- **Sibling stat (scoped):**     Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

 dashboard/tui/render.mjs | 9 +++++++--
 1 file changed, 7 insertions(+), 2 deletions(-)
- **Salvage:** .agentheim/salvage/infrastructure-fq5hh-merge-conflict.patch

## Outcome

Refine, promote and dismiss on the terminal board now act on the whole selection: `reduceAction` in `dashboard/tui/reducer.mjs` takes the selection (or the highlighted card when none) for every verb, filters it through `eligibleFor` for that verb, and emits exactly one `launch` effect with a multi-id command (`/agentheim:modeling promote a b c`, per ADR-0087; the existing array-aware builders in `app/modeling-command.js` did the formatting). Launched ids leave the selection; ineligible ids stay selected with a "N not eligible, still selected" message. The footer action line (new `dashboard/tui/modeling-actions.mjs`, wired in `render.mjs`) shows a count per verb. The old "exactly one id" test in `tui-select-launch.test.mjs` was rewritten to the no-selection/highlighted-card behaviour; new tests in `dashboard/test/tui-multi-id-modeling.test.mjs` drive reduce/render for all four criteria.

Merge resolution (iteration 1): the merge with infrastructure-a79w7 conflicted only in `dashboard/tui/render.mjs` (imports and the footer branch). Resolved by keeping a79w7's `dependencies.mjs` import, cue glyphs, LEGEND line and rows-4 body, plus my `verbCountsHint` import and per-verb action line (the sibling's stale `r/p/x: highlighted card` hint text is gone). No test or snapshot needed changing for the resolution. Full suites after the merge: dashboard 1152 pass, lib 886 pass. Left for the builder [human-eye]: footer width on a narrow terminal (four counts are about 70 columns).
