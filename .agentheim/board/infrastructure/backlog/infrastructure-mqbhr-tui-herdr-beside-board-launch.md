---
id: infrastructure-mqbhr
title: The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time
status: backlog
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-zvzed, infrastructure-c6q8x, infrastructure-mg284]
blocks: []
tags: [tui, herdr, launch]
related_adrs: [0082, 0086]
related_research: []
prior_art: [infrastructure-mg284, infrastructure-zvzed, infrastructure-cztns]
---

## Why
Today's Herdr launch splits the focused pane to the right. Fired from the board, that pane is the
board itself, so it would halve on every launch. The builder wants the board to keep its pane and
sessions to open beside it, and wants to keep working on the board afterwards.

## What
A Herdr effect interpreter on `lib/herdr-launch.mjs`, used by `dashboard/tui/shell.mjs`'s
`interpretLaunch` when Herdr is the selected bridge (ADR-0086 §3 and its amendments):
- first launch: `pane split --pane <board pane = HERDR_PANE_ID> --direction right --cwd <root> --no-focus`,
  then `agent start` into the new pane; that pane becomes the session anchor
- later launches: `pane split --pane <anchor> --direction down --cwd <root> --no-focus`, never the board pane;
  the anchor advances to the newest pane
- before each launch the anchor is checked with `pane get`. Exit != 0 or `error.code == "pane_not_found"`
  means it is closed. The anchor is then re-derived from `pane neighbor --pane <board> --direction right`,
  reading only `.result.neighbor.neighbor_pane_id`, where an absent key means "no neighbour". If there is
  none, the first-launch rule runs again
- `agent start` answering `error.code == "agent_not_ready"` counts as launched: the agent is blocked at a
  startup dialog. The board shows a status-line warning that the builder must unblock it, and leaves the
  pane. This is never a failed launch to retry or close
- "the focused pane" is only ever read from `pane layout` (`focused_pane_id`), never from `pane list`'s
  `focused` field (the two disagreed in the spike)
- focus stays on the board: every TUI split passes `--no-focus` (builder's choice, ADR-0086 amendment
  2026-11-10, infrastructure-p4v7k)
- HERDR_PANE_ID unset: fall back to the ADR-0082 topology (`openHerdrPane`, which already passes `--cwd`)
- bridge kind vscode or none: clipboard, as today

## Acceptance criteria
- [ ] With an injected spawn, launch 1 uses --pane <board pane> and --direction right.
- [ ] Launch 2 uses --pane <first session pane> and --direction down, and no later argv names the board pane as a split target while an anchor is alive.
- [ ] A closed anchor (`pane get` -> `pane_not_found`) triggers the neighbour fallback, and a neighbour answer without `neighbor_pane_id` triggers the first-launch rule.
- [ ] An unset HERDR_PANE_ID takes the ADR-0082 path.
- [ ] A non-Herdr bridge selection falls to the clipboard.
- [ ] Every `pane split` argv the TUI interpreter issues (first and stacked) carries `--cwd <root>` and `--no-focus`; a test asserts both.
- [ ] A fake herdr answering `agent start` with `error.code "agent_not_ready"` yields a "launched, blocked — unblock it in the pane" status, not a failure, and issues no close/retry argv.
- [ ] No TUI launch code path reads focus from `pane list`; a test (grep-style or seam-level) pins it.
- [ ] In a real Herdr, the board keeps its width and focus through three launches. [human-eye]

## Notes
- Unblocked: infrastructure-mg284 and infrastructure-h8w2n closed every residual unknown, and the focus
  choice was made when infrastructure-p4v7k was folded in here (that task was dismissed).
- `agent_not_ready` is only visible if the interpreter reads `agent start`'s JSON result. Today
  `startHerdrAgent` spawns it fire-and-forget with `stdio: 'ignore'` (the web bridge's 202 contract,
  ADR-0082 §6). The TUI path needs a variant that captures the result. It must stay off the render
  path: `agent start --timeout` can take up to 30s, so report through a later `status` event and never
  block key handling. Keep the web bridge's fire-and-forget behaviour unchanged.
- Pin every rule with the injected-seam test style of `lib/test/herdr-launch.test.mjs`. The anchor is
  in-memory state on the running board; it is not persisted across board restarts (the neighbour fallback
  covers a restart).
- infrastructure-d060v (todo) also edits `dashboard/tui/shell.mjs`. Avoid co-batching the two if a merge
  conflict there would be costly. They are additive, so this is a heads-up, not a dependency.
