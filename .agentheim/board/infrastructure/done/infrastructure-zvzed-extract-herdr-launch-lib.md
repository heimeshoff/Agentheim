---
id: infrastructure-zvzed
title: Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server
status: done
type: refactor
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-mqbhr]
tags: [tui, herdr, refactor]
related_adrs: [0082, 0086]
related_research: []
prior_art: []
---

## Why
The terminal board launches sessions into Herdr directly, with no dashboard server running
(ADR-0086 §3). Today the Herdr plumbing lives inside the server's route module, so the board would
have to copy it.

## What
Move claude-argv construction, `deriveHerdrAgentName`, cwd matching and the herdr spawn calls from
`dashboard/bridge-launch-api.mjs` into `lib/herdr-launch.mjs`. The route keeps its token check and
HTTP shape and calls the lib. Behaviour is unchanged.

## Acceptance criteria
- [ ] The existing bridge-launch-api tests pass unchanged.
- [ ] New unit tests cover lib/herdr-launch.mjs with an injected spawn.
- [ ] dashboard/bridge-launch-api.mjs no longer constructs any herdr argv itself (source check).
- [ ] The derived agent name always matches /^[a-z][a-z0-9_-]{0,31}$/.
- [ ] Every herdr child still carries windowsHide: true.

## Notes
Two fixed-port tests in vscode-extension/test/bridge.test.mjs fail with EADDRINUSE on :31425
while the builder's real bridge is live — not a regression; brief worker and verifier.

## Outcome

Extracted the Herdr launch plumbing from `dashboard/bridge-launch-api.mjs` into the new `lib/herdr-launch.mjs`: `MODEL_ALLOWLIST`/`sanitizeModel`, name derivation, `buildClaudeArgv`, `deriveHerdrAgentName`, `normalizeCwdForComparison`/`cwdsMatch`, `resolveSplitTarget`, default exec / agent-list, and two new entry points `openHerdrPane` (awaited snapshot + pane split / workspace create, throws `HerdrLaunchError{stage}`) and `startHerdrAgent` (unawaited agent start). The route keeps the token gate, body parsing and 4xx/5xx/202 mapping, calls the lib, and re-exports the moved helpers so the existing tests pass unchanged. New `lib/test/herdr-launch.test.mjs` (8 tests, injected exec/spawn) covers argv order, agent-name grammar, cwd matching, split vs workspace-create, failure stages, `windowsHide: true` on every child, and a source check that the route builds no herdr argv. Suites: lib 878/878, dashboard 1105/1105.
