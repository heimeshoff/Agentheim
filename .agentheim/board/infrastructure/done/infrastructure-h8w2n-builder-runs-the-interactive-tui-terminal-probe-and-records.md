---
id: infrastructure-h8w2n
title: Builder runs the interactive TUI terminal probe and records verdicts
status: done
type: chore
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-d060v]
tags: [tui, herdr, spike]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-mg284]
---

## Why
infrastructure-mg284 was a partial run: an agent cannot press keys, click or drag. SGR mouse reporting
(1000/1006) under ConPTY, real-keyboard decoding and real-window resize were left PENDING, outside and
inside a Herdr pane. The mouse slice cannot be built honestly until these are observed.

## What
Two steps, done by different people.

**Step 1: the builder observes (before promotion).** Run `node scripts/spikes/tui-terminal-probe.mjs` from
the repo root twice: (A) in plain Windows Terminal, no Herdr; (B) in a Herdr pane. Follow the four stages
(keys, mouse, resize, osc52); `q` moves on, `y`/`n` answers the last one. Paste each run's
`===== VERDICT =====` JSON block and its filled yes/no template under `## Findings` below, or paste them to
the conductor, who writes them in. Run A's `where` reads `NOT in a herdr pane`; run B's reads `herdr pane <id>`.

**Step 2: a worker records the outcome (after promotion).** Using only the pasted Findings (the worker
never runs the probe):
- Add a dated amendment to ADR-0086 that gives a yes/no per environment for SGR click, SGR wheel,
  real-keyboard raw keys and real-window resize. It closes the mouse halves of residual unknowns 1 and 2
  and takes mouse off the earlier amendment's "Still open" list.
- If any mouse verdict is `no`, the amendment names the mitigation for that environment: keyboard-only,
  with mouse reporting (`?1000h ?1006h`) never switched on there. The worker reports a follow-up that
  narrows infrastructure-d060v to match.
- Delete `scripts/spikes/tui-terminal-probe.mjs`, and `scripts/spikes/` too if it is then empty.

## Acceptance criteria
- [ ] `## Findings` holds two VERDICT JSON blocks: one whose `where` is `NOT in a herdr pane` and one whose `where` starts with `herdr pane`.
- [ ] ADR-0086 has a new dated amendment citing infrastructure-h8w2n, with a yes/no per environment for SGR click, SGR wheel, raw keys and resize.
- [ ] Mouse no longer appears as open in ADR-0086; any `no` mouse verdict has a named mitigation and a reported follow-up for infrastructure-d060v.
- [ ] `scripts/spikes/tui-terminal-probe.mjs` no longer exists, and nothing outside `.agentheim/` refers to it (grep).
- [ ] `node --test lib/test/*.test.mjs` stays green (no production code changes).

