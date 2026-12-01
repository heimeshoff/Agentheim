# Protocol

Chronological log of everything that happens in this project.
Newest entries on top.

---

## 2026-12-01 12:07 -- Release shipped: v0.10.0

**Type:** Release
**Version:** 0.9.7 → 0.10.0 (minor — terminal kanban board, multi-id modeling grammar, authored Mermaid context-map diagrams rendered in the dashboard, opt-in sandbox bind overrides, Herdr socket fix on macOS/Linux)
**Manifest:** `.claude-plugin/plugin.json` bumped, committed `2d2dd7a`
**Marketplace ref:** `.claude-plugin/marketplace.json` pinned to `v0.10.0` (same commit)
**Changelog:** `CHANGELOG.md` `[Unreleased]` → `[0.10.0]` section rolled (same commit)
**Pushed:** yes — `main` + `v0.10.0` atomically (`275fbbd..2d2dd7a` on `origin/main`)
**Tag:** `v0.10.0` (annotated) → `2d2dd7a`, pushed to origin
**GitHub Release:** created via `gh` (from CHANGELOG)

---

## 2026-11-25 07:26 -- Work session ended

**Type:** Work / Session end
**Duration:** 7m30s
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-b86b4: 2
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** none — working tree clean

---

## 2026-11-25 07:26 -- Task verified and completed: infrastructure-b86b4 - The herdr bridge is never reported live on macOS and Linux because socketPath looks for <home>/.herdr/herdr.sock, while herdr puts its socket under ${XDG_CONFIG_HOME:-<home>/.config}/herdr/; every dashboard launch silently falls back to the clipboard (bug)

**Type:** Work / Task completion
**Task:** infrastructure-b86b4 - The herdr bridge is never reported live on macOS and Linux because socketPath looks for <home>/.herdr/herdr.sock, while herdr puts its socket under ${XDG_CONFIG_HOME:-<home>/.config}/herdr/; every dashboard launch silently falls back to the clipboard (bug)
**Summary:** resolve herdr socket under XDG config dir on macOS/Linux
**Duration:** 6m41s
**Verification:** PASS (iteration 2)
**Files changed:** 7
**Tests added:** 8
**ADRs written:** none

---

## 2026-11-25 07:24 -- Verification failed: infrastructure-b86b4 - herdr socket path ignores XDG config dir

**Type:** Work / Verification failure
**Task:** infrastructure-b86b4 - herdr bridge never live on macOS/Linux: socket path ignores XDG config dir
**Iteration:** 1 of 3
**Reasons:** README_DELTA replace op malformed (body is a stub with meta-text, expected is one sentence not the full bullet); code and tests pass checks 1-4
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-25 07:19 -- Batch started: [infrastructure-b86b4]

**Type:** Work / Batch start
**Tasks:** infrastructure-b86b4 - The herdr bridge is never reported live on macOS and Linux because socketPath looks for <home>/.herdr/herdr.sock, while herdr puts its socket under ${XDG_CONFIG_HOME:-<home>/.config}/herdr/; every dashboard launch silently falls back to the clipboard (bug)
**Parallel:** no (1 worker) — only ready task; running on branch fix/herdr-socket-xdg-path for a standalone PR

---

## 2026-11-25 07:16 -- Modeling / Captured: infrastructure-b86b4 - The herdr bridge is never reported live on macOS and Linux because socketPath looks for <home>/.herdr/herdr.sock, while herdr puts its socket under ${XDG_CONFIG_HOME:-<home>/.config}/herdr/; every dashboard launch silently falls back to the clipboard (bug)

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** POSIX herdr socket path fix: resolve ${XDG_CONFIG_HOME||~/.config}/herdr/herdr.sock instead of ~/.herdr/herdr.sock, with env injected hermetically and threaded through /api/bridge and /setup status. Keeps the socket pre-check (alternative of relying on herdr status alone rejected).

---

## 2026-11-25 06:50 -- Work session ended

**Type:** Work / Session end
**Duration:** ~11m (batch start 06:39 to session end)
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-t6qqg: 3
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** none — working tree clean; no non-main worktrees; 2 stranded RESULT sidecars removed

---

## 2026-11-25 06:50 -- Task verified and completed: infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables

**Type:** Work / Task completion
**Task:** infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables
**Summary:** Dashboard gains opt-in AGENTHEIM_DASHBOARD_HOST / AGENTHEIM_DASHBOARD_PORT for sandboxed runs (wildcard bind, one fixed port, no fallback, last-good marker untouched); ADR-0002 addendum relaxes never-0.0.0.0 to loopback-by-default
**Duration:** 10m53s
**Verification:** PASS (iteration 3)
**Result source:** sidecar · layout both+sentinel · sidecar present (iterations 2 and 3; iteration 1 came from transcript, sidecar missing)
**Files changed:** 5
**Tests added:** 11
**ADRs written:** none (ADR-0002 addendum 2026-11-25)

---

## 2026-11-25 06:46 -- Verification failed: infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables

**Type:** Work / Verification failure
**Task:** infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables
**Iteration:** 2 of 3
**Reasons:** BC README invariant "127.0.0.1 only, never 0.0.0.0" and last-good bind-order entry contradicted with empty README_DELTA, ADR-0002 "never 0.0.0.0" clause relaxed without addendum
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-25 06:42 -- Verification failed: infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables

**Type:** Work / Verification failure
**Task:** infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables
**Iteration:** 1 of 3
**Reasons:** invalid-port exit 1 / no runfile untested (manual only), last-good marker skip on fixed port untested, bind host from AGENTHEIM_DASHBOARD_HOST untested, printed wildcard URL in serve.mjs untested
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-25 06:39 -- Batch started: [infrastructure-t6qqg]

**Type:** Work / Batch start
**Tasks:** infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables
**Parallel:** scoped — builder named infrastructure-t6qqg; 0 other ready tasks not dispatched

---

## 2026-11-25 06:38 -- Modeling / Captured: infrastructure-t6qqg - The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** Opt-in AGENTHEIM_DASHBOARD_HOST / AGENTHEIM_DASHBOARD_PORT so the dashboard is reachable from the host when Claude Code runs inside a container or VM sandbox; unset means unchanged behavior. Builder decisions settled at capture, filed straight to todo.

---

## 2026-11-11 01:16 -- Work session ended

**Type:** Work / Session end
**Duration:** 7m
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-getbv: 1
**Commits:** 3
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** none — working tree clean

---

## 2026-11-11 01:16 -- Task verified and completed: infrastructure-getbv - The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached

**Type:** Work / Task completion
**Task:** infrastructure-getbv - The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached
**Summary:** events test retries the tree-changed write until the watcher attaches
**Duration:** 5m
**Verification:** PASS (iteration 1)
**Files changed:** 1
**Tests added:** 0
**ADRs written:** none

---

