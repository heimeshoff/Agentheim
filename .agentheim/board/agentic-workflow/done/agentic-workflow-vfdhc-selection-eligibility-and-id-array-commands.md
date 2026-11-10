---
id: agentic-workflow-vfdhc
title: Command builders accept an id array, and a pure selection-eligibility module backs hints like promote 3 of 5
status: done
type: refactor
context: agentic-workflow
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-c6q8x]
tags: [tui, web-board-shared, eligibility, multiselect]
related_adrs: [0038, 0071, 0017, 0086]
related_research: []
prior_art: []
---

## Why
The terminal board lets the builder select several cards and act on the eligible subset in one
session. `/agentheim:work` refuses the whole invocation if any named id is not ready (ADR-0071), so
the board must filter to eligible ids before it builds a command. That rule and the command text
must have one source shared with the web board, not a second copy in the terminal code.

## What
- Extend the command builders in `dashboard/app/modeling-command.js` to accept an array of ids as
  well as a single id string. A single string produces byte-identical output to today.
- Add a pure module `dashboard/app/selection-actions.js` exporting `isReady(ticket, byId)` and
  `eligibleFor(action, selection, tickets)` returning `{ eligible, ineligible, hint }`.
  Eligibility per action: refine and promote need a backlog card, work needs a todo card whose
  dependencies are all done, dismiss needs a backlog or todo card.

## Acceptance criteria
- [ ] A test shows single-string builder output is byte-identical to before, for every action.
- [ ] The work builder given [a, b] emits `/agentheim:work a b`.
- [ ] eligibleFor for promote over 5 selected cards of which 3 are in backlog returns the hint `promote 3 of 5`, the 3 eligible ids, and the other 2 as ineligible.
- [ ] isReady agrees with the lifecycle's own readiness rule (lib/task-lifecycle.mjs) on a shared fixture set, including a dangling depends_on id — a test pins the two together.
- [ ] Both modules import nothing from node: and touch no DOM, so Node and the browser bundle can both load them.
- [ ] The existing web board tests stay green.

## Notes
eligibleFor/isReady is a second expression of ADR-0038's readiness rule; the pinning test is the
enforcement that keeps them from drifting. Do not rebuild `dashboard/dist/` in the worktree.
Do not co-batch with the multi-select slice or the multi-id modeling actions slice (same file).

## Outcome

`safeId` in `dashboard/app/modeling-command.js` now also accepts an array (each id trimmed, non-ids dropped, joined by one space), so `workCommandFor`, `refineCommandFor`, `promoteCommandFor` and `dismissCommandFor` emit e.g. `/agentheim:work a b`; the single-string path is untouched. New pure module `dashboard/app/selection-actions.js` exports `isReady(ticket, byId)` (todo + every dependsOn resolves to a done ticket; a dangling id is unmet) and `eligibleFor(action, selection, tickets)` returning `{eligible, ineligible, hint}` (refine/promote: backlog; work: isReady; dismiss: backlog or todo). `dashboard/test/selection-actions.test.mjs` covers byte-identical single-string output, array output, the "promote 3 of 5" case, per-action rules, a pinning test that runs `applyTaskMove` backlog->todo from `lib/task-lifecycle.mjs` over a fixture set (incl. dangling depends_on) and asserts it agrees with isReady, and a no-node:/no-DOM source check.

Note for the conductor: `dashboard/dist/` was not rebuilt (per instructions). Because modeling-command.js is bundled, the dashboard suite's single failure is the "committed dashboard/dist/ matches current declared sources" staleness guard; all other 1110 dashboard tests and all 870 lib tests pass. The dist must be regenerated at integration.
