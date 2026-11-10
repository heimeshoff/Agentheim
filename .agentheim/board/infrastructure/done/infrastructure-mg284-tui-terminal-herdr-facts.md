---
id: infrastructure-mg284
title: Spike the terminal and Herdr facts the terminal board depends on — raw keys, mouse, resize, pane env, split targeting
status: done
type: spike
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-d060v, infrastructure-mqbhr]
tags: [tui, herdr, spike]
related_adrs: [0082, 0086, 0065]
related_research: []
prior_art: []
---

## Why
ADR-0086 (terminal kanban board) rests on assumptions about Herdr panes and Windows terminals
that no documentation confirms. Two later slices (mouse, launching beside the board) cannot be
built honestly until these are observed on a live install.

## What
A throwaway Node probe, run in Windows Terminal and inside a real Herdr pane on the builder's
machine. Record one verdict per item, and amend ADR-0086 wherever a finding contradicts it.

Probe:
- raw-mode key input and SGR mouse reporting (1000/1006) under ConPTY, outside and inside a Herdr pane
- terminal resize events reaching the Node child inside a Herdr pane
- OSC 52 clipboard passthrough inside a Herdr pane
- whether HERDR_PANE_ID / HERDR_TAB_ID / HERDR_WORKSPACE_ID exist and survive the chain
  shim -> launch.mjs -> board process
- `pane split --pane <id>` targeting a pane that is NOT focused, then `agent start` into it
- `pane neighbor` when there is no neighbour, and `pane get` on a closed pane id
- `--focus` versus no focus on the session pane (record what each does; the builder picks)

If, mid-spike, the mitigation is already known and cheap, record it and stop.

## Acceptance criteria
- [ ] A findings note exists with one verdict per probe item and the raw command output behind it.
- [ ] ADR-0086 is amended, or explicitly confirmed, for every finding.
- [ ] Every negative finding names a mitigation and has a follow-up backlog item reported.

## Notes
Needs a live Herdr on the builder's machine (Herdr 0.9.0; the binary is not on Git Bash PATH).
Findings feed the mouse slice and the beside-the-board launch slice, which wait in backlog on this.

## Outcome

**Partial spike run (builder-directed).** An agent cannot press keys, click, or drag a window, so the non-interactive half was observed on the builder's live Herdr (CLI 0.9.0, server 0.9.5, Windows PowerShell 5.1 as the pane shell, Windows 11) and the interactive half was packaged as a throwaway probe, `scripts/spikes/tui-terminal-probe.mjs` (Node stdlib only; not wired to any verb; delete after the verdicts are recorded). Every pane the probe created (w1E:p4..p9) was closed; the topology is back to the single original pane w1E:p3 and focus is on it. No pane of the builder's was split, closed or had an agent started in it.