## 2026-11-11 01:12 -- Batch started: [infrastructure-getbv]

**Type:** Work / Batch start
**Tasks:** infrastructure-getbv - The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached
**Parallel:** scoped — builder named infrastructure-getbv; 0 other ready tasks not dispatched

---

## 2026-11-10 22:23 -- Modeling / Captured: infrastructure-getbv - The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** The events test for a tree-changed frame waits a fixed 120 ms for the watcher and writes once, so it fails at random in full-suite runs on Windows. Captured a ready, test-only fix: repeat the write until the event arrives.

---

## 2026-11-10 21:38 -- Work session ended

**Type:** Work / Session end
**Duration:** 9m
**Completed:** 2 (first-try PASS: 0, re-dispatched: 2, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-t4v8n: 2, infrastructure-epa4a: 2
**Commits:** 4
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (2 tasks)
**Carry-over:** left behind (user WIP, 1 file)

---

## 2026-11-10 21:37 -- Task verified and completed: infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing

**Type:** Work / Task completion
**Task:** infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing
**Summary:** terminal board capture line wraps onto further footer rows for long prompts
**Duration:** 10m
**Verification:** PASS (iteration 2)
**Files changed:** 4
**Tests added:** 7
**ADRs written:** none

---

## 2026-11-10 21:36 -- Task verified and completed: infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox

**Type:** Work / Task completion
**Task:** infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox
**Summary:** terminal board done cards cannot be selected and show no checkbox
**Duration:** 7m
**Verification:** PASS (iteration 2)
**Files changed:** 6
**Tests added:** 7
**ADRs written:** none

---

## 2026-11-10 21:34 -- Verification failed: infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing

**Type:** Work / Verification failure
**Task:** infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing
**Iteration:** 1 of 3
**Reasons:** criterion 4 untested — no test asserts the highlighted card stays in view with the input open and after it closes (the ensureAll wrapper can be deleted without a test failing), criterion 3 untested at 2 footer rows — row width and screen height are only asserted at 1 and 3+ rows
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 21:33 -- Verification failed: infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox

**Type:** Work / Verification failure
**Task:** infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox
**Iteration:** 1 of 3
**Reasons:** acceptance criterion 3 not covered — a click does toggle selection (mouse.mjs delegates a second click to the space key) but the diff has no reduceMouse test for a click on a done card (highlight moves, selection unchanged)
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 21:28 -- Batch started: [infrastructure-t4v8n, infrastructure-epa4a]

**Type:** Work / Batch start
**Tasks:** infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox, infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing
**Parallel:** yes (2 workers; both touch dashboard/tui/render.mjs - squash-merge sequentially, t4v8n first)

---

## 2026-11-10 18:25 -- Modeling / Captured: infrastructure-epa4a - The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** The terminal board capture line is one footer row cut at the terminal width, so a long prompt and its caret fall off screen. Captured a ready task: the footer grows and wraps while the input is open, display only.

---

## 2026-11-10 18:24 -- Modeling / Refined: infrastructure-zrcd1 - Bundle only the flowchart diagram type of mermaid, so a mermaid upgrade commits far less than ~3.3 MB of dist chunks

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** backlog
**Summary:** Measured the approach on the PR #6 tree: an allow-list on mermaid's own dynamic imports (flowDiagram + dagre + sizeCapture, everything else to one shared stub) takes dist/chunks from 3,431,003 bytes / 106 files to 765,113 bytes / 10 files. Criteria now carry a 900 KB / 20-chunk budget, a fail-loud build when an allow-list entry matches nothing, and an ADR-0083 amendment. Decided: katex stubbed, styleguide canvas left alone. Stays in backlog - both dependencies only exist on the unmerged PR #6.

---

## 2026-11-10 18:24 -- Modeling / Captured: infrastructure-t4v8n - Terminal board done cards cannot be selected and show no checkbox

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** Done cards on the terminal board lose their checkbox and can no longer be selected by key, column toggle or click; they stay highlightable and readable. Filed straight to todo.

---

## 2026-11-10 18:20 -- Work session ended

**Type:** Work / Session end
**Duration:** 27m
**Completed:** 2 (first-try PASS: 0, re-dispatched: 2, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-mqbhr: 2, infrastructure-d060v: 2
**Commits:** 4
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (2 tasks)
**Carry-over:** left behind (user WIP, 1 file)

---

## 2026-11-10 18:20 -- Task verified and completed: infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time

**Type:** Work / Task completion
**Task:** infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time
**Summary:** terminal board launches sessions into Herdr beside its own pane, stacking later launches on a session anchor
**Duration:** 14m
**Verification:** PASS (iteration 2)
**Files changed:** 5
**Tests added:** 9
**ADRs written:** none

---

## 2026-11-10 18:19 -- Task verified and completed: infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized

**Type:** Work / Task completion
**Task:** infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
**Summary:** terminal board accepts SGR mouse click and wheel and keeps the highlight across resize
**Duration:** 14m
**Verification:** PASS (iteration 2)
**Files changed:** 3
**Tests added:** 12
**ADRs written:** none

---

## 2026-11-10 18:17 -- Verification failed: infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time

**Type:** Work / Verification failure
**Task:** infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time
**Iteration:** 1 of 3
**Reasons:** BC README sync — empty README_DELTA leaves the Launch-effect bullet saying Herdr launch is a later slice, Herdr launch library bullet lacks createBoardHerdrLauncher and its rules, session anchor missing from the language
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 18:16 -- Verification failed: infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized

**Type:** Work / Verification failure
**Task:** infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
**Iteration:** 1 of 3
**Reasons:** BC README sync — empty README_DELTA leaves the sbk04 Tab bar bullet saying no mouse handling exists yet, and no bullet records the new mouse rules
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 18:11 -- Batch started: [infrastructure-mqbhr, infrastructure-d060v]

**Type:** Work / Batch start
**Tasks:** infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time, infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized
**Parallel:** yes (2 workers — both edit dashboard/tui/shell.mjs; additive, merge-ordered mqbhr then d060v)

---

## 2026-11-10 18:02 -- Work session ended

**Type:** Work / Session end
**Duration:** 9m
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-sbk04: 1
**Commits:** 3
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 file)

---

## 2026-11-10 18:02 -- Task verified and completed: infrastructure-sbk04 - The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b

**Type:** Work / Task completion
**Task:** infrastructure-sbk04 - The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b
**Summary:** terminal board shows columns as tabs over one full-width column of one-row cards grouped by BC, with a BC filter on b
**Duration:** 7m10s
**Verification:** PASS (iteration 1)
**Files changed:** 15
**Tests added:** 20
**ADRs written:** none

---

## 2026-11-10 17:53 -- Batch started: [infrastructure-sbk04]

**Type:** Work / Batch start
**Tasks:** infrastructure-sbk04 - The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b
**Parallel:** scoped — builder named infrastructure-sbk04; 1 other ready task (infrastructure-mqbhr) not dispatched

---

## 2026-11-10 17:49 -- Modeling / Refined: infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** todo
**Summary:** Retargeted to the tabbed one-column layout of infrastructure-sbk04 and made it depend on it. The wheel now scrolls the active tab, and clicks on tabs and action-bar buttons were added as criteria.

---

## 2026-11-10 17:49 -- Modeling / Captured: infrastructure-sbk04 - The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** Builder mock-up for the terminal board: a tab bar of columns with counts, one full-width column of one-row cards (id, type, title) grouped by BC, a dependency count and needs-footer, a context-sensitive action bar, and a BC filter on b. infrastructure-d060v now depends on it.

---

## 2026-11-10 17:44 -- Modeling / Promoted: infrastructure-mqbhr - The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-10 17:44 -- Modeling / Dismissed: infrastructure-p4v7k

**Type:** Modeling / Dismiss
**Dismissed:**
- infrastructure-p4v7k - TUI launch effect handles agent_not_ready and always passes --cwd; focus read from pane layout (infrastructure)

---

## 2026-11-10 17:43 -- Modeling / Refined: infrastructure-p4v7k - TUI launch effect handles agent_not_ready and always passes --cwd; focus read from pane layout

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** backlog (folded into infrastructure-mqbhr; p4v7k is dismissed next)
**Summary:** Folded p4v7k into infrastructure-mqbhr, since only mqbhr builds the beside-the-board launch effect. mqbhr gains four criteria: --cwd and --no-focus on every TUI split, agent_not_ready counts as launched-and-blocked, and focus is never read from pane list. It also adds the closed-anchor and neighbour-shape details from the ADR-0086 amendments. The builder chose --no-focus, so focus stays on the board. That choice closes the last open spike point and unblocks mqbhr.
**Also refined:** infrastructure-mqbhr
**ADRs written:** none (ADR-0086 amended)

---

## 2026-11-10 17:42 -- Modeling / Dismissed: infrastructure-k3r7q

**Type:** Modeling / Dismiss
**Dismissed:**
- infrastructure-k3r7q - Narrow infrastructure-d060v - no right-click-only mouse action (Herdr keeps right-click) (infrastructure)

---

## 2026-11-10 17:37 -- Modeling / Promoted: infrastructure-d060v - The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-10 17:37 -- Modeling / Refined: infrastructure-k3r7q - Narrow infrastructure-d060v - no right-click-only mouse action (Herdr keeps right-click)

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** backlog (its content is now applied to infrastructure-d060v)
**Summary:** Applied the narrowing to infrastructure-d060v directly, since only modeling can edit task files and a worker could never carry this note out. d060v now states the no-right-click-only rule and cites the ADR-0086 amendment (2026-11-10, infrastructure-h8w2n). Mouse reporting is on in both environments, and keyboard-only is reframed as a defensive fallback. The stale spike-pending note is replaced. Two machine-checkable criteria were added: a right-click is a no-op, and a malformed SGR report is ignored.
**Also refined:** infrastructure-d060v

---

## 2026-11-10 17:34 -- Work session ended

**Type:** Work / Session end
**Duration:** ~5m
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-h8w2n: 1
**Commits:** 3
**Result source:** infrastructure-h8w2n: sidecar · layout both+sentinel · sidecar present (the complete verb did not render this line in the task entry)
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 0% product-facing / 100% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 2 files)

