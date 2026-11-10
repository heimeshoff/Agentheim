---
id: infrastructure-zrcd1
title: Bundle only the flowchart diagram type of mermaid, so a mermaid upgrade commits far less than ~3.3 MB of dist chunks
status: backlog
type: refactor
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-yaajt, design-system-kw15t]
blocks: []
tags: [dashboard, build, mermaid, dist]
related_adrs: []
related_research: []
prior_art: []
---

## Why
PR #6 (Mermaid context-map diagrams) adds esbuild code-splitting (ADR-0083, task
infrastructure-yaajt) and pins mermaid 11.17.2. The committed `dashboard/dist/chunks/`
holds ~3.3 MB across ~75 files — one family per mermaid diagram type (gantt, sequence,
mindmap, wardley, katex, cytoscape layouts, …). Chunk names are content-hashed, so normal
dashboard edits leave them byte-identical (the only chunk shared with `app.js` is a 937-byte
esbuild runtime helper). But every mermaid (and likely esbuild) upgrade rewrites all of them,
and because `dist/` is committed for the offline promise, each upgrade adds ~3.3 MB to git
history permanently.

Context maps only ever use `flowchart LR` (`references/context-map-notation.md`). The builder
decided in the PR #6 review (2026-11-10) to keep committing `dist/` and instead shrink what
gets committed by shipping only the flowchart diagram type.

## What
Restrict the bundled mermaid to the flowchart diagram type. Likely approach: an esbuild
plugin in `dashboard/build.mjs` that stubs every non-flowchart diagram loader (and the
layout/renderer deps only they pull in, e.g. cytoscape, katex), so esbuild never emits their
chunks. A non-flowchart ```` ```mermaid ```` fence then fails to render and falls back to the
existing "Diagram could not be rendered" path (source shown + quiet note) — no new UI.

## Acceptance criteria
- [ ] `dashboard/dist/chunks/` contains no chunk for a non-flowchart diagram type (asserted in `dashboard/test/dist-build.test.mjs` by filename pattern, e.g. no `ganttDiagram-*`, `sequenceDiagram-*`, `mindmap-*`, `katex-*`).
- [ ] `dist-build.test.mjs` asserts the total size of `dist/chunks/` stays under a byte budget, set from the measured result of this task (record the before/after numbers in the Outcome).
- [ ] `dashboard/dist/app.js` does not grow beyond a small tolerance versus pre-task size; mermaid is still reached only through the dynamic `import("mermaid")` (existing lazy-chunk assertions stay green).
- [ ] A flowchart fence renders as an SVG through the real mermaid chunk — covered by a test or a concrete inspectable artifact where jsdom allows; otherwise see the human-eye check below.
- [ ] A non-flowchart fence (e.g. `sequenceDiagram`) shows its source plus the "could not be rendered" note, and the rest of the document still renders (test with an injected loader that mimics the stubbed behaviour).
- [ ] Flowchart diagrams render correctly in both light and dark theme in the styleguide canvas and the live dashboard. [human-eye]

## Notes
- **Blocked until PR #6 is merged** — it depends on infrastructure-yaajt (code-split build,
  ADR-0083) and design-system-kw15t (Markdown primitive mermaid rendering) landing on `main`.
  Neither id exists on `main` yet, so PROMOTE's fail-closed dependency gate keeps this in
  `backlog/` until the merge. Once merged, link ADR-0083 in `related_adrs`.
- Size reduction is a guess (~1 MB remaining for flowchart + dagre + mermaid core); measure
  in the task. If stubbing proves fragile against mermaid's internal diagram registry,
  alternatives worth weighing: importing mermaid's core entry and registering only the
  flowchart diagram, or an esbuild `external`/alias for the unused loaders.
- Consider amending ADR-0083 with the "flowchart-only, upgrades are deliberate" decision.
- The styleguide canvas loads mermaid from esm.sh via its import map (full mermaid) — that is
  outside `dist/` and unaffected; only the bundled dashboard is restricted. Decide whether the
  canvas should mimic the restriction so it doesn't show diagram types the dashboard can't.