Method note: `herdr pane split/close/neighbor/get/layout/read/run/send-keys/wait-output` were driven from a Git Bash shell via `$HERDR_BIN_PATH`. Keys were injected with `pane send-keys` (not a physical keyboard). Side effects to know about: (a) one real `claude` was started (and then killed by closing its pane) in a probe pane to test `agent start` — no prompt was ever sent; (b) the OSC 52 test overwrote the Windows clipboard (it now holds a `PROBE-OSC52-...` token; it held a sentinel I had set just before, the builder's earlier clipboard was not read).

### Verdicts (one per probe item)

1. **HERDR_PANE_ID / HERDR_TAB_ID / HERDR_WORKSPACE_ID exist and survive the chain — CONFIRMED.** Chain emulated exactly like `agentheim-dashboard`: shell -> `chain.cmd` (or `node mid.mjs` directly) -> `node` -> `spawn(process.execPath, [child], {stdio:'inherit'})` (the same options `dashboard/resolve-launcher.mjs` uses, no env override) -> child. Raw output inside probe pane w1E:p4 (identical for both the direct and the `cmd /c chain.cmd` shim route):
   ```
   CHILD env:
     HERDR_BIN_PATH=<set>   HERDR_ENV=1   HERDR_PANE_ID=w1E:p4   HERDR_SOCKET_PATH=<set>
     HERDR_TAB_ID=w1E:t1    HERDR_WORKSPACE_ID=w1E   TERM=xterm-256color   TERM_PROGRAM=herdr
   CHILD isTTY stdin/stdout: true true size 108x83
   ```
   The value is the pane's OWN id (p4 inside p4), i.e. the board pane id. Extras worth knowing: `HERDR_ENV=1`, `TERM_PROGRAM=herdr`, `HERDR_BIN_PATH` (absolute herdr.exe of the running release), `HERDR_SOCKET_PATH`; `WT_SESSION` is unset inside the pane. Also observed in this agent's own Git Bash pane (w1E:p3). Caveat: `dashboard/launch.mjs` has no `board` verb yet, so the real verb was not run; the emulation reproduces its spawn options, which is the only thing that matters for env inheritance.

2. **`pane split --pane <id>` targeting a pane that is NOT focused, then `agent start` into it — CONFIRMED, with two sharp edges.**
   - State: p3 focused (UI + `pane layout`), p4 unfocused. `herdr pane split --pane w1E:p4 --direction down --no-focus` -> `{"result":{"pane":{"pane_id":"w1E:p5","focused":false,...}}}`; layout afterwards: p3 left half full height, p4 above p5 in the right column. The split targeted p4 (the explicit pane), not the focused p3; p3 untouched.
   - `herdr agent start mg284probe --kind claude --pane w1E:p5 --timeout 60000` ran `& claude` in p5 and Herdr detected it (`pane list`: `agent=claude st=blocked`). It returned, after 4 s: `{"error":{"code":"agent_not_ready","message":"agent mg284probe is blocked during startup and is not ready for prompts"}}` with exit non-zero. Screen showed Claude's "Quick safety check: Is this a project you created or one you trust?" dialog.
   - Sharp edge 1: **a split WITHOUT `--cwd` inherits the source pane's LIVE shell cwd** (p5/p6 got `...\scratchpad\chain` because the shell in p4 had `cd`ed there, not the cwd recorded at p4's creation). An untrusted cwd makes `agent start` fail `agent_not_ready` on the trust dialog. Always pass `--cwd <project root>` (ADR-0086 §3 already shows it for the first split; make it mandatory for every split).
   - Sharp edge 2: **`agent_not_ready` is returned although the agent DID launch** (named, in the pane, usable via `agent read/send-keys`). The TUI launch effect must treat `error.code === "agent_not_ready"` as "launched, needs the builder" (warn, leave the pane), not as a failed launch to be retried/cleaned up.
   - The `agent start` kind list is closed (pi, claude, codex, gemini, ... ); there is no harmless arbitrary command, so a real claude was the only way to exercise this. A fake executable was not tried.

3. **`pane neighbor` when there is no neighbour — CONFIRMED, shape differs from "empty".** `herdr pane neighbor --pane w1E:p4 --direction right` (nothing to the right) exits 0 and returns `{"result":{"neighbor":{"direction":"right","layout":{...full layout...},"pane_id":"w1E:p4"},"type":"pane_neighbor"}}` — the `neighbor` object simply LACKS `neighbor_pane_id`. With a neighbour (`--direction left` -> `"neighbor_pane_id":"w1E:p3"`, `--direction down` -> `"neighbor_pane_id":"w1E:p5"`). No error, exit 0 both ways. The response embeds the whole tab layout (~700 bytes), so read `.result.neighbor.neighbor_pane_id` and treat absent as "none".

4. **`pane get` on a closed pane id — CONFIRMED.** After `pane close w1E:p5` (`{"result":{"type":"ok"}}`), `herdr pane get w1E:p5` exits 1 with `{"error":{"code":"pane_not_found","message":"pane w1E:p5 not found"}}`; same for a never-existing `w1E:p99`. Pane ids are not reused (next split got p6). ADR-0086 §3's "anchor validated via `pane get`; if closed ..." is implementable as exit code != 0 / `error.code == "pane_not_found"`.

5. **`--focus` versus no focus on a split — OBSERVED (builder picks).**
   - `--no-focus`: the new pane has `"focused":false`; UI focus and `pane layout.focused_pane_id` stay on the previously focused pane (w1E:p3). The builder keeps typing in the board.
   - `--focus`: `herdr pane split --pane w1E:p4 --direction down --focus` returns the new pane `"focused":true`; `pane layout` -> `focused_pane_id=w1E:p6`, `pane list` -> p6 focused. Focus moves to the new session pane even though the split target was p4.
   - After closing the focused pane (and its sibling) focus returned to the original pane p3.
   - Side observation: `pane list`'s `focused` field and `pane layout`'s `focused_pane_id` disagreed in several snapshots (list said `focused=false` for p3 while layout said p3 focused). Use `pane layout .focused_pane_id` as the source of truth, not `pane list`.
   - `herdr --skill` itself advises `--no-focus` "for background work unless the user asked to switch context"; for a board that launches a session the builder will want to talk to, `--focus` is the likelier preference — builder's choice.