---

## 2026-11-10 17:34 -- Task verified and completed: infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts

**Type:** Work / Task completion
**Task:** infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts
**Summary:** record probe verdicts as an ADR-0086 amendment and delete the TUI terminal probe
**Duration:** 3m50s
**Verification:** PASS (iteration 1)
**Files changed:** 1
**Tests added:** 0
**ADRs written:** none (ADR-0086 amended)

---

## 2026-11-10 17:31 -- Batch started: [infrastructure-h8w2n]

**Type:** Work / Batch start
**Tasks:** infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts
**Parallel:** no (1 worker — only ready task)

---

## 2026-11-10 16:06 -- Modeling / Promoted: infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-10 16:06 -- Modeling / Refined: infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** todo
**Summary:** Builder's probe verdicts recorded under ## Findings. Windows Terminal: keys, SGR click/right-click/wheel, resize and OSC 52 all work. Herdr pane: arrows/letters, left click, wheel (builder-confirmed; the JSON line was lost in the paste), resize and OSC 52 work; right-click is taken by Herdr's own context menu. The readiness gate is met, so step 2 (amend ADR-0086, delete the probe) is ready for a worker.

---

## 2026-11-10 15:45 -- Modeling / Refined: infrastructure-h8w2n - Builder runs the interactive TUI terminal probe and records verdicts

**Type:** Modeling / Refine
**BC:** infrastructure
**Status after:** backlog
**Summary:** Split into a builder observation step (run the probe in Windows Terminal and in a Herdr pane, paste both VERDICT blocks under a new ## Findings section) and a mechanical worker step (amend ADR-0086, give the mitigation if mouse fails, delete the probe). Acceptance criteria sharpened to checkable ones. Readiness gate: stays in backlog until the Findings are pasted. Added the missing depends_on edge infrastructure-d060v -> infrastructure-h8w2n (h8w2n already listed d060v in blocks).

---

## 2026-11-10 15:32 -- Work session ended

**Type:** Work / Session end
**Duration:** ~12m (builder-feedback follow-up)
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-p9d4m: 1
**Commits:** 5
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**README delta:** infrastructure README §Ubiquitous language — 3 replace ops anchor-missing (anchors carried the "(terminal board)" suffix; anchors stop before the first "("); reconciled by hand in a follow-up commit, stale bullets replaced in place
**Carry-over:** left behind (user WIP, 1 file) — scratch-edit.mjs, empty, untracked

---

## 2026-11-10 15:31 -- Task verified and completed: infrastructure-p9d4m - Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with >

**Type:** Work / Task completion
**Task:** infrastructure-p9d4m - Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with >
**Summary:** terminal board cards show a [ ] / [*] checkbox, no cursor chevron, > marks a task depending on the highlighted one
**Duration:** 8m
**Verification:** PASS (iteration 1)
**Files changed:** 12
**Tests added:** 1
**ADRs written:** none

---

## 2026-11-10 15:25 -- Batch started: [infrastructure-p9d4m]

**Type:** Work / Batch start
**Tasks:** infrastructure-p9d4m - Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with >
**Parallel:** no (1 worker — builder feedback on the terminal board, the only ready task)

---

## 2026-11-10 15:25 -- Modeling / Promoted: infrastructure-p9d4m - Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with >

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-10 15:04 -- Work session ended

**Type:** Work / Session end
**Duration:** ~25m (builder-feedback follow-up)
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-k7w2r: 2
**Commits:** 4
**Vision-conformance:** none — batch aligns with vision (direct builder feedback on the terminal board)
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 file) — scratch-edit.mjs, empty, untracked; no non-main worktrees; stranded RESULT sidecars removed

