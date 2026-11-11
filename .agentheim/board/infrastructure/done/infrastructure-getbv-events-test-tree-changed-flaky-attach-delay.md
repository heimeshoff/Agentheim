---
id: infrastructure-getbv
title: The dashboard events test for a tree-changed frame no longer guesses when the file watcher has attached
status: done
type: bug
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: []
tags: [test, flaky, sse, watcher]
related_adrs: []
related_research: []
prior_art: []
---

## Why
`dashboard/test/events.test.mjs`'s test `a .agentheim/ mutation pushes a tree-changed data frame`
is flaky under a full-suite run on Windows. Seen once on 2026-11-10 by a verifier: it failed in the
full dashboard suite, then passed alone (4/4) and on a second full run. A test that fails at random
makes a correct task look broken and teaches everyone to ignore red.

It is the only test that checks the live-refresh path end to end (a file change under `.agentheim/`
produces a `tree-changed` event on the stream), so it must stay.

## What
The test waits a fixed 120 ms for the file watcher to attach, then writes one file. When the
watcher attaches later than that, the single write is missed and the 2.5 s `readUntil` times out.

Make the test stop guessing the attach time. Preferred, test-only: repeat the write (a changing
file under the watched tree) every ~100 ms until the `tree-changed` event arrives, and stop the
writes once it does or the test ends. Alternative: await a watcher-ready signal, if one can be had
without changing server behaviour.

## Acceptance criteria
- [ ] The test no longer depends on a single write after a fixed attach delay: a watcher that attaches late (for example 500 ms after the stream opens) still yields a pass.
- [ ] The test still asserts the `event: tree-changed` frame and its JSON payload (`type` is `tree-changed`, `path` is a string).
- [ ] No timer or pending write outlives the test (the repeat is cleared in `finally`; the temp project is removed).
- [ ] The test is kept, not removed or skipped.
- [ ] `cd dashboard && node --test` passes in 5 consecutive full runs on this machine; OUTCOME states the counts.
- [ ] No production file under `dashboard/` changes, or OUTCOME says which one and why a test-only fix was not enough.

## Notes
- The other tests in the file (`headers`, `initial heartbeat`, `reconnecting after an abort`) are not known to be flaky; leave them alone unless they share the same fixed-delay pattern on a watcher.
- Known unrelated failures on this machine: two `bridge.test.mjs` tests (EADDRINUSE on :31425 while the real bridge runs) and `foreign-launch.test.mjs` (EPERM in teardown). They do not count against the 5-run criterion; name them in OUTCOME if seen.

## Outcome
Replaced the single write after a fixed 120 ms delay in `dashboard/test/events.test.mjs` (test `a .agentheim/ mutation pushes a tree-changed data frame`) with a 100 ms interval that rewrites the same file with changing content. The interval is cleared right after the event is read and again in `finally`, which also closes the server and removes the temp project. The `readUntil` timeout was raised from 2.5 s to 6 s as headroom for late attach. The test still asserts the `event: tree-changed` frame and its JSON payload (`type`, string `path`). No production file changed.

Verification: events.test.mjs 4/4 passes. The full dashboard suite (`node --test test/*.test.mjs`, explicit glob) ran 5 consecutive times: 1224 pass, 0 fail each time. The known bridge EADDRINUSE and foreign-launch EPERM failures did not appear.
