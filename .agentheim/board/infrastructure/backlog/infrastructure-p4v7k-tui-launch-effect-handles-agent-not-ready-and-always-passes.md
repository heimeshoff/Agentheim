---
id: infrastructure-p4v7k
title: TUI launch effect handles agent_not_ready and always passes --cwd; focus read from pane layout
status: backlog
type: chore
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: []
tags: [tui, herdr, launch]
related_adrs: [0086, 0082]
related_research: []
prior_art: [infrastructure-mg284, infrastructure-zvzed]
---

## Why
The infrastructure-mg284 probe observed: (1) `herdr agent start` returns error `agent_not_ready` (agent is
blocked at startup, e.g. a trust dialog) even though the agent did launch in the pane; (2) a `pane split`
without `--cwd` inherits the source pane's LIVE shell cwd, which may be an untrusted folder; (3)
`pane list`'s `focused` flag can disagree with `pane layout`'s `focused_pane_id`.

## What
When the beside-the-board launch effect is built, (a) pass `--cwd <project root>` on EVERY `pane split`
(first-session and stacked), (b) treat `error.code === "agent_not_ready"` as "launched, builder must
unblock it" (status-line warning, leave the pane), never as a failed launch to retry or close, (c) derive
"the focused pane" only from `pane layout`, never from `pane list`. Pin each with the injected-seam test
style of `lib/herdr-launch.mjs`.

## Acceptance criteria
- [ ] Every split argv in the beside-the-board topology carries `--cwd <root>`; a test asserts it.
- [ ] A fake herdr answering `agent_not_ready` yields a "launched, blocked" effect result, not a failure.
- [ ] No code path reads focus from `pane list`.

## Notes
Folded into the beside-the-board launch slice if that slice is picked up first.