---

## 2026-11-10 15:04 -- Task verified and completed: infrastructure-k7w2r - The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles

**Type:** Work / Task completion
**Task:** infrastructure-k7w2r - The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles
**Summary:** terminal board h-for-help box, visible start-of-card dependency cues, card spacing and wrapped titles
**Duration:** 22m
**Verification:** PASS (iteration 2)
**Files changed:** 18
**Tests added:** 9
**ADRs written:** none

---

## 2026-11-10 15:01 -- Verification failed: infrastructure-k7w2r - terminal board help box, visible cues, spacing, wrapping

**Type:** Work / Verification failure
**Task:** infrastructure-k7w2r - terminal board help box, visible cues, spacing, wrapping
**Iteration:** 1 of 3
**Reasons:** help-coverage test not fail-closed (misses escape/up/refine/promote); blocked-card colour unasserted
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 14:55 -- Batch started: [infrastructure-k7w2r]

**Type:** Work / Batch start
**Tasks:** infrastructure-k7w2r - The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles
**Parallel:** no (1 worker — builder feedback on the terminal board, the only ready task)

---

## 2026-11-10 14:54 -- Modeling / Promoted: infrastructure-k7w2r - The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-10 14:09 -- Work session ended

**Type:** Work / Session end
**Duration:** 41m (batch start 13:28 to session end 14:09)
**Completed:** 10 (first-try PASS: 9, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 1 (infrastructure-m70rr — RESULT unparseable, missing-field; one-shot re-dispatch produced a valid one)
**Lost-result escalations:** 0
**Merge-back conflicts:** 2, both dashboard/tui/render.mjs vs infrastructure-a79w7, both resolved via the ADR-0072 ladder in one shot (infrastructure-fq5hh, infrastructure-zxv5y — zxv5y deferred until fq5hh landed so it resolved once against the final base); salvage patches in .agentheim/salvage/
**Dispatches:** infrastructure-zvzed: 1, agentic-workflow-vfdhc: 1, infrastructure-rch2v: 3, agentic-workflow-mdzxh: 1, infrastructure-mg284: 1, infrastructure-c6q8x: 1, infrastructure-a79w7: 1, infrastructure-fq5hh: 2 (1 + merge-conflict resolve), infrastructure-zxv5y: 2 (1 + merge-conflict resolve), infrastructure-m70rr: 2 (1 + lost-result)
**Commits:** 17
**Vision-conformance:** none — batch aligns with vision (all 10 tasks deliver the builder-requested ADR-0086 terminal board and its shared seams)
**Batch mix:** 80% product-facing / 20% harness / 0% bookkeeping (10 tasks)
**Carry-over:** left behind (user WIP, 1 file) — scratch-edit.mjs, empty, untracked, appeared 13:53 at repo root (owner unknown, likely a worker); 12 stranded RESULT sidecars removed; no non-main worktrees
**Notes:** ADR-0086 accepted by builder at session start; ADR-0087 written (mdzxh); ADR-0086 amended by the infrastructure-mg284 partial spike. Batch-start claim commit for wave 1 missed the rch2v todo/ deletion (scoped-commit retried 3x) — fixed by a follow-up commit.

---

## 2026-11-10 14:09 -- Task verified and completed: infrastructure-m70rr - A capture prompt line on the terminal board launches a modeling session from typed text

**Type:** Work / Task completion
**Task:** infrastructure-m70rr - A capture prompt line on the terminal board launches a modeling session from typed text
**Summary:** terminal board capture prompt line launches a modeling session from typed text
**Duration:** 13m
**Verification:** PASS (iteration 1)
**Files changed:** 8
**Tests added:** 5
**ADRs written:** none

---

## 2026-11-10 14:05 -- Batch started: [infrastructure-m70rr]

**Type:** Work / Batch start
**Tasks:** infrastructure-m70rr - A capture prompt line on the terminal board launches a modeling session from typed text
**Parallel:** no (1 worker — the only ready task left; dispatched after the three dashboard/tui/ siblings landed, so it starts from a stable base)

---

## 2026-11-10 14:04 -- Task verified and completed: infrastructure-zxv5y - The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable

**Type:** Work / Task completion
**Task:** infrastructure-zxv5y - The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable
**Summary:** terminal board markdown reader view; /api/doc resolver extracted and shared
**Duration:** 32m
**Verification:** PASS (iteration 1, post-conflict re-verify)
**Files changed:** 11
**Tests added:** 10
**ADRs written:** none

---

## 2026-11-10 14:01 -- Task verified and completed: infrastructure-fq5hh - Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session

**Type:** Work / Task completion
**Task:** infrastructure-fq5hh - Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session
**Summary:** terminal board refine, promote and dismiss act on the whole eligible selection
**Duration:** 25m
**Verification:** PASS (iteration 1, post-conflict re-verify)
**Files changed:** 5
**Tests added:** 5
**ADRs written:** none

---

## 2026-11-10 13:57 -- Task verified and completed: infrastructure-a79w7 - The terminal board marks blocked cards and shows what the highlighted card waits on and what waits on it

**Type:** Work / Task completion
**Task:** infrastructure-a79w7 - The terminal board marks blocked cards and shows what the highlighted card waits on and what waits on it
**Summary:** terminal board dependency cues — blocked marker, blockers/dependents of the highlighted card, legend
**Duration:** 4m
**Verification:** PASS (iteration 1)
**Files changed:** 7
**Tests added:** 6
**ADRs written:** none

---

## 2026-11-10 13:52 -- Batch started: [infrastructure-fq5hh, infrastructure-zxv5y, infrastructure-a79w7]

**Type:** Work / Batch start
**Tasks:** infrastructure-fq5hh - Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session, infrastructure-zxv5y - The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable, infrastructure-a79w7 - The terminal board marks blocked cards and shows what the highlighted card waits on and what waits on it
**Parallel:** yes (3 workers, wave 4 — cap 3; infrastructure-m70rr held to next wave by the cap. All four edit dashboard/tui/ reducer/render/shell: merge-back ordered sequentially fq5hh → zxv5y → a79w7, real conflicts go through the ADR-0072 ladder)

---

## 2026-11-10 13:51 -- Task verified and completed: infrastructure-c6q8x - The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command

**Type:** Work / Task completion
**Task:** infrastructure-c6q8x - The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command
**Summary:** terminal board multi-select, one scoped work launch effect, no-bridge clipboard interpreter
**Duration:** 6m
**Verification:** PASS (iteration 1)
**Files changed:** 7
**Tests added:** 12
**ADRs written:** none

---

## 2026-11-10 13:49 -- Task verified and completed: infrastructure-mg284 - Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting

**Type:** Work / Task completion
**Task:** infrastructure-mg284 - Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting
**Summary:** partial Herdr/terminal spike — non-interactive probes observed, ADR-0086 amended, interactive half handed to the builder
**Duration:** 16m
**Verification:** PASS (iteration 1)
**Files changed:** 1
**Tests added:** 0
**ADRs written:** none (ADR-0086 amended)

---

## 2026-11-10 13:48 -- Task verified and completed: agentic-workflow-mdzxh - The modeling skill accepts several task ids for refine, promote and dismiss, handled together in one session

**Type:** Work / Task completion
**Task:** agentic-workflow-mdzxh - The modeling skill accepts several task ids for refine, promote and dismiss, handled together in one session
**Summary:** modeling multi-id grammar for refine, promote and dismiss (ADR-0087)
**Duration:** 14m
**Verification:** PASS (iteration 1)
**Files changed:** 3
**Tests added:** 8
**ADRs written:** ADR-0087

---

## 2026-11-10 13:46 -- Batch started: [infrastructure-c6q8x]

**Type:** Work / Batch start
**Tasks:** infrastructure-c6q8x - The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command
**Parallel:** yes (wave 3, 1 worker — fills the free slot alongside in-flight mdzxh + mg284; infrastructure-zxv5y and infrastructure-a79w7 also newly ready but held to a later wave — all three edit dashboard/tui/ reducer/render, so dispatching them together would only stack merge conflicts; c6q8x first since it unblocks 3 tasks)

---

## 2026-11-10 13:46 -- Task verified and completed: infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board

**Type:** Work / Task completion
**Task:** infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board
**Summary:** agentheim-dashboard board — terminal kanban walking skeleton
**Duration:** 14m
**Verification:** PASS (iteration 3)
**Files changed:** 10
**Tests added:** 18
**ADRs written:** none

---

## 2026-11-10 13:44 -- Verification failed: infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal (walking skeleton)

**Type:** Work / Verification failure
**Task:** infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal (walking skeleton)
**Iteration:** 2 of 3
**Reasons:** README_DELTA empty although the diff adds the board/tui CLI verb and a transport-free read-only terminal UI surface the infrastructure README does not describe
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 13:41 -- Batch started: [agentic-workflow-mdzxh, infrastructure-mg284]

**Type:** Work / Batch start
**Tasks:** agentic-workflow-mdzxh - The modeling skill accepts several task ids for refine, promote and dismiss, handled together in one session, infrastructure-mg284 - Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting
**Parallel:** yes (2 workers, wave 2 — alongside infrastructure-rch2v iteration-2 re-dispatch; mg284 is a PARTIAL run per builder: non-interactive Herdr CLI probes + a probe script, interactive key/mouse/resize items handed back to the builder)

---

## 2026-11-10 13:41 -- Verification failed: infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal (walking skeleton)

**Type:** Work / Verification failure
**Task:** infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal (walking skeleton)
**Iteration:** 1 of 3
**Reasons:** NO_COLOR acceptance criterion untested end-to-end — the test drives render() with color:false directly and never exercises colorEnabled(env) via runBoard
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-10 13:40 -- Task verified and completed: agentic-workflow-vfdhc - Command builders accept an id array, and a pure selection-eligibility module backs hints like promote 3 of 5

**Type:** Work / Task completion
**Task:** agentic-workflow-vfdhc - Command builders accept an id array, and a pure selection-eligibility module backs hints like promote 3 of 5
**Summary:** command builders accept an id array; pure selection-eligibility module
**Duration:** 7m
**Verification:** PASS (iteration 1)
**Files changed:** 3
**Tests added:** 5
**ADRs written:** none

---

## 2026-11-10 13:40 -- Task verified and completed: infrastructure-zvzed - Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server

**Type:** Work / Task completion
**Task:** infrastructure-zvzed - Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server
**Summary:** extract Herdr launch plumbing into lib/herdr-launch.mjs
**Duration:** 6m
**Verification:** PASS (iteration 1)
**Files changed:** 3
**Tests added:** 8
**ADRs written:** none

---

## 2026-11-10 13:34 -- Batch started: [infrastructure-rch2v, agentic-workflow-vfdhc, infrastructure-zvzed]

**Type:** Work / Batch start
**Tasks:** infrastructure-rch2v - agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board, agentic-workflow-vfdhc - Command builders accept an id array, and a pure selection-eligibility module backs hints like promote 3 of 5, infrastructure-zvzed - Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server
**Parallel:** yes (3 workers — cap 3; agentic-workflow-mdzxh and infrastructure-mg284 held to next wave; ADR-0086 accepted by builder at batch start)

---

## 2026-11-10 13:27 -- Modeling / Captured: terminal kanban board for Herdr panes (12 tasks)

**Type:** Modeling / Capture
**BC:** infrastructure, agentic-workflow
**Filed to:** todo (infrastructure-mg284, agentic-workflow-vfdhc, infrastructure-zvzed, agentic-workflow-mdzxh, infrastructure-rch2v, infrastructure-c6q8x, infrastructure-fq5hh, infrastructure-zxv5y, infrastructure-m70rr, infrastructure-a79w7); backlog (infrastructure-d060v, infrastructure-mqbhr)
**Summary:** A terminal kanban board for Herdr panes (`agentheim-dashboard board`): keyboard-first, mouse where the terminal allows, multi-select with refine / promote / work / dismiss on the eligible subset in one session, task reader, capture prompt, dependency cues, sessions opening beside the board pane. Decomposed into 12 tasks; walking skeleton is infrastructure-rch2v.
**ADRs written:** ADR-0086 (proposed)

---

## 2026-11-10 13:07 -- Modeling / Captured: infrastructure-zrcd1 - Bundle only the flowchart diagram type of mermaid, so a mermaid upgrade commits far less than ~3.3 MB of dist chunks

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** backlog
**Summary:** Follow-up to PR #6: restrict the bundled mermaid to the flowchart diagram type so each mermaid upgrade commits far less than ~3.3 MB of dist chunks; blocked until PR #6 merges.

---

## 2026-11-03 21:07 -- Work session ended

**Type:** Work / Session end
**Duration:** 9m
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 1
**Lost-result escalations:** 0
**Dispatches:** es288: 2
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 21:07 -- Task verified and completed: agentic-workflow-es288 - Open doc readers (slide-over + main-pane reader) re-fetch when the tree changes, follow a moved task by id, and never flicker on unchanged text

**Type:** Work / Task completion
**Task:** agentic-workflow-es288 - Open doc readers (slide-over + main-pane reader) re-fetch when the tree changes, follow a moved task by id, and never flicker on unchanged text
**Summary:** open doc readers re-fetch on every structural live-tree update, follow a moved task by id, and skip identical text
**Duration:** 8m
**Verification:** PASS (iteration 2)
**Files changed:** 6
**Tests added:** 13
**ADRs written:** none

---

## 2026-11-03 21:03 -- Verification failed: agentic-workflow-es288 - Open doc readers re-fetch on tree change

**Type:** Work / Verification failure
**Task:** agentic-workflow-es288 - Open doc readers re-fetch on tree change
**Iteration:** 1 of 3
**Reasons:** Criteria 1-7 have only controller-level or source-regex tests; neither reader is mounted although dashboard/test/dom-harness.mjs (jsdom) exists
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-03 20:59 -- Batch started: [agentic-workflow-es288]

**Type:** Work / Batch start
**Tasks:** agentic-workflow-es288 - Open doc readers (slide-over + main-pane reader) re-fetch when the tree changes, follow a moved task by id, and never flicker on unchanged text
**Parallel:** scoped — builder named agentic-workflow-es288; 0 other ready tasks not dispatched

---

## 2026-11-03 20:58 -- Modeling / Promoted: agentic-workflow-es288 - Open doc readers (slide-over + main-pane reader) re-fetch when the tree changes, follow a moved task by id, and never flicker on unchanged text

**Type:** Modeling / Promote
**BC:** agentic-workflow
**From → To:** backlog → todo

---

## 2026-11-03 20:58 -- Modeling / Refined: agentic-workflow-es288 - Open doc readers re-fetch on tree change

**Type:** Modeling / Refine
**BC:** agentic-workflow
**Status after:** todo
**Summary:** Readers re-fetch on every structural hub update (watcher debounce keeps only the last path, so path-exact matching would miss edits); byte-identical text skips the state update; an open task is followed by id across folder moves; failed live re-fetches keep the last content; subscription injected from board.js.

---

## 2026-11-03 20:56 -- Modeling / Refined: agentic-workflow-wq4nd - Fix stale wording on the guard carve-out and the README lint count

**Type:** Modeling / Refine
**BC:** agentic-workflow
**Status after:** dismissed
**Summary:** Refinement found the guard-wording half already done (worker.md, verifier.md, work/SKILL.md name the ADR-0085 styleguide carve-out since gvcy8). The README half was a prose paragraph a worker cannot edit via README_DELTA, so modeling fixed it directly: the Test command paragraph now lists all four live-tree lints (adds context-map-notation-lint) and drops the stale count. Task dismissed per builder.

---

## 2026-11-03 20:56 -- Modeling / Dismissed: agentic-workflow-wq4nd

**Type:** Modeling / Dismiss
**Dismissed:**
- agentic-workflow-wq4nd - Fix stale wording on the guard's styleguide carve-out and the README lint count (agentic-workflow)

---

## 2026-11-03 20:55 -- Capture / Captured: agentic-workflow-wq4nd - Fix stale wording on the guard's styleguide carve-out and the README lint count

**Type:** Capture
**BC:** agentic-workflow
**Filed to:** backlog
**Summary:** Fix stale wording: worker/verifier/work SKILL omit the ADR-0085 styleguide carve-out; README lint count likely stale after dd8yn

---

## 2026-11-03 19:57 -- Work session ended

**Type:** Work / Session end
**Duration:** 16m
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** agentic-workflow-e3zby: 3
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 0% product-facing / 100% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 19:56 -- Task verified and completed: agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides, so symlinked project paths (incl. macOS /var → /private/var) no longer silently refuse worker files; fixes the red "real checkpoint invocation" lib test

**Type:** Work / Task completion
**Task:** agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides, so symlinked project paths (incl. macOS /var → /private/var) no longer silently refuse worker files; fixes the red "real checkpoint invocation" lib test
**Summary:** checkpoint guard resolves real paths on both sides so symlinked project paths (macOS /var) no longer silently refuse worker files; ADR-0057 amended
**Duration:** 14m
**Verification:** PASS (iteration 3)
**Files changed:** 2
**Tests added:** 3
**ADRs written:** ADR-0057 amendment

---

## 2026-11-03 19:54 -- Verification failed: agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides

**Type:** Work / Verification failure
**Task:** agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides
**Iteration:** 2 of 3
**Reasons:** realpathSync relaxes ADR-0057 pure/node:path-only guard without an amendment; module header now contradicts code
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-03 19:51 -- Verification failed: agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides

**Type:** Work / Verification failure
**Task:** agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides
**Iteration:** 1 of 3
**Reasons:** one test added for criteria naming four behaviours; missing reverse mixed form, deleted-entry, genuinely-outside and caller-path-preservation tests
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-03 19:49 -- Batch started: [agentic-workflow-e3zby]

**Type:** Work / Batch start
**Tasks:** agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides, so symlinked project paths (incl. macOS /var → /private/var) no longer silently refuse worker files; fixes the red "real checkpoint invocation" lib test
**Parallel:** scoped — builder named agentic-workflow-e3zby; no other ready tasks dispatched

---

## 2026-11-03 19:48 -- Modeling / Promoted: agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides, so symlinked project paths (incl. macOS /var → /private/var) no longer silently refuse worker files; fixes the red "real checkpoint invocation" lib test

**Type:** Modeling / Promote
**BC:** agentic-workflow
**From → To:** backlog → todo

---

## 2026-11-03 19:48 -- Modeling / Refined: agentic-workflow-e3zby - Checkpoint guard compares real paths on both sides

**Type:** Modeling / Refine
**BC:** agentic-workflow
**Status after:** todo
**Summary:** Confirmed root cause (macOS /var → /private/var vs un-normalised path.relative in lib/derived-artifact-guard.mjs). Builder widened scope: fix the guard (real paths on both sides, deleted-file ancestor fallback, caller paths preserved in the manifest) so symlinked project paths no longer silently refuse worker files; plus symlink regression tests.

---

## 2026-11-03 19:36 -- Capture / Captured: agentic-workflow-e3zby - Fix the red "real checkpoint invocation" lib test — realpath its mkdtemp fixture root (macOS /var vs /private/var mismatch)

**Type:** Capture
**BC:** agentic-workflow
**Filed to:** backlog
**Summary:** Fix the red real-checkpoint-invocation lib test: realpath the mkdtemp fixture root (macOS /var vs /private/var).

---

## 2026-11-03 19:34 -- Work session ended

**Type:** Work / Session end
**Duration:** 1h20m (incl. API rate-limit pause)
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** design-system-kw15t: 2 (plus one resume after a rate-limit interruption)
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 19:34 -- Task verified and completed: design-system-kw15t - Markdown primitive renders ```mermaid fenced blocks as diagrams, in every doc the dashboard shows (context map, ADRs, READMEs, research)

**Type:** Work / Task completion
**Task:** design-system-kw15t - Markdown primitive renders ```mermaid fenced blocks as diagrams, in every doc the dashboard shows (context map, ADRs, READMEs, research)
**Summary:** Markdown primitive renders mermaid fences as token-themed SVG diagrams via a lazy mermaid chunk (ADR-0083); error fallback, theme-flip re-render, render cache, unique ids, canvas specimen
**Duration:** 1h12m (incl. rate-limit pause)
**Verification:** PASS (iteration 2)
**Files changed:** 9
**Tests added:** 14
**ADRs written:** none

---

## 2026-11-03 19:32 -- Verification failed: design-system-kw15t - Markdown primitive renders mermaid fences as diagrams

**Type:** Work / Verification failure
**Task:** design-system-kw15t - Markdown primitive renders mermaid fences as diagrams
**Iteration:** 1 of 3
**Reasons:** README_DELTA targets nonexistent section Ubiquitous language (appended-fallback would land inside ## Pointers); code and tests pass
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-03 15:32 -- Batch started: [design-system-kw15t]

**Type:** Work / Batch start
**Tasks:** design-system-kw15t - Markdown primitive renders ```mermaid fenced blocks as diagrams, in every doc the dashboard shows (context map, ADRs, READMEs, research)
**Parallel:** scoped — builder named design-system-kw15t; no other ready tasks dispatched

---

## 2026-11-03 15:31 -- Work session ended

**Type:** Work / Session end
**Duration:** 10m30s
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 1 (RESULT header missing CONCEPT_CANDIDATE; same worker re-emitted, no code change)
**Lost-result escalations:** 0
**Dispatches:** agentic-workflow-gvcy8: 1
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 0% product-facing / 100% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 15:31 -- Task verified and completed: agentic-workflow-gvcy8 - Exempt the design-system styleguide source (.agentheim/knowledge/contexts/design-system/styleguide/) from the worker bookkeeping-path guard — it is source code, not bookkeeping

**Type:** Work / Task completion
**Task:** agentic-workflow-gvcy8 - Exempt the design-system styleguide source (.agentheim/knowledge/contexts/design-system/styleguide/) from the worker bookkeeping-path guard — it is source code, not bookkeeping
**Summary:** exempt design-system styleguide source from the worker bookkeeping-path guard (ADR-0085); doctrine states the carve-out once and points to it
**Duration:** 8m40s
**Verification:** PASS (iteration 1)
**Files changed:** 6
**Tests added:** 4
**ADRs written:** ADR-0085

---

## 2026-11-03 15:26 -- Batch started: [agentic-workflow-gvcy8]

**Type:** Work / Batch start
**Tasks:** agentic-workflow-gvcy8 - Exempt the design-system styleguide source (.agentheim/knowledge/contexts/design-system/styleguide/) from the worker bookkeeping-path guard — it is source code, not bookkeeping
**Parallel:** scoped — builder named agentic-workflow-gvcy8; design-system-kw15t waits on it (not ready), no other ready tasks

---

## 2026-11-03 15:26 -- Modeling / Captured: agentic-workflow-gvcy8 - Exempt the design-system styleguide source (.agentheim/knowledge/contexts/design-system/styleguide/) from the worker bookkeeping-path guard — it is source code, not bookkeeping

**Type:** Modeling / Capture
**BC:** agentic-workflow
**Filed to:** todo
**Summary:** Bug found preparing design-system-kw15t: ADR-0078 put styleguide source under .agentheim/, and the ghcaj checkpoint guard refuses every .agentheim/ path, so no worker can edit the styleguide. Builder chose a narrow exemption; kw15t now depends on this.

---

## 2026-11-03 15:24 -- Modeling / Promoted: design-system-kw15t - Markdown primitive renders ```mermaid fenced blocks as diagrams, in every doc the dashboard shows (context map, ADRs, READMEs, research)

**Type:** Modeling / Promote
**BC:** design-system
**From → To:** backlog → todo

---

## 2026-11-03 15:24 -- Work session ended

**Type:** Work / Session end
**Duration:** 6m10s (dispatch to integration; preceded by a dashboard node_modules repair — Homebrew openssl@3 cert.pem link restored by the builder, npm ci re-run)
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-yaajt: 1
**Commits:** 2
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 15:24 -- Task verified and completed: infrastructure-yaajt - Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs

**Type:** Work / Task completion
**Task:** infrastructure-yaajt - Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs
**Summary:** dashboard build emits app.js + content-hashed lazy chunks (esbuild splitting, ADR-0083); mermaid pinned 11.17.2; package.json/lock become build-stamp inputs
**Duration:** 4m10s
**Verification:** PASS (iteration 1)
**Files changed:** 8
**Tests added:** 6
**ADRs written:** none

---

## 2026-11-03 15:19 -- Batch started: [infrastructure-yaajt]

**Type:** Work / Batch start
**Tasks:** infrastructure-yaajt - Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs
**Parallel:** scoped — builder named infrastructure-yaajt; 0 other ready tasks not dispatched

---

## 2026-11-03 15:08 -- Work session ended

**Type:** Work / Session end
**Duration:** 19m10s
**Completed:** 1 (first-try PASS: 0, re-dispatched: 1, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** agentic-workflow-dd8yn: 2
**Commits:** 3
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** left behind (user WIP, 1 files)

---

## 2026-11-03 15:08 -- Task verified and completed: agentic-workflow-dd8yn - context-map.md carries an authored ```mermaid relationship diagram alongside its prose — brainstorm's template and the strategic-modeler's output emit and maintain it

**Type:** Work / Task completion
**Task:** agentic-workflow-dd8yn - context-map.md carries an authored ```mermaid relationship diagram alongside its prose — brainstorm's template and the strategic-modeler's output emit and maintain it
**Summary:** context-map.md gains an authored mermaid relationship diagram — notation reference, brainstorm/strategic-modeler/worker wiring, live-tree lint
**Duration:** 19m10s
**Verification:** PASS (iteration 2)
**Files changed:** 6
**Tests added:** 8
**ADRs written:** ADR-0084

---

## 2026-11-03 15:04 -- Verification failed: agentic-workflow-dd8yn - context-map.md carries an authored mermaid relationship diagram

**Type:** Work / Verification failure
**Task:** agentic-workflow-dd8yn - context-map.md carries an authored mermaid relationship diagram
**Iteration:** 1 of 3
**Reasons:** README_DELTA empty despite a new BC convention/lint (ubiquitous language + Test command lint list go stale), advisory: no ADR for authored-not-derived/prose-wins
**Iteration hint:** likely-fixable
**Next:** re-dispatched worker

---

## 2026-11-03 15:04 -- Modeling / Promoted: infrastructure-yaajt - Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs

**Type:** Modeling / Promote
**BC:** infrastructure
**From → To:** backlog → todo

---

## 2026-11-03 15:04 -- Modeling / Refined: design-system-kw15t - Markdown primitive renders mermaid fences as diagrams

**Type:** Modeling / Refine
**BC:** design-system
**Status after:** backlog
**Summary:** Architect pass: mermaid ships as a lazily-loaded esbuild chunk (ADR-0083, accepted by builder); token-to-themeVariables mapping, MutationObserver theme re-render, strict security, serialized render queue and cache specified; SSE re-render assumption corrected (open docs do not re-fetch today).
**Split into:** infrastructure-yaajt (build code-splitting, blocks kw15t), agentic-workflow-es288 (optional open-doc re-fetch)
**ADRs written:** ADR-0083

---

## 2026-11-03 15:04 -- Modeling / Captured: agentic-workflow-es288 - Open doc readers (slide-over + main-pane reader) re-fetch when their file changes on disk

**Type:** Modeling / Capture
**BC:** agentic-workflow
**Filed to:** backlog
**Summary:** Optional follow-up from design-system-kw15t refinement: open doc readers re-fetch when their file changes on disk.

---

## 2026-11-03 15:04 -- Modeling / Captured: infrastructure-yaajt - Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** backlog
**Summary:** Split from design-system-kw15t refinement: dashboard build switches to esbuild code-splitting (dist/app.js + dist/chunks/), pins mermaid, adds dependency pins to the build stamp (ADR-0083).

---

## 2026-11-03 14:59 -- Batch started: [agentic-workflow-dd8yn]

**Type:** Work / Batch start
**Tasks:** agentic-workflow-dd8yn - context-map.md carries an authored ```mermaid relationship diagram alongside its prose — brainstorm's template and the strategic-modeler's output emit and maintain it
**Parallel:** scoped — builder named agentic-workflow-dd8yn; 0 other ready tasks not dispatched

---

## 2026-11-03 14:55 -- Modeling / Promoted: agentic-workflow-dd8yn - context-map.md carries an authored ```mermaid relationship diagram alongside its prose — brainstorm's template and the strategic-modeler's output emit and maintain it

**Type:** Modeling / Promote
**BC:** agentic-workflow
**From → To:** backlog → todo

---

## 2026-11-03 14:55 -- Modeling / Refined: agentic-workflow-dd8yn - context-map.md carries an authored mermaid relationship diagram

**Type:** Modeling / Refine
**BC:** agentic-workflow
**Status after:** todo
**Summary:** Builder decisions: lint the doctrine surfaces (notation reference, brainstorm template, strategic-modeler, worker.md) as ADR-0059 enforcement; only strategic-modeler/brainstorm edit the diagram (README_DELTA cannot edit inside a fence), prose wins on conflict; backfill existing maps when next touched. Canonical notation in a new references/context-map-notation.md with theme-neutral classDefs and a fixed edge-label vocabulary.

---

## 2026-11-03 14:51 -- Modeling / Captured: agentic-workflow-dd8yn - context-map.md carries an authored ```mermaid relationship diagram alongside its prose — brainstorm's template and the strategic-modeler's output emit and maintain it

**Type:** Modeling / Capture
**BC:** agentic-workflow
**Filed to:** backlog
**Summary:** context-map.md gains an authored mermaid relationship diagram alongside the prose, emitted by brainstorm and maintained by strategic-modeler.

---

## 2026-11-03 14:51 -- Modeling / Captured: design-system-kw15t - Markdown primitive renders ```mermaid fenced blocks as diagrams, in every doc the dashboard shows (context map, ADRs, READMEs, research)

**Type:** Modeling / Capture
**BC:** design-system
**Filed to:** backlog
**Summary:** Dashboard Markdown renders mermaid fences as diagrams in every doc; offline bundling (lazy chunk) to be decided in refinement.

---

## 2026-11-01 15:32 -- Release shipped: v0.9.7

**Type:** Release
**Version:** 0.9.6 → 0.9.7 (patch — a Herdr-mediated launch into an existing project workspace now opens the session as a right-hand split of the focused pane instead of a new tab)
**Manifest:** `.claude-plugin/plugin.json` bumped, committed `6d64bee`
**Marketplace ref:** `.claude-plugin/marketplace.json` pinned to `v0.9.7` (same commit)
**Changelog:** `CHANGELOG.md` `[Unreleased]` → `[0.9.7]` section rolled (same commit)
**Pushed:** yes — `main` + `v0.9.7` atomically (`4222dbd..6d64bee` on `origin/main`)
**Tag:** `v0.9.7` (annotated) → `6d64bee`, pushed to origin
**GitHub Release:** created via `gh` (from CHANGELOG)

---

## 2026-11-01 15:23 -- Work session ended

**Type:** Work / Session end
**Duration:** ~12m (batch start 15:15 to session end)
**Completed:** 1 (first-try PASS: 1, re-dispatched: 0, skipped: 0)
**Bounced:** 0
**Failed:** 0
**Escalated after verification:** 0
**Lost-result re-dispatches:** 0
**Lost-result escalations:** 0
**Dispatches:** infrastructure-cztns: 1
**Commits:** 3
**Vision-conformance:** none — batch aligns with vision
**Batch mix:** 100% product-facing / 0% harness / 0% bookkeeping (1 task)
**Carry-over:** none — working tree clean; no non-main worktrees; 1 stranded RESULT sidecar removed; full suite in worktree 1972/1972

---

## 2026-11-01 15:22 -- Task verified and completed: infrastructure-cztns - A Herdr-mediated launch into an existing project workspace should open the new session in a new pane, split right off the focused pane, instead of a new tab; amends ADR-0082 §5

**Type:** Work / Task completion
**Task:** infrastructure-cztns - A Herdr-mediated launch into an existing project workspace should open the new session in a new pane, split right off the focused pane, instead of a new tab; amends ADR-0082 §5
**Summary:** Herdr-mediated launch into an existing project workspace now splits the focused pane of its active tab to the right (pane split) instead of opening a new tab; cold workspace-create path unchanged
**Duration:** 5m
**Verification:** PASS (iteration 1)
**Result source:** sidecar · layout both+sentinel · sidecar present
**Files changed:** 2
**Tests added:** 7
**ADRs written:** none (ADR-0082 amended §5)

---

## 2026-11-01 15:15 -- Batch started: [infrastructure-cztns]

**Type:** Work / Batch start
**Tasks:** infrastructure-cztns - A Herdr-mediated launch into an existing project workspace should open the new session in a new pane, split right off the focused pane, instead of a new tab; amends ADR-0082 §5
**Parallel:** no (1 worker — the only ready task across all contexts)

---

## 2026-11-01 15:12 -- Modeling / Captured: infrastructure-cztns - A Herdr-mediated launch into an existing project workspace should open the new session in a new pane, split right off the focused pane, instead of a new tab; amends ADR-0082 §5

**Type:** Modeling / Capture
**BC:** infrastructure
**Filed to:** todo
**Summary:** A Herdr-mediated launch into an existing project workspace now splits the focused pane to the right (pane split --focus) instead of opening a new tab; the cold workspace-create path is unchanged. Amends ADR-0082 §5.

---