## Notes
Readiness gate: this task stays in `backlog/` until `## Findings` holds both VERDICT blocks. Step 1 needs a
person at the keyboard and mouse, and an agent cannot do it (see infrastructure-mg284's partial-run note).
Once the blocks are in, step 2 is mechanical worker work, so promote it then.

If a verdict block is missing a field or a stage was skipped (`osc52_pasted: null`, `mouse_events_total: 0`
after the builder says they did click), the worker records what is there, flags the gap in the amendment,
and stops. (The run-B wheel gap was closed by the builder's own answer, recorded in Findings.) It does not re-run the probe or guess.

## Findings
Recorded 2026-11-10 from the builder's two probe runs (Windows 11). Pasted verbatim, apart from the repairs
noted under each block.

### Run A: plain Windows Terminal

```json
{
  "where": "NOT in a herdr pane",
  "TERM": "(unset)",
  "size_start": "162x86",
  "keys_seen_bytes": [
    "\"a\"",
    "\"\\r\"",
    "\"\\u001b\"",
    "\"\\t\"",
    "\"\\u001b[D\"",
    "\"\\u001b[A\"",
    "\"\\u001b[C\"",
    "\"\\u001b[B\""
  ],
  "mouse_click_left": true,
  "mouse_right_click": true,
  "mouse_wheel": true,
  "mouse_events_total": 23,
  "mouse_sample": [
    "left-press@104,19",
    "left-release@104,19",
    "left-press@30,19",
    "left-release@30,19",
    "wheel-up@30,19",
    "wheel-up@30,19",
    "wheel-up@30,19",
    "wheel-up@30,19"
  ],
  "resize_events": 89,
  "resize_sizes": [
    "161x86",
    "157x86",
    "151x86",
    "138x86",
    "126x86",
    "117x86",
    "109x86",
    "99x86"
  ],
  "osc52_pasted": true
}
```
Repair: the closing `}` was cut off in the paste and has been added back. Every field is present.

Derived yes/no (the builder did not fill in the template; these are read from the JSON):
- raw keys decode correctly: **yes** (`a`, CR Enter, lone ESC, Tab, CSI arrows `\x1b[A/B/C/D`)
- SGR mouse click reports: **yes** (left and right press/release)
- SGR wheel reports: **yes**
- resize reaches the child: **yes** (89 events, columns change)
- OSC 52 reaches the clipboard: **yes**

### Run B: Herdr pane

```json
{
  "where": "herdr pane w1E:pC",
  "TERM": "xterm-256color",
  "size_start": "66x40",
  "keys_seen_bytes": [
    "\"\\u001b[C\"",
    "\"\\u001b[A\"",
    "\"\\u001b[D\"",
    "\"\\u001b[B\"",
    "\" \"",
    "\"b\""
  ],
  "mouse_click_left": true,
  "mouse_right_click": false,
  "mouse_events_total": 22,
  "mouse_sample": [
    "left-press@42,10",
    "left-release@42,10",
    "left-press@39,18",
    "left-release@39,18",
    "left-press@44,11",
    "left-release@44,11",
    "left-press@36,14",
    "left-release@36,14"
  ],
  "resize_events": 68,
  "resize_sizes": [
    "67x40",
    "69x40",
    "76x40",
    "77x40",
    "80x40",
    "84x40",
    "87x40",
    "95x40"
  ],
  "osc52_pasted": true
}
```
Repair: a stray `PS C:\src\heimeshoff\agentic\agentheim>` prompt line was mixed into the paste and has been
removed. **The `mouse_wheel` line is missing** (it was lost where the prompt landed), so the wheel verdict
for Herdr is not in the JSON.

Derived yes/no:
- raw keys decode correctly: **yes for arrows, space and letters.** Enter, Esc and Tab were not pressed in
  this run. infrastructure-mg284 already confirmed injected CR Enter and lone ESC in a Herdr pane.
- SGR mouse click reports: **left yes, right no.** `mouse_right_click: false`; The builder confirmed
  that right-click opens Herdr's own context menu, so Herdr keeps it and it never reaches the pane.
- SGR wheel reports: **yes**, from the builder's answer on 2026-11-10: both wheel-up and wheel-down echoed in stage 2. Only the JSON line was lost in the paste.
- resize reaches the child: **yes** (68 events)
- OSC 52 reaches the clipboard: **yes**

## Outcome

Step 2 done from the builder's recorded Findings (the worker never ran the probe). ADR-0086 gets a 2026-11-10 amendment (reported as `ADR_AMENDMENT`) with yes/no per environment for SGR click, SGR wheel, real-keyboard raw keys, real-window resize and OSC 52. Mouse is not a blanket `no` anywhere, so no keyboard-only fallback is needed; the one gap is right-click inside Herdr (Herdr's own context menu consumes it), mitigated by "no right-click-only action" and reported as follow-up infrastructure-k3r7q, which narrows infrastructure-d060v. `scripts/spikes/tui-terminal-probe.mjs` is deleted (and the now-empty `scripts/spikes/`); grep finds no reference outside `.agentheim/`. `node --test lib/test/*.test.mjs`: 886 pass, 0 fail.

Provenance flags carried into the amendment: Herdr wheel verdict comes from the builder's answer (wheel-up and wheel-down echoed), not the JSON (that line was lost in the paste); Enter/Esc/Tab were not pressed in run B and rest on mg284's injected-key test.
