# Infrastructure

## Purpose

The standing home for Agentheim's **globally-true tech concerns** — runtime, hosting,
shared transport, and the like: the plumbing that exists to *serve* the core, not the
product itself. BC-local infrastructure (an adapter, a repository implementation, a
single BC's own queue handler) stays inside its originating BC; only concerns that are
true independent of any one BC live here.

In practice Agentheim is a Claude Code plugin distributed as **markdown and prompts** —
it has almost no conventional infrastructure: no database, no server, no deploy target,
and until the dashboard, no runtime at all. So this BC is deliberately born **tightly
scoped to a single concern: the dashboard's web-server runtime and transport.** Other
cross-cutting tech (plugin packaging/distribution, the eval harness, shared runtime
tooling) folds in **only if and when it actually appears** — not pre-emptively. The BC's
job today is to keep that one runtime concern from leaking into the domain, and to give
future tech concerns a home so they never fragment into ad-hoc `monitoring/` / `deploy/`
contexts.

## Classification

**supporting (generic-leaning)** — generic tech plumbing that serves the core
`agentic-workflow` context. It carries no domain rules of its own; its value is that it
lets the core run a UI without the core having to grow a runtime.

## Actors

- **Builder** — the single human user. Launches the dashboard runtime from a terminal and
  stops it; never interacts with this BC except through that lifecycle.
- **Internal machinery (not external actors)** — the local web-server process itself, the
  static-asset serving, the JSON API, and the write transport. These are how the context
  does its work, not parties it serves. The skills (`modeling`, `work`, …) and the
  dashboard UI are *clients* of the transport, not actors inside it.

## Ubiquitous language

Generic ops vocabulary, not project-specific domain terms — that thinness is expected
for an infrastructure BC.

- **Runtime** — the local process the `dashboard` command boots. Assumed to run on
  **Node** (Claude Code's own runtime, treated as guaranteed present); no extra global
  install.
- **Transport** — the mechanism that serves `.agentheim/` to the UI and carries writes
  back: static assets + a JSON API over localhost.
- **Launch / Stop** — three surfaces reach the same launcher (`launch.mjs`, which **ships with the plugin, not the consumer project**): repo-local development (`node dashboard/launch.mjs` from inside the Agentheim repo), the `/dashboard` command (now a **pointer only**, ADR-0079 §3 — it prints `agentheim-dashboard` / `agentheim-dashboard stop` / `agentheim-dashboard status` and names `/setup` when not yet installed; it issues no `node` invocation itself), and the **installed CLI** (`agentheim-dashboard{.mjs,.cmd,<shim>}`, `/setup`'s install target, ADR-0079) — the surface a consumer actually uses daily, for zero model tokens. All three ultimately resolve the launcher through the same **environment-variable-independent resolver** (`resolve-launcher.mjs`): `$CLAUDE_PLUGIN_ROOT` is **empty** in an installed plugin's Bash/CLI context (the v0.8.3 field failure that made infrastructure-008's `${CLAUDE_PLUGIN_ROOT:-.}` path collapse to the broken project root), so correctness must never depend on it. The resolver derives the plugin cache from `os.homedir()` (`<home>/.claude/plugins/cache/agentheim/agentheim`), picks the newest version by **semver** (`0.8.10 > 0.8.9`), **fails loud** if none is found, and spawns `launch.mjs` with the consumer project as cwd so **project discovery** still resolves the foreign `.agentheim/`. Script-in-cache + cwd-in-project remains load-bearing. (infrastructure-010, superseding 008's locator; ADR-0002 addendum.) `commands/setup.md` carries the resolver bootstrap **exactly once**, targeting `lib/setup-cli.mjs` — the verb (`status` / `install cli` / `remove cli`) is forwarded at runtime via `$ARGUMENTS`; the shipped `dashboard/cli/agentheim-dashboard.mjs` independently implements the same env-independent walk (verbatim from the builder's own reference implementation, ADR-0079 §4) to reach `resolve-launcher.mjs` from a foreign project. The contract is guarded by a committed test seam — a static guard over `commands/setup.md` (resolver bootstrap occurs once, forwards `$ARGUMENTS`, never depends on `$CLAUDE_PLUGIN_ROOT`, no `cd`) plus a static guard that `commands/dashboard.md` carries **zero** `node` invocations, a live-tree lint asserting neither bootstrap is re-duplicated (`lib/command-bootstrap-dedup.mjs`, generalized infrastructure-x56qm: `setup.md → 1`, `dashboard.md → 0`), resolver unit tests (semver-max incl. the `0.8.10` lexical trap, homedir derivation on win32- and POSIX-shaped homes, fail-loud), and a foreign-project integration test that installs the CLI into a fake home via `lib/setup-cli.mjs`'s `installCli` and runs each real verb against the installed file, with `CLAUDE_PLUGIN_ROOT` **deleted** from the child env, asserting the runfile lands under the consumer project (infrastructure-009, amended by 010, k9t2v, and x56qm). **Version-aware reuse** (infrastructure-rgknz, ADR-0002 addendum): a live server is reused only when its runfile's recorded plugin identity **matches** the launcher's own; any mismatch — including an older runfile missing the fields, or one whose recorded root no longer exists on disk — is a **replace**, not a reuse. See the **Runfile** entry below for the mechanics.
- **Project discovery** — how the running runtime locates and reads the current project's
  `.agentheim/` folder: **walk up from the invocation directory** until a `.agentheim/`
  folder is found (the way git finds `.git`), resolve an **absolute root once at startup**,
  and validate **every** read/write path against it so no request escapes the project.
- **Write API** — the endpoints that apply a UI-initiated change to disk (e.g. moving a
  task file between lifecycle folders). The transport *carries* the write; it does **not**
  own what a valid write means — that authority lives in `agentic-workflow`. The single
  write endpoint `POST /api/task/move` **delegates to `applyTaskMove`** (owned by
  `agentic-workflow`, ADR-0001/agentic-workflow-003) and never moves a file itself.
- **Runfile** — `.agentheim/.dashboard/runtime.json` = `{ pid, port, startedAt, pluginVersion,
  pluginRoot }`, the **sole live-runtime** artifact on disk ("present ⇒ a live runtime, gated by
  pid"). Basis for "open the URL" and "stop the runtime"; gitignored. Relaunch over a live/stale
  runfile reuses-or-replaces rather than orphaning. `pluginVersion`/`pluginRoot`
  (infrastructure-rgknz, ADR-0002 addendum) identify **which installed plugin instance** wrote the
  runfile — the serving process's own resolved plugin root
  (`path.resolve(__dirname, '..')` from `dashboard/`) and that root's `.claude-plugin/plugin.json`
  `version`. A runfile written before this task simply lacks the two fields; every reader
  **tolerates their absence** (`undefined`, never a parse error). The relaunch decision
  (`launch.mjs`'s pure `decideReuseOrReplace`) **fails toward freshness**: a dead pid stays
  "stale → replace" exactly as before (unaffected — that path never reaches this comparison); for
  a **live** pid, reuse now requires **both** an equal `pluginVersion` **and** an existing
  `pluginRoot` on disk — a missing/unknown field, a version mismatch, or a `pluginRoot` that no
  longer exists (the previous version's cache dir was removed on update) are each independently
  replace-worthy. `status` prints the serving `pluginVersion` alongside pid/port so skew is
  visible without a launch attempt; `GET /healthz` exposes the same value as `version` on the read
  API.
- **Last-good-port marker** — `.agentheim/.dashboard/last-port.json` = `{ port }`, a separate sibling of `runtime.json` in the same gitignored dir (infrastructure-019, ADR-0002 addendum). A **pure memory** of the last successfully-bound port, written at bind time so it survives both a crash and a clean stop; it does **not** imply a live runtime (that stays `runtime.json`'s job, pid-gated). The child's bind path reads it to make the origin **sticky**: bind order is **last-good → derived → ladder** (a corrupt/out-of-window marker is ignored, falling back to derivation), so an intermittent collision can't flap the `127.0.0.1:<port>` origin. With `AGENTHEIM_DASHBOARD_PORT` set (see **Bind overrides**) that order is bypassed and the marker is neither read nor written, so removing the variable restores the derived origin.
- **Bridge** — a tiny **VS Code extension** (`vscode-extension/`, infra-owned, its own
  toolchain) running a `127.0.0.1`-only `node:http` listener *inside the editor*. It is the
  only path by which the dashboard — served into VS Code's sandboxed Simple Browser — can open
  a **real, visible, interactive** Claude terminal. The terminal **is** the `claude` process:
  the extension spawns it via `createTerminal({ name, shellPath:'claude', shellArgs:[<'-n', name>, <'--model', id>?, <flag?>, prompt] })`
  (infra-020, named by infrastructure-c6fzb, given a model by infrastructure-h5wnq) — the prompt is a **raw argv element**, no shell parses it, so quotes/backticks/`$`/`&`
  and every other metacharacter the builder typed survive verbatim. (Earlier the bridge typed a
  shell command line with `sendText('claude "<prompt>"')`, which mangled metacharacters on Windows
  PowerShell/cmd; that escaping is deleted.) Fixed port **31425** with a bounded fallback ladder
  `31425 → 31426 → 31427`. Surface: `POST /run { prompt, skipPermissions?, name?, model? }` (opens a
  seeded, named terminal → 202), `GET /health` (→ `200 { ok, v, capabilities }`), `OPTIONS`
  preflight (load-bearing — the custom-header JSON POST is preflighted). Every request carries
  the `X-Agentheim-Bridge-Token`
  header; missing/mismatched → 401, malformed/empty body → 400. `POST /run` takes an **optional
  `skipPermissions` boolean** (off by default): only literal `true` prepends
  `--dangerously-skip-permissions` to the launch args; absent/false/malformed launches with the
  prompt alone. The bypass is **bridge-launch-only** (startup flag — the clipboard fallback cannot
  carry it) and requires a per-launch at-a-glance indicator. `POST /run` also takes an **optional
  `name` string** (infrastructure-c6fzb) — every dashboard-launched session used to show as
  `"Claude"` in the tab and the `/resume` picker; the installed CLI's `-n, --name <name>` flag now
  names it. The core sanitizes an explicit `name` (trim, strip control chars/newlines, cap ~60
  chars); absent/malformed derives a fallback from the prompt (`/agentheim:<skill> …` →
  `<skill>: …`; plain text → the prompt itself) — **except `modeling`** (infrastructure-w6p4k),
  which derives `<rest>` alone with no `modeling: ` prefix, a deliberate one-skill carve-out to
  the otherwise-uniform convention. The name rides its own raw argv pair `-n <name>`,
  prepended exactly the way `skipPermissions` already prepends — no shell parses it either. The
  dashboard prompt bar sends an explicit mode-derived name (`"<mode label>: <typed text>"`,
  `prompt-mode.js`'s `nameForPromptMode`); other launch affordances rely on the prompt-derived
  fallback. `/rename` is confirmed strictly user-typed (no model/hook/subagent surface), so launch
  time is the only programmatic naming point. `POST /run` also takes an **optional, allowlisted
  `model` string** (infrastructure-h5wnq, feeding the prompt bar's model selector,
  agentic-workflow-m2vkp): `bridge.js` exports the closed `MODEL_ALLOWLIST = ['fable', 'opus',
  'sonnet', 'haiku']` (the short aliases `claude --model`'s own help text documents first — they
  track "the latest model" automatically, unlike a pinned full id) and `sanitizeModel`, an exact
  case-sensitive membership check. This is the **security boundary**: a value outside the allowlist
  (case mismatch, shell metacharacters, whitespace, a leading dash, a full model id, a non-string)
  never reaches the argv — it degrades quietly to no `--model` flag at all, never a `500`. An
  accepted value rides its own raw argv pair, `--model <id>`, after `-n <name>` and ahead of the
  skip-permissions flag/prompt. The dashboard side (`bridge-launch.js`) only threads the value
  through `launchOrCopy`'s `model` option (omitted when absent/blank) — the allowlist enforcement
  itself lives solely in the bridge. The same module also exports `probeBridge(fetchImpl)`, an
  ambient, render-time-safe bridge-presence + capability signal: it reuses `launchOrCopy`'s own
  discover-then-health-probe internals and resolves `{ present: boolean, capabilities: string[] }`,
  never throwing, so the prompt bar's model selector can grey out *before* any launch is attempted
  (a clipboard-copied command can never carry `--model`).
- **Capability handshake — `GET /health` is authoritative, `bridge.json` is belt-and-braces**
  (ADR-0018, infrastructure-v8r3q). Three amendments in a row (infrastructure-016, -c6fzb,
  -h5wnq) grew the `POST /run` fields the bridge honours without bumping any version signal, so a
  builder running a stale extension host (VS Code defers loading a new version until the window
  reloads) silently lost fields the *installed* bridge supported but the *running* listener
  dropped, with a `202 { ok: true }` reported as success regardless. `bridge.js` exports
  `CAPABILITIES = ['prompt', 'skipPermissions', 'name', 'model']` — the `POST /run` fields *this
  build* of `makeHandler` actually reads (a source-scan structural guard in
  `vscode-extension/test/bridge.test.mjs` asserts every `parsed?.<field>` read matches this set
  exactly, in both directions, so a fifth field breaks the build if the constant isn't updated
  too). `GET /health` returns `{ ok: true, v: BRIDGE_V, capabilities: CAPABILITIES }` sourced from
  the **live answering process's own in-memory constant** — structurally incapable of going stale,
  because there is no second process and no write-then-read race. A pre-handshake (0.2.0-shaped)
  listener answers `/health` with **no `capabilities` field at all**; the dashboard treats that
  absence as the closed baseline `LEGACY_CAPABILITIES = ['prompt', 'skipPermissions']`
  (`bridge-launch.js`), never as "unknown." The dashboard is capability-aware in **two places —
  defense in depth**: `probeBridge` surfaces `capabilities` for render-time UI (agentic-workflow-
  n4qte's grey-out/skew banner), and `launchOrCopy`'s own fire-time health probe captures the same
  list so `runOnBridge` **omits `model`/`name` from the `POST /run` body at the wire level**
  whenever the live-probed capabilities don't include them — even if a render-time UI gate is
  stale or bypassed, the request itself cannot claim a capability the listener, at that moment,
  just said it doesn't have (mirrors the bridge's own allowlist-degrades-quietly discipline,
  infrastructure-h5wnq: omit, never reject, never `500`).
- **Bridge discovery file** — `.agentheim/.dashboard/bridge.json` =
  `{ port, token, pid, startedAt, v, capabilities }`, a **sibling of `runtime.json`** in the same
  gitignored dir, written by a **separate process** (the VS Code extension host) on its own
  activation/deactivation lifecycle. The per-activation token (32 hex via `node:crypto`) is
  regenerated each activation and removed on deactivation, so a stale `bridge.json` from a dead
  host carries a token no live listener accepts. The dashboard server *reads* it to find and
  authenticate the live listener via the read endpoint **`GET /api/bridge`** (infrastructure-014):
  present → `200 { port, token, v, capabilities }` (the discovery subset only — `pid`/`startedAt`
  never leak; `capabilities` here is passed through **unchanged**, belt-and-braces only — see
  above, it is **not** the authoritative check); absent, unreadable, or malformed → `200 { present:
  false }` (never a 5xx for normal absence), so the sandboxed frontend degrades silently to
  clipboard. Read through ADR-0002's in-root path validator; pure transport — it runs no `claude`.
  The extension only *writes* `bridge.json`. (ADR-0018.)
- **Live-update transport** — a server→client push channel (`GET /api/events`, Server-Sent
  Events) backed by an `.agentheim/` **file-watcher**. When the project tree changes (a task
  moved by `work`/`modeling` in another terminal, or by the dashboard's own write), the server
  pushes a debounced **`tree-changed` pointer** `{ type, path }` so an open board re-fetches
  `/api/tree` and re-renders in near-real-time. The watcher uses `node:fs.watch` (recursive)
  with a debounced stat-poll fallback where recursive watch is unreliable (Linux, some Windows
  / network-drive cases). The pointer is **raw transport** — what a change *means* (which task
  transitioned) is `agentic-workflow`'s job. (ADR-0006.)
- **Install surface (`/setup`)** — a second process-launcher slash-command exception (ADR-0002, extended by ADR-0079), sibling to `/dashboard`. A one-time, re-runnable, per-machine install of the zero-token dashboard CLI (`agentheim-dashboard{.mjs,.cmd,<shim>}`, shipped verbatim from the plugin at `dashboard/cli/`, plain-copied via `lib/setup-cli.mjs` into `<home>/.local/bin` — never the project tree) and the VS Code bridge `.vsix` (infrastructure-js62b). Six verbs today (`status` | `install cli` | `remove cli` | `install bridge` | `remove bridge` | `use bridge <vscode|herdr|none>`; no `install both`, no default choice — the model issues one call per option so each fails loud independently). `status` is read-only and prints a single-line `schema: 1` JSON contract; CLI install-state is a **byte-compare** against the resolved source (`installed-current` / `installed-stale` / `not-installed`), not a version stamp, since the shipped files carry no version constant. **Bridge install-state is a version-compare, not a byte-compare** — the installed artifact lives opaquely inside VS Code's extensions directory and exposes only a version via `code --list-extensions --show-versions`, compared against the shipped `.vsix`'s filename version; when `code` itself is absent from PATH the state is `"unknown"`, deliberately distinct from `"not-installed"`. `install bridge` runs `code --install-extension <resolved .vsix> --force` (an upgrade as well as a first install) and `remove bridge` runs `code --uninstall-extension agentheim.agentheim-bridge`; both resolve the `.vsix` the same repo-local-then-newest-cached-semver way the CLI resolves its own source (via an independent `resolveVsixSource`/`bridgeResolveOpts` pair, never sharing the CLI's own `resolveOpts`), and both print a reminder that reloading the VS Code window is required to activate the change. `code` itself is located through an injectable which/exec seam, never a hardcoded shell-out, so every fixture stays hermetic. PATH handling is **print-only, never a write**: on win32 the verdict comes from the registry-backed user PATH (never `process.env.Path`), with a PowerShell `[Environment]::SetEnvironmentVariable(..., 'User')` remedy printed on request (never `setx`, which truncates at 1024 chars); on POSIX the remedy names the rc file derived from `basename($SHELL)` (zsh/bash/fish/unknown). A source guard over `lib/setup-cli.mjs` asserts no PATH-write call is ever executed. `/dashboard` itself is demoted to a pointer (prints `agentheim-dashboard` / `agentheim-dashboard stop` / `agentheim-dashboard status`, naming `/setup` if not yet installed) rather than a working fallback — ADR-0079, infrastructure-x56qm. `status` also now reports `activeBridge` (the recorded selection: `"vscode"` / `"herdr"` / `"none"` / `null` when never chosen — `null` behaves identically to `"vscode"` on upgrade) and `herdr: {onPath, version, serverRunning}` (infrastructure-e8h9f, ADR-0082 §9) mirroring the existing `bridge` key's honesty rules.
- **Bridge selection & Herdr resolver** — `lib/bridge-selection.mjs` persists the builder's chosen bridge kind (`readBridgeSelection`/`writeBridgeSelection`) to `<home>/.config/agentheim/config.json` (`{schema:1, bridge:'vscode'|'herdr'|'none'}`) — deliberately not `<home>/.agentheim/` (collides with the project-level directory) nor `<home>/.claude/` (not Agentheim's own); absence or any malformed shape reads back as `{bridge:null}`, never a throw, behaviourally identical to `'vscode'`. `lib/resolve-herdr.mjs` finds the `herdr` binary — PATH first (injectable `which`), else the newest-semver `<home>/.herdr/packages/standalone/releases/<semver>-<triple>/herdr(.exe)`, else (win32 only) the known `<home>/AppData/Local/Programs/Herdr/bin/herdr.exe` — and reports `onPath` true only for the literal PATH hit, distinct from a known-root fallback find (ADR-0082's own ground truth: Herdr is often installed but NOT on a fresh shell's PATH). Every derived path (`localAppData`, win32 socket-dir `appData`) is built purely from the injected `homedir`, never from `env.LOCALAPPDATA`/`env.APPDATA`; on POSIX the socket is `${XDG_CONFIG_HOME or <home>/.config}/herdr/herdr.sock` (not `<home>/.herdr/`, which only holds the release cache), with `XDG_CONFIG_HOME` read only from an injected `env` (blank or whitespace counts as unset) and a faked `homedir` without `env` getting no XDG override, so a test that fakes `homedir` can never accidentally resolve or spawn the builder's real Herdr install. `checkHerdrLiveness` gates a short, bounded `herdr status` spawn behind the platform socket file's mere existence and caches the boolean for a short TTL. Both modules are shared verbatim by `/setup`'s `status` verb and the dashboard server's later Herdr launch endpoint (infrastructure-xh8tw), one resolver, two callers, mirroring `resolve-plugin-file.mjs`'s existing reuse pattern.
- **Herdr-mediated launch — the fourth write category (ADR-0082, infrastructure-xh8tw)** — `POST /api/bridge/launch` is MEDIATED LAUNCH: the server, on the builder's explicit request, runs the `herdr` CLI to open an external Claude session — sibling to the forbidden LIFECYCLE write (ADR-0017) and the ADVISORY/RUNTIME SELF-LIFECYCLE categories (ADR-0027/0043/0046/0053); it touches no task-lifecycle truth (no task move, no `status` rewrite, no INDEX.md/protocol.md change). `GET /api/bridge` grows an additive `kind` field (the recorded selection verbatim, `null` when unset) on every response; when `kind==='herdr'` the response is a wholly different shape — `{present:true, kind:'herdr', token, capabilities:['prompt','skipPermissions','name','model'], live}` — and never reads `bridge.json` (Herdr writes none). `token` is a per-process random 32-hex value (`node:crypto`) minted once at server start, in memory only; `GET /api/bridge` is the only way to learn it, and the custom `X-Agentheim-Bridge-Token` header (same name as ADR-0018's) forces a CORS preflight this server never answers permissively, so a cross-origin attacker gets no token and a header-less same-origin-forging attempt gets `401` — token-only, no Origin check, deliberately NOT following ADR-0053's `/api/stop` precedent (ADR-0082 §4: this endpoint's blast radius matches ADR-0018's own `--dangerously-skip-permissions` risk, not `/api/stop`'s bounded one). `live` comes from `checkHerdrLiveness` (`lib/resolve-herdr.mjs`, infrastructure-e8h9f). Body shape is the identical `{prompt, skipPermissions?, name?, model?}` as VS Code's `POST /run`. Topology: `herdr api snapshot` (awaited) locates a pane whose `cwd` equals the project root, splitting the focused pane of that workspace's active tab to the right via `pane split --pane <focused pane> --direction right --cwd <root> --focus` (fallback: the cwd-matched pane; infrastructure-cztns, amending ADR-0082 §5 — no new tab, and `pane split` has no `--label`, so the session name shows only through the agent name / `claude -n`), else `workspace create --cwd <root> --label <name> --focus` (awaited) — a failure at either awaited step (the error text names the pane split) is a non-2xx before any response commits; focusing the created workspace/tab is deliberate (infrastructure-w506e, amending ADR-0082 §5) — a board launch is the builder's own explicit gesture, so the TUI should render the new session, mirroring ADR-0018's `terminal.show()`. Once topology succeeds the handler responds `202 {ok:true}` immediately, then — UNAWAITED, never surfaced past this point — resolves live Herdr agent names and spawns `herdr agent start <agentName> --kind claude --pane <id> --timeout <ms> -- <claudeArgv>`. `<claudeArgv>` reuses ADR-0018's exact frozen order, reimplemented (not imported, the dashboard server cannot import `vscode-extension/` at runtime) in `dashboard/bridge-launch-api.mjs`: `['-n', name, '--model', id, '--dangerously-skip-permissions', prompt]`, each optional pair present only when armed, `model` validated against the same closed `MODEL_ALLOWLIST = ['fable','opus','sonnet','haiku']` (pinned equal to `vscode-extension/src/bridge.js`'s own constant by a `node --test` case, so the two independent bridge implementations never silently drift). A pure `deriveHerdrAgentName(displayName, liveAgentNames)` derives Herdr's own `agent start` name — lower-cased, non-grammar characters collapsed, forced to start with a letter (falling back to `"agent"`), capped at 32 chars, and made unique against the injected live-agent list by a `-<n>` suffix — always matching `/^[a-z][a-z0-9_-]{0,31}$/`, independent of the human-readable `<name>` that rides the `workspace create --label` and the claude argv's own `-n`. Every such child process now carries `windowsHide: true` via a shared `HERDR_CHILD_OPTIONS` constant (`lib/resolve-herdr.mjs`, threaded through the `exec`/`spawnFn` seams themselves so it is directly test-asserted, not baked into a default implementation's internals) — the dashboard server itself owns no console (`dashboard/launch.mjs`: `detached`/`windowsHide`/`stdio:'ignore'`), so without this a console-subsystem child of a console-less parent is handed a fresh, VISIBLE console on Windows (infrastructure-nz2e8, amending ADR-0082 §5/§6). The workspace-reuse pane-cwd comparison is likewise hardened against a path-FORM difference alone (separator style, a trailing separator, win32 letter case) via a pure `cwdsMatch`/`normalizeCwdForComparison` normaliser (`dashboard/bridge-launch-api.mjs`) rather than a bare `===`.
- **Herdr-mediated launch, frontend dispatch (ADR-0082, infrastructure-vpbks)** — `bridge-launch.js`'s `launchOrCopy`/`probeBridge` read `kind` off `GET /api/bridge`'s response, then dispatch: `kind==='herdr'` posts to `POST /api/bridge/launch` (same origin as the dashboard itself, never `127.0.0.1:<port>`) via the new `runOnHerdr`, gated by the response's own `capabilities` and carrying the `X-Agentheim-Bridge-Token` header; `kind==='none'` goes straight to the clipboard fallback with no VS Code discovery attempted at all; `kind==='vscode'` or absent/`null` runs the original ADR-0018 discover→probe→run path, byte-for-byte unmodified. `runOnBridge` (VS Code) and `runOnHerdr` (Herdr) now share ONE body-building function, `buildLaunchBody`, so every board launch button's POSTed `prompt` is byte-identical regardless of which bridge kind is selected — one source of truth, never two independently-maintained body shapes. The Herdr path has no separate health probe: the discovery response's own `live` boolean IS the liveness signal (ADR-0082 §3) — `live:false`, a non-2xx `POST /api/bridge/launch`, or a thrown fetch all collapse SILENTLY to `{via:'clipboard'}`, the same absence-contract shape the VS Code path already has. `probeBridge` resolves `{present, capabilities}` for both kinds, so the prompt bar's model-selector lock/skew-banner logic behaves identically no matter which bridge is selected. All three `kind` values (`herdr`, `none`, and an explicit `vscode`) are DOM-tested end-to-end, not just unit-tested, in `dashboard/test/board-bridge-herdr-parity-dom.test.mjs`.
- **Herdr launch library (`lib/herdr-launch.mjs`, infrastructure-zvzed, ADR-0086 §3)** — the home of the Herdr-mediated-launch plumbing: claude argv construction (`buildClaudeArgv`), `deriveHerdrAgentName`, `cwdsMatch`, `resolveSplitTarget`, and the two-phase launch (`openHerdrPane`, awaited, throws `HerdrLaunchError` with a `stage`; `startHerdrAgent`, unawaited). All seams injected; every herdr child carries `windowsHide: true`. `dashboard/bridge-launch-api.mjs` is now only the token check and HTTP shape over this lib (and re-exports its helpers); the terminal board launches via the lib directly, no server. Supersedes earlier bullets that name `dashboard/bridge-launch-api.mjs` as the home of the argv/agent-name logic. `createBoardHerdrLauncher` / `defaultExecAsync` (infrastructure-mqbhr) add the terminal board's beside-the-board launch: the first launch splits the board pane right, and the board pane is never split again while a session anchor is alive; each later launch splits the anchor down and the anchor advances to the newest pane. The anchor is in-memory only, with a `pane get` / `pane neighbor` fallback when it is gone; `pane list` is never read. Every split carries `--cwd` and `--no-focus`. `agent start` is async (`defaultExecAsync`) and its result arrives later as a status; `agent_not_ready` is shown as "launched, blocked", never a failure, never retried or closed.
- **Terminal board** — the kanban board shown in a terminal pane by `agentheim-dashboard board` (alias `tui`), ADR-0086. It runs in the foreground and never starts the HTTP server: it reads the board in-process through `dashboard/tree.mjs` (`buildTree`) and rebuilds on `dashboard/watcher.mjs` events, bypassing the HTTP transport. Code lives in `dashboard/tui/` as three pure/thin layers: a pure `reduce(state, event) -> {state, effects}` (`reducer.mjs`), a pure `render(state, {cols, rows, color}) -> string[]` (`render.mjs`, with `model.mjs` grouping cards by BC), and a thin tty `shell.mjs` (raw mode, alternate screen, restore on q / Ctrl-C / error), plus `palette.mjs`, a 16-colour SGR palette that honours NO_COLOR. Raw ANSI on Node stdlib only. Invariants: opens no HTTP listener, writes nothing under `.agentheim/` (read-only, ADR-0017).
- **`board` / `tui` verb** — a fourth `agentheim-dashboard` verb alongside launch / `stop` / `status`, dispatched in `dashboard/launch.mjs` to `dashboard/tui/index.mjs` (`boardMain`). Foreground, needs an interactive tty, never touches the runfile or the HTTP server; see Terminal board.
- **Board selection (terminal board)** — a list of ticket ids the builder marks with Space (one card), `a` (whole column toggle) and clears with Esc; it survives a live refresh by id and every card except a done card shows a `[ ]` checkbox that reads `[*]` when selected; done cards have no checkbox and cannot be selected (Space, `a` and a click skip them, and a selected task that becomes done drops out on the next refresh) (distinct from the highlight, which is reverse video with no marker, readable under NO_COLOR). The action line shows, per verb, how many of the selection it applies to (`work 3 of 5  refine 2 of 5  promote 2 of 5  dismiss 5 of 5`, from the shared `eligibleFor`). With nothing selected an action applies to the highlighted card; refine / promote / dismiss act on the eligible selection and emit one multi-id command.
- **Launch effect / clipboard interpreter (terminal board)** — the reducer's `{type:'launch', action, ids, command}` effect, built from `modeling-command.js` (`/agentheim:work <eligible ids>` as ONE command; ineligible ids stay selected; zero eligible emits nothing and shows why). Without a bridge the shell interprets it by copying the command: win32 PowerShell Set-Clipboard, macOS pbcopy, Linux wl-copy / xclip / xsel, then OSC 52, then printing the command in the status line (`dashboard/tui/clipboard.mjs`, platform and spawn injected, children windowsHide). The board never moves a task file (ADR-0017). The clipboard path runs only when Herdr is not the selected bridge or its binary does not resolve; otherwise `interpretLaunch` delegates to the Herdr launcher (`createBoardHerdrLauncher`).
- **Dependency cues (terminal board)** — a one-character cue at the START of every card (right after the `[ ]` / `[*]` checkbox): `!` blocked (not done, with a depends_on that is not a done ticket; a dangling id counts as blocked, ADR-0038), `<` a card the highlighted card waits on, `>` a card waiting on the highlighted card (the old `)` is gone). Highlight cues win over `!`. With colour on the whole row is also coloured (blocker red, dependent bright blue, blocked bright magenta). When a related card is scrolled out of view the ACTIVE TAB shows `+n` (e.g. `Todo 31 +1`; it used to sit on the column header). A card with dependencies also shows `⛓ N` at its right edge, and a rule line above the footer lists the highlighted card's dependencies as `▲ needs: ✓ <done-id>  <open-id>  ? <dangling-id> (missing)` (a plain rule when it has none; `needsText` in `dashboard/tui/dependencies.mjs`). The help box (`h` / `?`) explains the marks. Logic lives in `dashboard/tui/dependencies.mjs`, resolving via the web board's `resolveHoverDependencies`; glyph-based so it survives NO_COLOR, which suppresses colour only (reverse video for the highlight is still emitted).
- **Multi-id modeling action (terminal board)** — `r` refine, `p` promote and `x` dismiss act on the eligible part of the whole selection (the highlighted card when nothing is selected), each emitting ONE `{type:'launch'}` effect whose command lists the ids in the ADR-0087 grammar, e.g. `/agentheim:modeling promote a b c`. Eligibility per verb comes from `eligibleFor` (refine/promote: backlog; dismiss: backlog or todo; work: ready). Launched ids leave the selection; ineligible ids stay selected. Dismiss is only fired as a command; the cascade listing and confirm stay in the modeling session. Replaces the earlier one-id (highlighted card only) restriction.
- **Per-verb action line (terminal board)** — with a non-empty selection the footer reads `N selected  work a of N  refine b of N  promote c of N  dismiss d of N`, the count of selected cards each verb would act on (`dashboard/tui/modeling-actions.mjs`'s `verbCountsHint`).
- **Terminal reader view** — Enter on the highlighted card in the terminal board opens its task markdown full-screen (frontmatter shown as a compact id/type/status/depends_on header, body rendered by `dashboard/tui/markdown.mjs` to the pane width: headings, lists, checkboxes, code fences, quotes, emphasis, links). Up/Down, PageUp/PageDown, Home/End scroll; Esc or q returns to the board with highlight and selection untouched; Ctrl-C still exits. The file is read through the shared root-confined resolver `resolveDocFile` (`dashboard/doc-resolve.mjs`), the same guard `GET /api/doc` uses; the reducer's `{type:'open-doc', path}` effect asks the shell to read it and a `{type:'doc', path, text|error}` event delivers it. Read-only (ADR-0017).
- **Capture prompt line (terminal board)** — pressing `c` on the terminal board opens an input in the footer (editing: typing, Backspace, Delete, Left/Right/Home/End; Esc cancels). The footer grows and wraps while the input is open: the prompt is wrapped by cell width over as many footer rows as it needs at the current terminal width (display only, no line breaks inserted into the text), the card body gives up those rows (`bodyHeight` via `footerRowCount`) and gets them back on Enter/Esc, a resize re-wraps, and the `(enter send, esc cancel)` hint is shown only when it fits on the last row. The footer is capped so title, tab bar and at least one body row remain, showing the rows that contain the caret. While it is open board and reader keys are not interpreted (q and space are text). Enter emits ONE `{type:'launch', action:'capture', ids:[], command}` effect whose command is the web board's `modelingCommandFor(text)` (`/agentheim:modeling <text>`, typed text verbatim incl. quotes) through the same clipboard interpreter; an empty/blank line emits nothing. Logic in `dashboard/tui/capture.mjs` (`inputRows` does the wrapping).
- **Help box (terminal board)** — `h` or `?` toggles a centred, bordered overlay listing every board key and every mark (including `b` the BC filter, Left/Right switching tabs, `⛓ n` and the needs rule), one item per line in plain words; Esc, q, h or ? closes it and while it is open no other board key is interpreted (Ctrl-C still exits). The board footer's bottom line is the action bar, ending in `? help` (the selection action line, status messages and the capture input line still replace it when relevant). Vim-style movement is gone: h/j/k/l no longer move, the arrow keys are the only movement keys, and `h` means help. The help items are declared in `dashboard/tui/help.mjs` with the reducer key names they document, and a test fails if a decoded key is undocumented.
- **Card layout (terminal board)** — the body is ONE full-width column showing only the active tab's cards, grouped under BC header lines (bold, BC colour). Every card is exactly one row, in this order: the `[ ]` / `[*]` checkbox (three blank cells on a done card, so the other columns stay aligned), the dependency mark, the id (padded to the widest id on the tab), the type (padded), then the title, truncated with an ellipsis to the room left; there is no cursor chevron, the highlight (reverse video over the row) alone marks the highlighted card. A card with a non-empty `depends_on` shows `⛓ N` (N = number of ids; a single-cell BMP glyph) at the far right. Title wrapping and the blank gap line between cards are gone (superseding infrastructure-k7w2r); scrolling keeps the highlighted row, and the BC header directly above the first visible card, in view. The renderer is Unicode-aware (`cellWidth`: combining 0, CJK/emoji 2, every board glyph `· │ ─ … ▲ ✓ ⛓` 1) so every rendered line is exactly `cols` cells. Layout lives in `dashboard/tui/layout.mjs`.
- **Tab bar, BC filter and action bar (terminal board, infrastructure-sbk04)** — screen rows top to bottom: title line (`agentheim · <project>` left, `BC: all (b)` / `BC: <bc> (b)` right), tab bar (`Backlog 10 │ Todo 0 │ Doing 0 │ Done 219`, one tab per lifecycle column, active tab reverse video, counts reflect the filter), a rule, the body, a dependency rule, and the bottom line, so `bodyHeight` = rows - 5. Left/Right switch tabs; each tab remembers its own highlighted row and scroll (state `col` is the active tab). `b` (reducer key `filter`) cycles the BC filter all, then each BC alphabetically, then all; it filters every tab and its count, the highlight is re-anchored by id per tab, a hidden selected card stays selected and still counts, and a refresh that removes the filtered BC drops the filter. The bottom line is a right-aligned action bar of bracketed hints `[Refine] [Promote] [Work] ? help` listing only the verbs the shared `eligibleFor` allows for the selection (or the highlighted card when nothing is selected); dismiss stays key-only (`x`). The pure helpers `tabRanges(state, cols)` and `actionBarRanges(state, cols)` in `dashboard/tui/render.mjs` expose the tab and action-bar cell ranges that the mouse layer (`dashboard/tui/mouse.mjs`, infrastructure-d060v) hit-tests.
- **Terminal board mouse layer (infrastructure-d060v)** — `dashboard/tui/mouse.mjs` (pure: `extractMouse` parses SGR 1006 reports, `reduceMouse` hit-tests and returns `{state, effects}` like `reduce`). SGR 1006 reporting (`MOUSE_ON`) is switched on at entry and off (`MOUSE_OFF`) on every exit path. A left click on a card highlights it; a second click on the already-highlighted card toggles its selection (same as `space`; a no-op on a done card, which cannot be selected). A click on a tab switches to it. A click on an action-bar button fires that key's effect, only while nothing is selected. The wheel scrolls the active tab by 3 lines (`WHEEL_STEP`) without moving the highlight, or scrolls the reader when it is open. Right and middle clicks, button release and motion are ignored (Herdr swallows right-click, so no action is mouse-only; ADR-0086 amendment 2026-11-10). The mouse is inert while the board is capturing input or while help is open. Malformed or truncated mouse reports are swallowed and never leak into the keyboard text.
- **Session anchor (terminal board)** — the in-memory pane id of the newest Herdr pane launched this board session; the next launch splits it down, and it advances to each new pane. Never persisted; recovered via `pane get` / `pane neighbor` if the pane is gone.
- **Bind overrides** — two opt-in environment variables read by `dashboard/serve.mjs` through the pure `readBindOverrides(env)` in `dashboard/port.mjs` (infrastructure-t6qqg, ADR-0002 addendum), for runs inside a container or VM sandbox where a loopback-only server is unreachable from the host. `AGENTHEIM_DASHBOARD_HOST` is the interface to bind (default `127.0.0.1`); `AGENTHEIM_DASHBOARD_PORT` is exactly one fixed port that replaces the derived port, the ladder and the last-good marker. Blank values count as unset. An invalid value exits 1 before anything binds or a runfile is written; a busy fixed port fails loudly naming the port and the variable, with **no fallback** to another port. For a wildcard bind (`0.0.0.0`, `::`) the printed URL shows `127.0.0.1`. The dashboard has no authentication, so a non-loopback host belongs only inside a private network such as a sandbox.

## Owned mechanisms

This BC has no domain aggregates. What it protects instead:

- **Runtime/transport** — protects (decided in ADR-0002):
  - the runtime stays local and single-user — bound to **`127.0.0.1` by default**; a non-loopback bind (e.g. `0.0.0.0`) happens only through the explicit operator opt-in `AGENTHEIM_DASHBOARD_HOST` (infrastructure-t6qqg, ADR-0002 addendum 2026-11-25). The dashboard has no authentication, so that opt-in belongs only inside a private network such as a container or VM sandbox. Built on **Node standard library only**, no framework, no `node_modules`, no install step;
  - the transport serves `.agentheim/` and is the *only* path UI writes take to disk;
  - **every** read/write path is validated against the discovered absolute root, so no
    request can escape the project (traversal attempts are rejected, touching no file);
  - no domain rules are encoded here — the transport stays a dumb, conformist carrier of
    domain-authorized operations, delegating the move to `applyTaskMove` and translating
    its rejections into 4xx responses.

## Key events

Past-tense, domain-language. Runtime started · Runtime stopped · Project discovered ·
Asset served · Write request received · Write request applied · Project tree changed.

## Key commands

Intents entering the context. Launch runtime · Stop runtime · Serve `.agentheim/` ·
Apply write request.

## Relationships with other contexts

- **agentic-workflow** — the crux of why this BC exists. The split is **transport vs.
  meaning**:
  - This BC *supplies* the transport (web server, launch, static serving, project
    discovery, the raw write endpoints). For that, `agentic-workflow` is the **downstream
    customer** of infrastructure (customer–supplier; infrastructure = supplier).
  - But what a write *means* — that moving a task card is a **Task lifecycle transition**
    (`Task promoted` / `Task claimed`), bound by the Task aggregate invariants *status
    matches folder* and *one task = one commit*, plus the concurrency story when the UI
    mutates the same files `modeling`/`work` edit — belongs entirely to
    `agentic-workflow`. On those rules this BC is a **conformist**: the transport obeys
    the domain's definition of a valid move; it never invents its own.
  - One-line test for what lands where: *if the dashboard were strictly read-only, would
    this concern still exist?* If yes → infrastructure (transport). If no → it's about the
    meaning of a write → agentic-workflow.

- **design-system** — the dashboard UI served over this transport conforms to the
  design-system styleguide. The visual language is supplied by design-system; this BC only
  serves the assets. The dashboard's committed `dist/` is **built from** the design-system
  ES-module styleguide source by this BC's esbuild pipeline (ADR-0003) — it is a *derived*
  artifact, never a hand-maintained copy, so it cannot drift from the approved styleguide.

## Decisions

- **ADR-0002 — Dashboard runtime / transport.** Node-stdlib localhost HTTP server (no deps,
  no install); single detached `launch.mjs` bound to `127.0.0.1` on a **deterministic,
  project-root-derived port** in window 41000–42023 (per the 2026-06-15 addendum,
  infrastructure-018 — reversed the original ephemeral `:0`), with a bounded fallback ladder
  of 8 on `EADDRINUSE`. The selection order is **last-good → derived → ladder** (2026-06-15
  addendum, infrastructure-019 — refined "derived-first, always" to last-good-first so the
  origin sticks through an intermittent collision; the last-good port lives in the separate
  `last-port.json` marker). The bound port is recorded in `runtime.json`; explicit `stop` path;
  project discovery by walking up for
  `.agentheim/`; write endpoint delegates to `applyTaskMove`. This settles the former
  *transport/meaning seam* and *concurrency* open questions: the seam is `POST /api/task/move`
  → `applyTaskMove`, and concurrency (optimistic precondition + refetch) is owned by
  `agentic-workflow` per ADR-0001 — the transport carries `from` so the precondition can run
  but invents no rule of its own.
  - **Project-named tab title (infrastructure-011).** The served `dist/index.html` is the one
    static asset not streamed verbatim: its `<title>` is rewritten server-side per request to
    `<ProjectName> — Dashboard`, so a dashboard pointed at any discovered project names *that*
    project (no flash of the baked default). `ProjectName` comes from the `# Vision: <Name>`
    heading in the discovered project's `.agentheim/knowledge/vision.md`, falling back to the root
    folder basename. Pure resolution lives in `dashboard/project-name.mjs`; the transform
    (`serveIndexHtml`) reuses the same in-root path resolver, so ADR-0002's traversal/validation
    guarantees are unchanged. Still zero-dep, stdlib-only, no install step.

- **ADR-0003 — Dashboard asset build (esbuild → committed `dist/`).** The dashboard UI ships
  as a **pre-bundled, committed `dashboard/dist/`** produced by an **esbuild** pipeline
  (`dashboard/build.mjs`) from the design-system ES-module styleguide source. esbuild bundles
  React (production) / ReactDOM / `marked` / `htm` IN, minifies, and writes `dist/` (index.html
  + `app.js` + token CSS) — **no runtime CDN for the framework, no import map, no in-browser
  Babel**. The static handler (ADR-0002) serves this `dist/` directly: **no install step to
  run**. esbuild + the framework deps are **build-time only** (`dashboard/package.json`
  devDependencies; `dashboard/node_modules/` gitignored). One command regenerates `dist/`:
  `cd dashboard && npm install && npm run build`. Known residual: the styleguide token CSS
  `@import`s Google Fonts (Inter Tight / JetBrains Mono) from a CDN — inherited unchanged from
  the source of truth; the framework itself is fully local. (Architecture decided in ADR-0003,
  owned by design-system; the pipeline + committed `dist/` are infrastructure's, per
  infrastructure-002.)

- **ADR-0006 — Dashboard live-update (SSE + file-watcher).** Adds a server→client push channel
  (`GET /api/events`, Server-Sent Events) backed by an `.agentheim/` file-watcher
  (`node:fs.watch` recursive + debounced poll fallback) emitting debounced, path-validated
  `tree-changed` pointers. **Supersedes in part** ADR-0002's request/response-only clause
  (which deferred live file-watch); every other ADR-0002 clause stands. SSE chosen over
  WebSocket (no upgrade handshake; one-directional push) and over client polling (laggy /
  wasteful). The board stays a projection rebuilt from disk (ADR-0001), now event-driven.

- **ADR-0013 — Plugin release discipline (manifest bump bound to a `vX.Y.Z` tag, by
  checklist).** The marketplace reads exactly one version source — `plugin.json` `version`
  (`marketplace.json` has none) — and caches it, so a manifest that lags `main` leaves users
  stuck on *"already at latest"*. A **release** is therefore one deliberate act: cutting a
  `vX.Y.Z` git tag that matches the manifest. Enforced by a **documented checklist**, not CI
  or git hooks (both weighed and rejected as first-CI cost / fresh-clone-unprotected); the
  bump → commit → **tag** → **one atomic push of `main` + the tag** steps live in the
  discoverable top-level **[`RELEASE.md`](../../../RELEASE.md)**. Semver is defined against
  the plugin *contract* (patch = doc/copy fixes; minor = new skill/command/capability; major =
  a breaking change to the skill or command surface). Accepted residual risk: a checklist run
  from memory is the same failure class as the original drift, mitigated by binding the bump
  to the tag act; CI is the documented escalation path if drift recurs. As of ADR-0081, the
  marketplace installs the pinned release tag `marketplace.json`'s `ref` points to, not
  `main`.
  - **Amendment (infrastructure-w45ce) — the dashboard bundle joined the release contract.**
    Originally the marketplace copied the marketplace clone of **`main`**, not the tag
    (verified against a live installed cache); ADR-0081 now pins the marketplace to the
    release tag, so `dashboard/dist/` must be fresh **at the tag** — its own rebuild commit
    lands ahead of the release commit, so it is already part of the tree the release commit
    tags. `RELEASE.md` gained a step, ahead of the version-bump commit, to rebuild + verify +
    stage `dashboard/dist/`. See "Dist freshness" under Testing below for the durable,
    in-suite half of this discipline.
  - **Amendment (infrastructure-j3rsn) — the VS Code bridge `.vsix` joined the release contract
    as a second committed derived artifact.** Like `dashboard/dist/`, the packaged `.vsix` under
    `vscode-extension/` is committed (`.gitignore` no longer blanket-ignores it) because the
    marketplace installs the pinned release tag (ADR-0081), and this artifact's own packaging
    commit lands ahead of the release commit, so it too is already part of the tagged tree.
    Unlike `dashboard/dist/`, a `.vsix` is a zip and is NOT byte-reproducible across builds (it
    embeds a timestamp), so the guarding check is **compare-only**, never a rebuild:
    `vscode-extension/test/vsix-artifact.test.mjs` asserts exactly one
    `agentheim-bridge-*.vsix` exists under `vscode-extension/` and its version segment matches
    `package.json`'s `version`. `RELEASE.md` gained a packaging/verify/stage step adjacent to
    the dashboard rebuild step, run only when `vscode-extension/` changed.

- **ADR-0018 — VS Code dashboard→terminal bridge (fixed-port localhost extension).** Agentheim's
  first deployable VS Code component (`vscode-extension/`): a `127.0.0.1`-only `node:http` listener
  inside the editor that, on a token-bearing `POST /run`, opens a real interactive terminal that
  **is** the `claude` process — spawned via `createTerminal({ shellPath:'claude', shellArgs })`
  (amended 2026-06-16, infra-020), so the prompt is a raw argv element no shell parses and every
  metacharacter survives verbatim. (Originally the bridge typed `sendText('claude "<prompt>"')`,
  whose POSIX `\"`-escaping mangled prompts on Windows PowerShell/cmd; that escaping is deleted.)
  Binds fixed port **31425** with a `31425→31426→31427` fallback ladder;
  records the bound port + a per-activation 32-hex token in `.agentheim/.dashboard/bridge.json`
  (a separate process from the dashboard server's `runtime.json`), removed on deactivation. CORS
  preflight is load-bearing; missing/bad token → 401, malformed body → 400. `POST /run` carries an
  **optional, off-by-default `skipPermissions` boolean** (amended): only literal `true` prepends
  `--dangerously-skip-permissions` to the launch args; absent/false/malformed launches with the
  prompt alone, and the bypass is bridge-launch-only (the clipboard fallback cannot carry the startup
  flag) with a required per-launch indicator. The HTTP wire contract is unchanged by infra-020.
  `POST /run` also carries an **optional `name` string** (amended 2026-07-13,
  infrastructure-c6fzb): sanitized when supplied, else derived from the prompt
  (`/agentheim:<skill> …` → `<skill>: …`; plain text → the prompt itself), riding its own raw argv
  pair `-n <name>` prepended ahead of everything else — so every dashboard-launched session's
  terminal tab and `/resume` picker entry stop reading the hard-coded `"Claude"`. This closed the
  gap the June research report (`vscode-dashboard-terminal-bridge-2026-06-09`) had left open (it
  predates the CLI's `-n`/`--name` flag). `POST /run` also carries an **optional, allowlisted
  `model` string** (amended 2026-07-13, infrastructure-h5wnq): the closed
  `MODEL_ALLOWLIST = ['fable', 'opus', 'sonnet', 'haiku']` (the CLI's own short aliases, which
  auto-track the latest model of their tier) is the security boundary — an exact,
  case-sensitive member rides `--model <id>` as its own raw argv pair, after `-n <name>` and
  ahead of the skip-permissions flag/prompt; anything else (shell metacharacters, whitespace, a
  leading dash, a full model id, a non-string, absent) degrades to no `--model` flag, never a
  rejection. Feeds the prompt bar's model selector (agentic-workflow-m2vkp), which also consumes
  the `probeBridge(fetchImpl)` export on `bridge-launch.js` — a render-time-safe
  `{ present: boolean, capabilities: string[] }` signal (grown by infrastructure-v8r3q below)
  reusing the module's own discover/health-probe internals, so the selector can grey out before
  any launch is attempted. The HTTP wire contract is otherwise unchanged. **Shares ADR-0002's
  bounded-ladder collision idiom** but on a different port clause
  (a *fixed literal* `31425` start + server-mediated discovery, because the bridge's reader is a
  filesystem-blind sandboxed frame; the dashboard derives a *root-based* port + runfile discovery —
  see the ADR-0002 infrastructure-018 addendum); every other ADR-0002 clause stands (stdlib-only,
  loopback bind, in-root validation, walk-up discovery, gitignored `.agentheim/.dashboard/`). The contractual core
  lives in `vscode-extension/src/bridge.js` (pure, unit-tested with the terminal-launch action
  injected); `extension.js` is the only file touching the `vscode` API. `POST /inject` deferred.
  Installed outside the marketplace via `vsce package` + `code --install-extension`
  (see `vscode-extension/README.md`). (infrastructure-013, building on infrastructure-012;
  shell-bypass launch reshape infrastructure-020.) **Amended 2026-07-13 (infrastructure-v8r3q):**
  three prior amendments (016, -c6fzb, -h5wnq) each grew the `POST /run` fields the bridge honours
  without bumping any version signal, so a builder on a stale extension host (VS Code defers a new
  version until the window reloads) silently lost fields the *installed* build supported —
  `202 { ok: true }` reported regardless. `bridge.js` now exports `CAPABILITIES = ['prompt',
  'skipPermissions', 'name', 'model']` and `GET /health` returns `{ ok, v, capabilities }` sourced
  from the live process's own constant — structurally incapable of staleness, unlike
  `bridge.json`'s last-writer-wins `v` (which also now carries `capabilities`, belt-and-braces
  only). A pre-handshake listener's `/health` omits the field entirely; absence resolves the
  closed `LEGACY_CAPABILITIES = ['prompt', 'skipPermissions']` baseline, never "unknown."
  `probeBridge` and `launchOrCopy`'s fire-time probe both read this signal; `runOnBridge` omits
  `model`/`name` from the `POST /run` body at the **wire level** whenever the live-probed
  capabilities lack them, so a stale/bypassed UI gate can never make a request claim a capability
  the listener just said it doesn't have. A structural guard
  (`vscode-extension/test/bridge.test.mjs`) scans `bridge.js`'s source for every `parsed?.<field>`
  read and asserts that set is exactly `CAPABILITIES`, so a future field added to one but not the
  other breaks the build. UI consumption of `capabilities` (grey-out + skew banner) is
  agentic-workflow-n4qte's, not this BC's.

- **ADR-0056 — Node ESM bare-specifier resolve hook for cross-BC DOM tests.** A jsdom
  DOM-render test harness (`dashboard/test/dom-harness.mjs`) lets a `node --test` file mount a
  real component and dispatch a real DOM event — observable behavior a source-regex suite
  structurally cannot see (see the Testing note below). Mounting a design-system styleguide
  component (consumed unforked, ADR-0003) throws `ERR_MODULE_NOT_FOUND` under a plain `node
  --test`, because the styleguide has no `node_modules` anywhere up its own tree — the same
  problem `build.mjs`'s esbuild `nodePaths` already solves at build time, which has no Node-ESM
  equivalent (`NODE_PATH` is ignored for ESM). `dashboard/test/resolve-hook.mjs` is the
  Node-side analogue: a `module.register()` resolve hook, self-registered by each DOM test file
  (never globally), that redirects a fixed handful of bare specifiers
  (`react`/`react-dom`/`react-dom/client`/`htm`/`marked`) to `dashboard/node_modules` by
  reusing Node's own walk-up algorithm against a synthetic parent path — zero source changes,
  and inert for every test file that does not opt in. Rejected: a second `styleguide/
  node_modules` junction (ADR-0032's `lib/worktree-node-modules.mjs` spike-confirmed that `git
  worktree remove --force` recurses through an un-unlinked junction and silently deletes the
  real target's contents; `unlinkDashboardNodeModules` only knows about `dashboard/
  node_modules`).
- **ADR-0083 — Dashboard dist gains lazily-loaded code-split chunks (amends ADR-0003 consumer 2).** `dashboard/dist/` is no longer exactly one `app.js`: it is the `app.js` entry plus content-hashed chunks under `dist/chunks/`, produced by `build.mjs` (`outdir` + `splitting: true`, `entryNames: '[name]'`, `chunkNames: 'chunks/[name]-[hash]'`; `index.html` still loads only `./app.js`). Heavy optional renderers (mermaid first, via design-system-kw15t) are reached only through a dynamic `import()` and load on demand; the entry graph must never statically import them. `dashboard/package.json` and `package-lock.json` are declared build-stamp inputs (a dependency bump marks `dist/` stale), `mermaid` is pinned to an exact version, and the dist-build no-CDN / no-`jsdom` assertions scan every `.js` under `dist/`. The static handler (ADR-0002) is unchanged. Implemented by infrastructure-yaajt.

## Testing

- **DOM-render harness (`dashboard/test/dom-harness.mjs` + `resolve-hook.mjs`, jsdom, ADR-0056)
  — reach for it when a keyboard/focus/ARIA contract's correctness depends on *live event
  propagation* (capture/bubble, delegation, focus movement), not just on what strings appear in
  the source.** `agentic-workflow-m2vkp` shipped a double-handled Ctrl+M — React 18
  `createRoot` delegates keydown at the root container, the event then bubbles on to `document`,
  where a second listener also fired, stepping a model selector by two instead of one — with
  1279 tests green, because no source-regex assertion can predict what happens when two live
  listeners are both attached and one bubbles into the other. The harness mounts a real
  component (`mount`, wrapping `createRoot`/`act`), dispatches real `KeyboardEvent`s through
  jsdom's spec-accurate algorithm (`dispatchKeyDown`), and reads real rendered DOM/focus —
  see `dashboard/test/board-prompt-bar-dom.test.mjs` (the Ctrl+M reproduction, mutation-tested
  against `shouldWindowCtrlMHandle`) and `dashboard/test/model-split-button-dom.test.mjs` (the
  `ModelSplitButton` menu's roving-tabindex keyboard contract, mounted from styleguide source
  across the BC boundary — proof the cross-BC reach genuinely works, not merely asserted).
  jsdom is a `dashboard/package.json` **devDependency only** — same build/test-time-only carve-
  out as esbuild (ADR-0002/ADR-0003); `dist-build.test.mjs` asserts it never reaches the
  committed bundle. Container **must** be `document.body.appendChild`'d BEFORE `createRoot` — a
  detached container never sees an event bubble to `document`, so the bug this harness exists
  to catch would silently not reproduce and the harness would give a false green. Always
  `await act(async () => root.unmount())` in teardown — a leaked mount's `document` listener
  double-fires the next test's dispatch.
- **What it still cannot see.** This task deliberately did **not** migrate the rest of
  `board-prompt-bar.test.mjs` or `model-split-button.test.mjs` to the harness ("not a big-bang
  regex migration") — most of those files' assertions (layout/token/structure guards, ARIA
  attribute presence, import-shape pins) are exactly what a source-regex suite is *good* at,
  and migrating them would trade a cheap, precise assertion for an expensive, less-precise one.
  The harness also proves nothing about real-browser-only concerns jsdom does not implement
  (layout/paint, real focus-visible styling, actual screen-reader announcement) — it is a DOM
  behavior harness, not a visual or assistive-technology regression tool. One `board-prompt-
  bar.test.mjs` regex test is deliberately KEPT alongside the new DOM test, not superseded by
  it: pinning that the window-scoped Ctrl+M listener calls `shouldWindowCtrlMHandle` *before*
  `preventDefault`/`setSelectedModel` proves a call site's ordering, which a behavioral test
  genuinely does not assert.

- **Dist freshness (`dashboard/build-stamp.mjs` + `dist-staleness.test.mjs`, infrastructure-w45ce,
  ADR-0013 amendment / ADR-0057 doctrine note).** A stdlib-only, `node --test` check that a
  release checklist alone cannot enforce: it fails when the **committed** `dashboard/dist/`
  lags its declared inputs (`dashboard/app/**`, the styleguide source `build.mjs` consumes,
  `dashboard/assets/**`, `build.mjs` itself), and passes right after `cd dashboard && npm run
  build`. `build.mjs` writes `dist/.build-stamp.json` (a content hash over those inputs, text
  files normalised to LF so Windows `autocrlf` never phantom-fails it — never the bundle
  bytes) on every real build; the check only ever reads and re-hashes, never rebuilds, so it
  needs no esbuild/`node_modules` to run. **Interplay with the ADR-0057 checkpoint guard** (do
  not confuse the two): a worker who edits `dashboard/app/` without rebuilding is not blocked
  by this check — ADR-0057's guard still drops that worker's worktree rebuild before it can
  reach `main` — but this check goes red **on `main`** once the merge lands, and stays red
  until a builder runs the real rebuild (the `RELEASE.md` step above) and commits it. The two
  guards are complementary, not contradictory: one is preventive and worker-scoped, the other
  is detective and `main`-scoped. `dist-build.test.mjs`'s own fresh-build assertions now build
  into a scratch directory instead of `dashboard/dist/` in place, precisely so this check keeps
  reading the real, honest, committed `dist/` rather than one a sibling test just refreshed.
- **Vsix freshness, compare-only (`vscode-extension/vsix-lint.mjs` + `vsix-artifact.test.mjs`, infrastructure-j3rsn, ADR-0013 addendum).** A stdlib-only, `node --test` check mirroring "Dist freshness" in spirit only: it asserts exactly one `agentheim-bridge-*.vsix` exists under `vscode-extension/` and its filename's version segment equals `vscode-extension/package.json`'s `version`. It does NOT rebuild or repackage, unlike the dist check — a `.vsix` is a zip and embeds a build timestamp, so it is not byte-reproducible across builds and has no content-hash stamp to compare against. Goes red on `main` whenever `vscode-extension/package.json`'s version moves without a matching repackage-and-commit of the `.vsix` (the `RELEASE.md` step above).

## Open questions

- **Future remit** — whether the eval harness or shared runtime tooling eventually fold into
  this BC. Deliberately deferred; fold in only when the concern actually appears.
  (Plugin packaging/distribution **has** now folded in — see ADR-0013 / `RELEASE.md` above.)
