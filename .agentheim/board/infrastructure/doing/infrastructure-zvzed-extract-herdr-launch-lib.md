---
id: infrastructure-zvzed
title: Extract the Herdr argv, agent-naming and spawn plumbing out of bridge-launch-api into lib/herdr-launch.mjs so the terminal board can launch without the HTTP server
status: doing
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