6. **Terminal resize events reaching the Node child inside a Herdr pane — CONFIRMED.** Probe run in a Herdr pane (w1E:p7), then the layout was changed with `pane split`/`pane close` on its siblings. The child received `process.stdout` `'resize'` events each time: `109x41` -> `109x83` (sibling closed) -> `54x83` (new split to the right). `columns`/`rows` are live-updated. Not tested: dragging the window with a real mouse (same code path, SIGWINCH-equivalent via ConPTY resize).

7. **Raw-mode key input inside a Herdr pane — CONFIRMED for the keys tested (via `pane send-keys`).** `process.stdin.setRawMode(true)` works in a Herdr pane; `a enter esc tab up down left right` arrived as `"a\r\u001b\t\u001b[A\u001b[B\u001b[D\u001b[C"` (CSI form arrows, CR for Enter, lone ESC). Caveat: these were synthesized by Herdr, arriving as a single chunk; a real keyboard (and an ESC-vs-escape-sequence timing decoder) is PENDING the builder's run. The plain Windows Terminal (no Herdr) half is PENDING.

8. **OSC 52 clipboard passthrough inside a Herdr pane — CONFIRMED (end to end).** The probe in a Herdr pane wrote `ESC ] 52 ; c ; <base64 PROBE-OSC52-1794314676459> ESC \`. Immediately afterwards `powershell.exe Get-Clipboard` returned `PROBE-OSC52-1794314676459` (the sentinel I had set beforehand was replaced). So Herdr forwards OSC 52 to the host terminal and the host terminal honoured it, on this machine. ADR-0086's "OSC 52 as universal last resort" is viable; still keep PowerShell `Set-Clipboard` first on win32 as written (OSC 52 is host-terminal dependent).

9. **SGR mouse reporting (CSI ?1000h ?1006h) under ConPTY, outside AND inside a Herdr pane — PENDING — builder to run `scripts/spikes/tui-terminal-probe.mjs`.** (stage 2). Also PENDING there: real keyboard keys, and a real-window resize, in both plain Windows Terminal and a Herdr pane (run it twice and paste both VERDICT blocks).

### How the builder runs the interactive half
`node scripts/spikes/tui-terminal-probe.mjs` (from the repo root) — once in plain Windows Terminal, once in a Herdr pane. Four stages (keys, mouse, resize, osc52) with on-screen instructions; press `q` to advance, `y`/`n` on the last. It prints a `===== VERDICT =====` JSON block plus a yes/no template. Verified here in a Herdr pane with injected keys, a resized pane and OSC 52; its mouse stage is unexercised.

### ADR-0086 reconciliation
Amendment drafted (see ADR_AMENDMENT): §3 clarified for `pane neighbor`/`pane get`/`agent_not_ready`/`--cwd`/focus; residual unknowns 1 (raw keys), 2 (OSC 52) and 4 (non-focused split + agent start), plus the env-var claim and 3 (neighbor/get shapes) are resolved; the mouse half of unknown 1 and the mouse half of unknown 2 stay open. Everything else in ADR-0086 is confirmed unchanged: the pane ids (`HERDR_PANE_ID`) are exactly the board pane's own id, `pane split --pane <board> --direction right --cwd <root>` is honoured as written, and the clipboard ladder is unaffected.

### Negative findings -> mitigations -> follow-ups
- `agent start` reports `agent_not_ready` for a launched-but-blocked agent, and a split without `--cwd` lands in whatever cwd the source shell currently has -> mitigation: treat `agent_not_ready` as launched-with-warning, always pass `--cwd <root>` -> follow-up backlog item infrastructure-p4v7k.
- `pane list.focused` unreliable vs `pane layout.focused_pane_id` -> mitigation: never read focus from `pane list` -> folded into infrastructure-p4v7k.
- Mouse unverified -> backlog item infrastructure-h8w2n so the interactive half is not lost (it blocks nothing already built; it gates the mouse slice infrastructure-d060v/mqbhr's honesty).

Key file: `C:\src\heimeshoff\agentic\agentheim\.worktrees\infrastructure-mg284\scripts\spikes\tui-terminal-probe.mjs` (throwaway; delete once verdicts are recorded). `node --test lib/test/*.test.mjs`: 878 pass, 0 fail (no production code changed).
