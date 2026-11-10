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
holds 3,431,253 bytes across 106 files — one family per mermaid diagram type (gantt, sequence,
mindmap, wardley, katex, cytoscape layouts, …). Chunk names are content-hashed, so normal
dashboard edits leave them byte-identical (the only chunk shared with `app.js` is a 937-byte
esbuild runtime helper). But every mermaid (and likely esbuild) upgrade rewrites all of them,
and because `dist/` is committed for the offline promise, each upgrade adds ~3.4 MB to git
history permanently.

Context maps only ever use `flowchart LR` (`references/context-map-notation.md`). The builder
decided in the PR #6 review (2026-11-10) to keep committing `dist/` and instead shrink what
gets committed by shipping only the flowchart diagram type.

## What
Add an esbuild plugin to `dashboard/build.mjs` (alongside `styleguideRedirectPlugin`) that
applies an **allow-list to mermaid's own dynamic imports**: every `import()` whose importer
lives inside `node_modules/mermaid/` is redirected to one shared stub module that throws
"diagram type not bundled", unless its specifier is on the allow-list. The allow-list is
exactly what a dagre-laid-out flowchart needs:

- `flowDiagram-*` — the flowchart diagram itself
- `dagre-*` — its default layout
- `sizeCapture-*` — a 943-byte helper

Everything else is stubbed: the other 35 diagram loaders in `mermaid.core.mjs`, the
`cose-bilkent` (cytoscape, ~525 KB) and `swimlanes` (~113 KB) layout loaders, and `katex`
(~268 KB). Matching is by importer location + specifier pattern, never by a hard-coded
content hash, so a mermaid patch bump that only changes hashes keeps working.

An allow-list (not a deny-list) is the point: a diagram type or layout that a future mermaid
version adds is stubbed by default, so an upgrade can't silently re-inflate `dist/`.

A non-flowchart ```` ```mermaid ```` fence then fails to render and falls back to the
existing "Diagram could not be rendered" path (source shown + quiet note) — no new UI.

### Measured (refinement experiment, 2026-11-10, PR #6 tree, mermaid 11.17.2, esbuild 0.24)
| Variant | Chunks | Bytes |
|---|---|---|
| Full mermaid (today on PR #6) | 106 | 3,431,003 |
| Stub the 35 non-flowchart diagram loaders only | 48 | 1,674,664 |
| …plus katex | 48 | 1,407,006 |
| Allow-list above (flowDiagram + dagre + sizeCapture), one shared stub | 10 | 765,113 |

The allow-list build was only measured, **not render-tested** — proving a flowchart still
renders through it is part of this task.

## Acceptance criteria
- [ ] `dashboard/build.mjs` stubs every dynamic import made from inside `node_modules/mermaid/` except an explicit allow-list (`flowDiagram-*`, `dagre-*`, `sizeCapture-*`), all stubbed imports resolving to one shared stub module that throws.
- [ ] The build fails loudly (non-zero exit, message naming the missing entry) when an allow-list pattern matches no import during the build — so a mermaid upgrade that renames `flowDiagram` cannot silently ship a dashboard with no diagram support.
- [ ] `dashboard/test/dist-build.test.mjs` asserts by filename that the fresh build's `chunks/` contains a `flowDiagram-*` and a `dagre-*` chunk and none of the non-flowchart families (at least `ganttDiagram-*`, `sequenceDiagram-*`, `mindmap-*`, `katex-*`, `cose-bilkent-*`, `architectureDiagram-*`).
- [ ] `dist-build.test.mjs` asserts the total size of `chunks/` is under 900,000 bytes and the chunk count under 20 (measured: 765,113 bytes / 10 files; record the task's own before/after numbers in the Outcome).
- [ ] `dashboard/dist/app.js` grows by no more than 1 KB versus its pre-task size; mermaid is still reached only through the dynamic `import("mermaid")` (existing lazy-chunk assertions stay green).
- [ ] A non-flowchart fence (e.g. `sequenceDiagram`) shows its source plus the "could not be rendered" note, and the rest of the document still renders (test with an injected loader that rejects the way the stub does).
- [ ] The committed `dashboard/dist/` is regenerated from the new build and `dist-staleness.test.mjs` is green.
- [ ] ADR-0083 carries an amendment recording "flowchart-only via an allow-list on mermaid's dynamic imports; math (katex) and non-dagre layouts are not bundled; widening the list is a deliberate edit" (reported by the worker as an ADR amendment, materialized by the conductor).
- [ ] Flowchart diagrams (`flowchart LR`, with subgraphs and edge labels as context maps use them) render correctly in both light and dark theme in the live dashboard built from this task. [human-eye]

## Notes
- **Blocked until PR #6 is merged** — it depends on infrastructure-yaajt (code-split build,
  ADR-0083) and design-system-kw15t (Markdown primitive mermaid rendering) landing on `main`.
  Neither id exists on `main` yet (PR #6 still open on 2026-11-10), so PROMOTE's fail-closed
  dependency gate keeps this in `backlog/` until the merge. Once merged, add `0083` to
  `related_adrs` and promote — nothing else is open.
- **Decided in refinement (2026-11-10):**
  - *katex is stubbed.* A `$$…$$` math label in a flowchart will not render as math. Context
    maps don't use math; 268 KB isn't worth it.
  - *The styleguide canvas is left alone.* It loads full mermaid from esm.sh via its import
    map, outside `dist/`. It keeps demoing only flowchart samples; no restriction is mimicked
    there. If the canvas ever shows a non-flowchart sample, that's the bug, not this build.
  - *No ELK.* mermaid's ELK layout is a separate package and was never bundled; flowcharts
    use dagre.
- Automated render proof is not required: mermaid needs real SVG layout (`getBBox`), which
  jsdom lacks, so the "flowchart still renders" claim rides on the human-eye criterion. If the
  worker finds a cheap way to render through the real chunk in a test, add it — don't build a
  browser harness for it.
- Fallback if the allow-list plugin proves fragile against mermaid's internals (e.g. the
  flowchart silently needs a stubbed import at render time): widen the allow-list by the
  specific import that is needed and adjust the byte budget, recording why. Don't switch to
  registering diagrams by hand against mermaid's internal API.
- Use the shared stub's single output chunk (`not-bundled-*`, ~71 bytes) — per-diagram stub
  modules leave ~35 tiny chunks that still carry the diagram names and would trip the
  filename assertions.
- `dist/app.js`'s phantom EOL modification on this Windows box is unrelated; confirm real
  changes with `git diff --numstat`.
