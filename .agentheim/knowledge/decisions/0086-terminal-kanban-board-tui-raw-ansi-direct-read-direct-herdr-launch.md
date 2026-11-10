---
id: ADR-0086
title: Terminal kanban board (TUI) — raw ANSI on Node stdlib, direct tree read, direct Herdr launch beside the board, a `board` verb on agentheim-dashboard
scope: infrastructure
status: proposed
date: 2026-11-10
related_tasks: [infrastructure-mg284, agentic-workflow-vfdhc, infrastructure-zvzed, agentic-workflow-mdzxh, infrastructure-rch2v, infrastructure-d060v, infrastructure-c6q8x, infrastructure-mqbhr, infrastructure-fq5hh, infrastructure-zxv5y, infrastructure-m70rr, infrastructure-a79w7]
related_adrs: [2, 3, 6, 17, 22, 70, 71, 79, 82]
---

# ADR-0086: Terminal kanban board (TUI)

## Context

The builder runs Claude sessions in Herdr panes and wants the board in a terminal pane: keyboard-first
(mouse too), multi-select, actions on the selection (refine / promote / dismiss via `/agentheim:modeling`,
scoped `/agentheim:work`), in-terminal task reading, a capture prompt line, and blocked/blocked-by cues.
Settled by the builder: sessions open BESIDE the board (first to its right, later ones split the session
area, never the board pane); a mixed selection acts on the eligible subset ("promote 3 of 5") in ONE
session; the TUI is a plain terminal program started from the CLI, launching into Herdr when it is the
selected bridge and otherwise copying the command (parity with the web board's no-bridge fallback).

## Decision

### 1. Rendering — raw ANSI, no library
Node stdlib only (ADR-0002): `process.stdin.setRawMode`, `readline.emitKeypressEvents` plus SGR mouse
reporting (`CSI ?1000h ?1006h`), alt screen, hand-written SGR. No bundled TUI library: `dashboard/dist/` is a
*browser* bundle built by esbuild from devDependencies; a Node-side bundle of ink (React + yoga) would be a
second committed artifact of megabytes to avoid ~400 lines of cell-grid code. Marked/React stay browser-only;
the TUI ships a small own markdown-to-lines renderer (headings, lists, fences, wrap).
Testability seam (three pure layers, one thin tty shell): `reduce(state, inputEvent) -> {state, effects[]}`
(keys/mouse already decoded to events), `render(state, {cols, rows}) -> string[]` (no I/O), and an
effects interpreter (launch, clipboard, read-doc, quit) that is injected. Only the shell touches the tty.
Tests are `node --test` string/state assertions; no pty needed except one spike.

### 2. Data — import the read projection directly; no server dependency
The TUI imports `dashboard/tree.mjs` (`buildTree`), `discovery.mjs`, and `watcher.mjs` in-process, and re-runs
`buildTree` on watcher events (debounced), exactly the projection `/api/tree` serves. Rejected: HTTP/SSE to the
dashboard server (adds a lifecycle dependency — the TUI would have to detect/start/stop a server, and a
bridge token round-trip — for no gain; the server is itself just a wrapper over these modules). With no server
running, nothing changes: the TUI is self-sufficient. Task bodies are read from disk by the same
project-root-confined resolver `/api/doc` uses (extract that guard into a shared function; do not re-derive it).
Read-only (ADR-0017): the TUI never moves, edits or deletes a file; its only effects are the launch/clipboard
side effects (MEDIATED LAUNCH category of ADR-0082, performed by the TUI process itself).

### 3. Launching — call Herdr directly, via an extracted shared module
Not `POST /api/bridge/launch`: that route requires a running server plus its per-process token, and its
topology (workspace/cwd matching, split of the *focused* pane) is exactly what must differ. Extract the
argv/name/model/agent-name derivation and the `herdr` spawn plumbing from `dashboard/bridge-launch-api.mjs`
into a lib module (`lib/herdr-launch.mjs`, using `lib/resolve-herdr.mjs` and `HERDR_CHILD_OPTIONS`), consumed
by both the route and the TUI. The TUI adds a "beside the board" topology:
- Board pane id = `$HERDR_PANE_ID` (Herdr injects `HERDR_WORKSPACE_ID/TAB_ID/PANE_ID` into every managed pane;
  documented in `herdr --skill`). Never the focused pane.
- First session: `herdr pane split --pane <board> --direction right --cwd <root> [--focus]` then
  `agent start --pane <new> -- <argv>`. The new pane id is the in-process **session anchor**.
- Later sessions: `pane split --pane <anchor> --direction down` (stack in the session area); the anchor
  advances to the newest pane. Before each launch the anchor is validated (`herdr pane get`); if closed,
  re-derive it as `pane neighbor --pane <board> --direction right`, and only if that is empty start over with
  the first-session rule. No state is persisted.
- Selected bridge `herdr` but `HERDR_PANE_ID` unset (TUI run in a foreign terminal): use ADR-0082's existing
  workspace/tab topology. Bridge `vscode` or `none`/unset: clipboard (the VS Code `/run` path is not wired in v1;
  adding it is a later, independent follow-up).
- Clipboard fallback (the command text, no startup-only flags — ADR-0082 §8 unchanged): win32 `clip.exe` is
  rejected (encoding); use `powershell -NoProfile -Command Set-Clipboard` fed on stdin, windowsHide;
  darwin `pbcopy`; linux first of `wl-copy`, `xclip -selection clipboard`, `xsel -b`; universal last resort
  OSC 52; if all fail, print the command in a status line so it is selectable.
- Bridge selection read via `lib/bridge-selection.mjs`; `-n`/model/skipPermissions behave as in ADR-0082.

### 4. Command placement and install
A verb on the existing CLI: `agentheim-dashboard board` (alias `tui`), dispatched in `dashboard/launch.mjs`
(resolve-launcher already spawns it with inherited stdio and the consumer cwd, so raw mode works). It runs in
the foreground, not detached, and never starts the HTTP server. No new binary and NO `/setup` change: ADR-0079
installs only the shim, which resolves the launcher from the plugin cache, so the verb ships with the plugin.
Rejected: a second binary (second shim set, second install path, `CLI_FILENAMES` growth, `status` checks).

### 5. Sharing logic with the web board — import, extend, add one pure module
`dashboard/app/{modeling-command,board-data,board-dependencies,board-sort}.js` are framework-free ES modules with
no imports and `dashboard/package.json` is `"type":"module"`, so Node imports them as-is. The TUI imports them;
nothing is re-implemented. Needed additions, made in `app/` so the web can adopt them:
(a) builders accept an id array: `refineCommandFor/promoteCommandFor/dismissCommandFor/workCommandFor(ids)` ->
`... a b c`; a string argument stays byte-identical;
(b) a new pure `app/selection-actions.js`: `isReady(ticket, byId)` (status todo and every `dependsOn` id resolves
to a done task — the web board has no such predicate today because the conductor decides), and
`eligibleFor(action, selection, tickets) -> {eligible, ineligible, hint}` with action eligibility: refine/promote/
dismiss -> backlog (dismiss also todo), work -> ready todo; `hint` = "promote 3 of 5". Dependency cues reuse
`resolveHoverDependencies` plus a `blockedBy` count from `isReady`.
The TUI-only code (reducer, renderer, tty shell, launch effects) lives under `dashboard/tui/`.

### 6. Skill contract — multi-id modeling grammar DOES need a contract change
`skills/modeling/SKILL.md` today resolves ONE task ("Identifying which task the user means", numeric/id/title) and
its mechanics (`promote <id>`, `dismiss <id>` plan/confirm) are single-id; only `/agentheim:work` got a
multi-id grammar (ADR-0071). Emitting `refine a b c` without a contract would make the session guess. A
follow-up ADR plus SKILL change must define, per verb: **promote a b c** = per-id readiness check and promote,
per-id outcome report, one commit (partial success is fine because the TUI pre-filters; unlike work, promote
has no run-wide invariant); **dismiss a b c** = plan every id, present the UNION of cascades once, single
confirm, then one `confirm` per lead (ADR-0022/0073 guards intact); **refine a b c** = one session, tasks
refined sequentially in the given order with cross-task awareness (splits/dependencies may reference siblings).
Until that lands the TUI MUST NOT emit multi-id modeling commands (single-id selections only).

### 7. Styleguide / design-system gate
Does not apply. The gate (brainstorm's styleguide task, "every frontend task depends_on the styleguide") governs
the browser UI and its React/CSS tokens, which a terminal cannot consume. The TUI gets its own small palette
module mapping the board's status/dependency semantics to 16-colour SGR (respecting `NO_COLOR`), owned by the TUI,
not forked from the styleguide.

## Consequences
Positive: zero new dependencies, no server coupling, one launch code path shared with the web route, no
`/setup` change. Negative: a hand-rolled input decoder and mouse handling to maintain; `lib/herdr-launch.mjs`
extraction touches the ADR-0082 route (regression risk, covered by its existing injected-seam tests); the
ready predicate is a second implementation of the conductor's readiness rule and must be pinned by a test
against ADR-0038's ruling. Reversible: the TUI is additive and deletable.

## Residual unknowns (spikes)
1. Windows ConPTY: do SGR mouse reports and raw keys arrive correctly in Herdr panes and Windows Terminal?
2. Does Herdr pass mouse/OSC 52 through to a pane process (the schema only mentions `pixel_mouse`)?
3. `pane neighbor` result shape when no neighbour exists; `pane get` on a closed id; which of `--focus` or
   `--no-focus` is right after a TUI launch (builder preference).
4. `agent start` into a pane split from a non-focused pane: confirm it behaves as in ADR-0082's amendment.
