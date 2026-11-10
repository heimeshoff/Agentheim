---
id: ADR-0086
title: Terminal kanban board (TUI) — raw ANSI on Node stdlib, direct tree read, direct Herdr launch beside the board, a `board` verb on agentheim-dashboard
scope: infrastructure
status: accepted
date: 2026-11-10
related_tasks: [infrastructure-mg284, agentic-workflow-vfdhc, infrastructure-zvzed, agentic-workflow-mdzxh, infrastructure-rch2v, infrastructure-d060v, infrastructure-c6q8x, infrastructure-mqbhr, infrastructure-fq5hh, infrastructure-zxv5y, infrastructure-m70rr, infrastructure-a79w7, infrastructure-h8w2n]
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

## Amendment (2026-11-10, infrastructure-mg284)

The terminal/Herdr spike (partial run: the non-interactive probes were observed on a live Herdr 0.9.x; SGR mouse reporting and a real-keyboard/real-window run are still pending the builder) confirms the decision and refines §3 and the residual unknowns:

- **Env vars confirmed.** `HERDR_PANE_ID`, `HERDR_TAB_ID`, `HERDR_WORKSPACE_ID` (plus `HERDR_ENV=1`, `HERDR_BIN_PATH`, `HERDR_SOCKET_PATH`, `TERM_PROGRAM=herdr`) are present in a pane process and survive shell shim -> `node` launcher -> `spawn(..., {stdio:'inherit'})` -> child, `HERDR_PANE_ID` being the pane's own id (the board pane). Unknown 3's env premise holds.
- **§3 `pane neighbor` shape.** With no neighbour the command exits 0 and returns a `neighbor` object WITHOUT a `neighbor_pane_id` key (it is not an error and not an empty result); with one, `neighbor_pane_id` is present. The response embeds the whole tab layout; read only `.result.neighbor.neighbor_pane_id`, absent meaning "none".
- **§3 `pane get` on a closed pane.** Exits 1 with `{"error":{"code":"pane_not_found"}}`. Pane ids are not reused. The anchor validation is `exit != 0` / `error.code == "pane_not_found"`.
- **§3 non-focused split + `agent start` (unknown 4).** `pane split --pane <non-focused> --direction ... --no-focus` splits the named pane (not the focused one) and `agent start` into the new pane detects the agent there. Two refinements: every `pane split` MUST pass `--cwd <project root>` (a split without it inherits the source pane's live shell cwd, which can be an untrusted folder), and `agent start` may return error `agent_not_ready` although the agent did launch (blocked at a startup dialog); the launch effect treats that code as "launched, needs the builder", not as a failed launch.
- **§3 focus.** `--focus` moves UI focus and `pane layout.focused_pane_id` to the newly split pane; `--no-focus` leaves it on the previously focused pane. Which of the two the TUI uses remains the builder's choice. Read focus only from `pane layout`; `pane list`'s `focused` field disagreed with it in several snapshots.
- **Resize (part of unknown 1).** Confirmed: a Node child in a Herdr pane receives `process.stdout` `'resize'` events, with `columns`/`rows` updated, when sibling panes are split/closed.
- **Raw keys (part of unknown 1).** Confirmed in a Herdr pane for keys injected via `pane send-keys` (CSI-form arrows, CR Enter, lone ESC); real-keyboard timing and the plain Windows Terminal half are PENDING the builder's probe run.
- **OSC 52 (unknown 2, clipboard half).** Confirmed end to end: a Herdr pane process's OSC 52 write reached the Windows clipboard (read back with `Get-Clipboard`). It stays the ladder's universal last resort (host-terminal dependent); PowerShell `Set-Clipboard` stays first on win32.
- **Still open.** SGR mouse reporting (1000/1006) under ConPTY, outside and inside a Herdr pane (unknowns 1 and 2, mouse half), tracked by infrastructure-h8w2n.

## Amendment (2026-11-10, infrastructure-h8w2n)

The builder ran the interactive terminal probe on Windows 11 in two environments: (A) plain Windows Terminal, (B) a Herdr pane. This closes the mouse halves of residual unknowns 1 and 2, and the real-keyboard / real-window halves left PENDING by the infrastructure-mg284 amendment. Verdicts, per environment:

| Capability | A: plain Windows Terminal | B: Herdr pane |
|---|---|---|
| SGR left click (press/release) | yes | yes |
| SGR right click | yes | **no** (Herdr's own context menu consumes it; it never reaches the pane) |
| SGR wheel | yes | yes |
| Real-keyboard raw keys | yes | yes (arrows, space, letters observed) |
| Real-window resize reaches the child | yes (89 events) | yes (68 events) |
| OSC 52 reaches the clipboard | yes | yes |

Provenance, stated honestly:
- Run A observed `a`, CR Enter, lone ESC, Tab and CSI arrows (`\x1b[A/B/C/D`), plus left and right press/release and wheel-up.
- Run B's raw-key observation covers arrows, space and letters only. Enter, Esc and Tab were not pressed in run B; they rest on infrastructure-mg284's injected-key test in a Herdr pane (CR Enter and lone ESC confirmed).
- Run B's wheel verdict is **builder-confirmed, not from the JSON**: the `mouse_wheel` line was lost in the paste, and the builder reported that both wheel-up and wheel-down echoed in the probe's mouse stage.
- Run A's VERDICT JSON had its closing brace repaired and run B's had a stray prompt line removed; every other field is as pasted. The builder did not fill the yes/no template; the verdicts above are read from the JSON.

Consequences for the decision:
- **Unknowns 1 and 2 are closed** for the mouse halves: SGR 1000/1006 reports (left click, wheel) and raw keys arrive correctly under ConPTY both in Windows Terminal and inside a Herdr pane, and Herdr passes mouse and OSC 52 through to a pane process (right-click excepted). Mouse is removed from the "Still open" list of the infrastructure-mg284 amendment; nothing about mouse remains open.
- **No blanket `no` anywhere, so no keyboard-only fallback is required.** Mouse reporting (`?1000h ?1006h`) may be switched on in both environments; it is still switched off on every exit path.
- **Mitigation for the one gap (right-click inside Herdr).** No action may be reachable only by right-click: any right-click affordance needs a keyboard or left-click equivalent, and right-click events are ignored without error where they do arrive. Follow-up infrastructure-k3r7q narrows infrastructure-d060v accordingly.
- Keyboard stays the primary input (ADR-0086 unchanged); mouse remains an additive convenience.
- The probe script `scripts/spikes/tui-terminal-probe.mjs` has served its purpose and is deleted.

## Amendment (2026-11-10, infrastructure-p4v7k)

The builder settled the open focus choice from the infrastructure-mg284 amendment. **A launch from the terminal board passes `--no-focus` on every `pane split`, so UI focus stays on the board pane.** The builder keeps navigating and launching, and moves to a session themselves. The web board's Herdr path (ADR-0082, `--focus`) is unchanged. The spike's three launch rules (`--cwd <root>` on every split, `agent_not_ready` counts as "launched, needs the builder", focus read only from `pane layout`) are now acceptance criteria of infrastructure-mqbhr. infrastructure-p4v7k, which carried them, was folded into it and dismissed.
