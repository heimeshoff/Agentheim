# Infrastructure — Index

Catalog of everything in this bounded context: tasks by status, ADRs scoped to this BC,
research touching this BC, and concept synthesis pages.

> Updated by: `modeling` (tasks), `work` (BC-scoped ADRs, concept page links), `research` (BC-scoped reports).

---

## Tasks by status

<!-- task-counts:start -->
- **Backlog:** 1
- **Todo:** 0
- **Doing:** 1
- **Done:** 68
<!-- task-counts:end -->

### Todo
<!-- todo-list:start -->
<!-- todo-list:end -->

### Doing
<!-- doing-list:start -->
- **infrastructure-yaajt** — Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs (feature) — `doing/infrastructure-yaajt-dashboard-build-code-split-chunks.md`
<!-- doing-list:end -->

### Done (current-month entries live; older months archived verbatim under `done-archive/` — kept for prior-art search, ADR-0039 convention)
<!-- done-list:start -->
- **infrastructure-t6qqg** — The dashboard should be reachable from the host when Claude Code runs inside a container or VM sandbox; opt-in bind host and fixed port via environment variables (feature) — `done/infrastructure-t6qqg-dashboard-bind-overrides-sandboxed-runs.md`
- **infrastructure-b86b4** — The herdr bridge is never reported live on macOS and Linux because socketPath looks for <home>/.herdr/herdr.sock, while herdr puts its socket under ${XDG_CONFIG_HOME:-<home>/.config}/herdr/; every dashboard launch silently falls back to the clipboard (bug) (bug) — `done/infrastructure-b86b4-herdr-socket-path-xdg-config-dir.md`
- **infrastructure-getbv** — The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached (bug) — `done/infrastructure-getbv-events-test-tree-changed-flaky-attach-delay.md`
- **infrastructure-epa4a** — The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing (feature) — `done/infrastructure-epa4a-tui-capture-line-wraps.md`
- **infrastructure-t4v8n** — Terminal board done cards cannot be selected and show no checkbox (feature) — `done/infrastructure-t4v8n-terminal-board-done-cards-are-not-selectable.md`
- **infrastructure-mqbhr** — The terminal board launches sessions into Herdr beside its own pane and never splits the board pane a second time (feature) — `done/infrastructure-mqbhr-tui-herdr-beside-board-launch.md`
- **infrastructure-d060v** — The terminal board accepts mouse click and wheel, and re-lays-out when the terminal is resized (feature) — `done/infrastructure-d060v-tui-mouse-and-resize.md`
- **infrastructure-sbk04** — The terminal board shows its columns as tabs and one full-width column of one-row cards, grouped by BC, with a BC filter on b (feature) — `done/infrastructure-sbk04-tui-tabbed-one-column-layout.md`
- **infrastructure-h8w2n** — Builder runs the interactive TUI terminal probe and records verdicts (chore) — `done/infrastructure-h8w2n-builder-runs-the-interactive-tui-terminal-probe-and-records.md`
- **infrastructure-p9d4m** — Terminal board cards show a [ ] or [*] checkbox, drop the cursor chevron, and mark a task depending on the highlighted one with > (feature) — `done/infrastructure-p9d4m-terminal-board-cards-show-a-or-checkbox-drop-the-cursor-chev.md`
- **infrastructure-k7w2r** — The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles (feature) — `done/infrastructure-k7w2r-the-terminal-board-shows-h-for-help-with-a-line-by-line-help.md`
- **infrastructure-m70rr** — A capture prompt line on the terminal board launches a modeling session from typed text (feature) — `done/infrastructure-m70rr-tui-capture-prompt-line.md`
- **infrastructure-zxv5y** — The terminal board opens the highlighted task and shows its markdown in the terminal, scrollable (feature) — `done/infrastructure-zxv5y-tui-read-task-markdown.md`
- **infrastructure-fq5hh** — Refine, promote and dismiss on the terminal board act on the whole eligible selection in one modeling session (feature) — `done/infrastructure-fq5hh-tui-multi-id-modeling-actions.md`
- **infrastructure-a79w7** — The terminal board marks blocked cards and shows what the highlighted card waits on and what waits on it (feature) — `done/infrastructure-a79w7-tui-dependency-cues.md`
- **infrastructure-c6q8x** — The terminal board supports multi-select with an eligibility hint, and fires one scoped work session for the eligible cards or copies the command (feature) — `done/infrastructure-c6q8x-tui-multiselect-and-work-launch.md`
- **infrastructure-mg284** — Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting (spike) — `done/infrastructure-mg284-tui-terminal-herdr-facts.md`
- **infrastructure-rch2v** — agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board (feature) — `done/infrastructure-rch2v-tui-board-skeleton.md`
- **infrastructure-zvzed** — Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server (refactor) — `done/infrastructure-zvzed-extract-herdr-launch-lib.md`
- **infrastructure-cztns** — A Herdr-mediated launch into an existing project workspace should open the new session in a new pane, split right off the focused pane, instead of a new tab; amends ADR-0082 §5 (feature) — `done/infrastructure-cztns-herdr-launch-splits-pane-not-new-tab.md`
<!-- done-list:end -->

### Backlog
<!-- backlog-list:start -->
- **infrastructure-yaajt** — Dashboard build emits lazily-loaded code-split chunks (dist/app.js + dist/chunks/), dependency pins become build-stamp inputs (feature) — `backlog/infrastructure-yaajt-dashboard-build-code-split-chunks.md`
- **infrastructure-zrcd1** — Bundle only the flowchart diagram type of mermaid, so a mermaid upgrade commits far less than ~3.3 MB of dist chunks (refactor) — `backlog/infrastructure-zrcd1-mermaid-flowchart-only-bundle.md`
<!-- backlog-list:end -->


## Pointers

- Knowledge half (ADRs / research / concepts / BC README) for this BC: `../../knowledge/contexts/infrastructure/INDEX.md`
