// Herdr launch plumbing (ADR-0082 §5/§6, ADR-0086 §3, infrastructure-zvzed):
// claude argv construction, Herdr agent naming, cwd matching, split-target
// choice and the `herdr` CLI calls, extracted from dashboard/bridge-launch-api.mjs
// so the terminal board can launch into Herdr WITHOUT the dashboard HTTP
// server. The HTTP route keeps only its token check and response shape.
//
// EVERY EXTERNAL SEAM IS INJECTED (`exec`, `spawnFn`, `listAgentNames`) so
// `node --test` never spawns a real `herdr`. Every herdr child carries
// HERDR_CHILD_OPTIONS (`windowsHide: true`, infrastructure-nz2e8).

import { execFile, execFileSync, spawn as nodeSpawn } from 'node:child_process';
import path from 'node:path';

import { HERDR_CHILD_OPTIONS } from './resolve-herdr.mjs';

// Model selection (infrastructure-h5wnq / ADR-0018), reused verbatim: a
// CLOSED SET of short aliases. Anything outside it sanitizes to '' — no
// `--model` flag, never a rejection. Value-identical to
// vscode-extension/src/bridge.js's MODEL_ALLOWLIST — pinned equal by
// dashboard/test/bridge-launch-api.test.mjs so the two never drift apart.
export const MODEL_ALLOWLIST = ['fable', 'opus', 'sonnet', 'haiku'];

/** @param {*} raw @returns {string} the value unchanged if an exact allowlist member, else ''. */
export function sanitizeModel(raw) {
  return typeof raw === 'string' && MODEL_ALLOWLIST.includes(raw) ? raw : '';
}

// Session-name derivation (infrastructure-c6fzb / -w6p4k), reimplemented here
// (not imported — the dashboard server cannot import vscode-extension/ at
// runtime) so this endpoint gets a non-empty display name even when the
// frontend's own `name` field is absent/invalid, exactly mirroring the VS
// Code listener's own fallback.
export const NAME_MAX_LEN = 60;

/** @param {*} raw @returns {string} control characters stripped, trimmed, capped; '' for a non-string. */
export function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, NAME_MAX_LEN);
}

/**
 * `/agentheim:<skill> <rest>` -> `<skill>: <rest>`; the `modeling` skill
 * carves out `<rest>` alone (infrastructure-w6p4k); any other prompt -> the
 * prompt text itself.
 * @param {string} prompt
 * @returns {string}
 */
export function deriveNameFromPrompt(prompt) {
  const match = /^\/agentheim:(\S+)\s*([\s\S]*)$/.exec(prompt);
  if (match) {
    const skill = match[1];
    const rest = match[2].trim();
    if (!rest) return sanitizeName(skill);
    return sanitizeName(skill === 'modeling' ? rest : `${skill}: ${rest}`);
  }
  return sanitizeName(prompt);
}

/**
 * The session's display name: a sanitized explicit `name` when supplied and
 * non-empty, else a prompt-derived fallback. Always non-empty given a
 * non-empty `prompt` (the caller already rejects an empty prompt with 400).
 * @param {{name?: *, prompt: string}} args
 * @returns {string}
 */
export function resolveSessionName({ name, prompt }) {
  const explicit = sanitizeName(name);
  return explicit || deriveNameFromPrompt(prompt);
}

/**
 * ADR-0018's exact argv order: `['-n', name, '--model', id,
 * '--dangerously-skip-permissions', prompt]`, each optional pair present
 * only when armed.
 * @param {{name: string, model: string, skipPermissions: boolean, prompt: string}} args
 * @returns {string[]}
 */
export function buildClaudeArgv({ name, model, skipPermissions, prompt }) {
  const modelArgs = model ? ['--model', model] : [];
  const tailArgs = skipPermissions === true ? ['--dangerously-skip-permissions', prompt] : [prompt];
  return ['-n', name, ...modelArgs, ...tailArgs];
}

// ---------------------------------------------------------------------------
// deriveHerdrAgentName — pure, Herdr's own naming grammar: [a-z][a-z0-9_-]{0,31}
// ---------------------------------------------------------------------------

const AGENT_NAME_MAX = 32;
const FALLBACK_BASE = 'agent';

function sanitizeAgentNameBase(raw) {
  const lowered = typeof raw === 'string' ? raw.toLowerCase() : '';
  let stripped = lowered.replace(/[^a-z0-9_-]+/g, '-');
  stripped = stripped.replace(/^[^a-z]+/, ''); // grammar requires a leading LETTER
  if (!stripped) stripped = FALLBACK_BASE;
  return stripped.slice(0, AGENT_NAME_MAX);
}

/**
 * Derive a Herdr agent name from a human display name: lower-cased,
 * non-grammar characters collapsed to `-`, forced to start with a letter
 * (falling back to `"agent"` when nothing survives), capped at 32 chars, and
 * made unique against `liveAgentNames` by appending a `-<n>` suffix
 * (truncating the base to keep the whole name within the 32-char cap) when
 * the plain candidate already exists.
 * @param {*} displayName
 * @param {string[]} [liveAgentNames]
 * @returns {string} always matches `/^[a-z][a-z0-9_-]{0,31}$/`
 */
export function deriveHerdrAgentName(displayName, liveAgentNames = []) {
  const liveSet = new Set(Array.isArray(liveAgentNames) ? liveAgentNames : []);
  const base = sanitizeAgentNameBase(displayName);
  if (!liveSet.has(base)) return base;

  let suffix = 2;
  for (;;) {
    const suffixStr = `-${suffix}`;
    const truncatedBase = base.slice(0, Math.max(1, AGENT_NAME_MAX - suffixStr.length));
    const candidate = `${truncatedBase}${suffixStr}`;
    if (!liveSet.has(candidate)) return candidate;
    suffix += 1;
  }
}

// ---------------------------------------------------------------------------
// normalizeCwdForComparison / cwdsMatch (infrastructure-nz2e8) -- the
// workspace-reuse decision below must never be pushed onto the
// `workspace create` branch by a path-FORM difference alone (forward vs
// backslash separators, a trailing separator, or -- on win32 -- letter
// case) when the pane really is the same directory `root` names. Pure,
// platform-injectable (mirrors lib/resolve-herdr.mjs's own hermetic-fixture
// discipline) so a test can force win32 behaviour on any host OS.
// ---------------------------------------------------------------------------

/**
 * @param {*} raw
 * @param {string} [platform] defaults to `process.platform`
 * @returns {string} '' for a non-string/empty input
 */
export function normalizeCwdForComparison(raw, platform = process.platform) {
  if (typeof raw !== 'string' || raw === '') return '';
  const impl = platform === 'win32' ? path.win32 : path.posix;
  let normalized = impl.resolve(raw);
  // `path.*.resolve` keeps a trailing separator only for a bare drive/root
  // (e.g. 'C:\\' or '/'); strip any OTHER trailing separator so
  // 'C:\\proj\\' and 'C:\\proj' compare equal.
  if (normalized.length > 1) {
    const stripped = normalized.replace(/[\\/]+$/, '');
    normalized = stripped === '' ? normalized[0] : stripped;
  }
  return platform === 'win32' ? normalized.toLowerCase() : normalized;
}

/**
 * @param {*} root
 * @param {*} cwd
 * @param {string} [platform] defaults to `process.platform`
 * @returns {boolean} true only when both normalize to the same non-empty string
 */
export function cwdsMatch(root, cwd, platform = process.platform) {
  const a = normalizeCwdForComparison(root, platform);
  const b = normalizeCwdForComparison(cwd, platform);
  return a !== '' && a === b;
}

// ---------------------------------------------------------------------------
// Herdr CLI plumbing — every seam injected, real defaults only reached in
// production, never under `node --test` (tests always supply their own).
// ---------------------------------------------------------------------------

/**
 * Default synchronous `herdr <args>` invoker: returns stdout, throws on any
 * failure. `options` (`HERDR_CHILD_OPTIONS` by default -- infrastructure-
 * nz2e8) is spread last so a caller-supplied override always wins.
 */
export function defaultExec(binaryPath, args, options) {
  return execFileSync(binaryPath, args, { encoding: 'utf8', timeout: 10000, ...options });
}

/** Best-effort live agent names via `herdr agent list`; `[]` on ANY failure (never throws). */
export function defaultListAgentNames(binaryPath, exec) {
  try {
    const parsed = JSON.parse(exec(binaryPath, ['agent', 'list'], HERDR_CHILD_OPTIONS));
    const agents = parsed?.result?.agents;
    return Array.isArray(agents) ? agents.map((a) => a && a.name).filter((n) => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Pick the pane to split inside the project's workspace (infrastructure-cztns):
 * the focused pane of that workspace's ACTIVE tab, read from the snapshot's
 * `layouts[]` entry for that tab (per-tab, so it is correct even when the
 * builder's global focus sits in another workspace). Falls back to the
 * cwd-matched pane, which is always present. A layout pane that is not in the
 * project's workspace is never used.
 */
export function resolveSplitTarget(snap, matchingPane) {
  const wsId = matchingPane.workspace_id;
  const ws = Array.isArray(snap?.workspaces) ? snap.workspaces.find((w) => w && w.workspace_id === wsId) : undefined;
  const layout =
    ws && Array.isArray(snap?.layouts)
      ? snap.layouts.find((l) => l && l.tab_id === ws.active_tab_id && l.workspace_id === wsId)
      : undefined;
  const focusedId = layout?.focused_pane_id;
  const inWorkspace =
    focusedId && Array.isArray(snap?.panes) && snap.panes.some((p) => p && p.pane_id === focusedId && p.workspace_id === wsId);
  return inWorkspace ? focusedId : matchingPane.pane_id;
}

export const DEFAULT_TIMEOUT_MS = 30000;

/** A failure in the awaited (pre-response) part of a launch; `stage` names which step. */
export class HerdrLaunchError extends Error {
  /** @param {'snapshot'|'topology'|'pane-id'} stage @param {string} message */
  constructor(stage, message) {
    super(message);
    this.name = 'HerdrLaunchError';
    this.stage = stage;
  }
}

/**
 * Awaited topology step: `api snapshot`, then `pane split` (cwd-matched pane
 * found) or `workspace create`. Returns the new pane's id.
 * @param {object} args
 * @param {string} args.binaryPath
 * @param {string} args.root project root (workspace-matching cwd)
 * @param {string} args.displayName
 * @param {Function} [args.exec] injectable `herdr <args>` invoker
 * @param {string} [args.platform]
 * @returns {string} pane id
 * @throws {HerdrLaunchError}
 */
export function openHerdrPane({ binaryPath, root, displayName, exec = defaultExec, platform = process.platform }) {
  let snapshot;
  try {
    snapshot = JSON.parse(exec(binaryPath, ['api', 'snapshot'], HERDR_CHILD_OPTIONS));
  } catch (err) {
    throw new HerdrLaunchError('snapshot', String(err && err.message));
  }

  const panes = snapshot?.result?.snapshot?.panes;
  // Compared through a normaliser (infrastructure-nz2e8), never a bare `===`.
  const matchingPane = Array.isArray(panes) ? panes.find((p) => p && cwdsMatch(root, p.cwd, platform)) : undefined;
  let topology;
  try {
    const raw =
      matchingPane !== undefined
        ? exec(
            binaryPath,
            [
              'pane',
              'split',
              '--pane',
              String(resolveSplitTarget(snapshot?.result?.snapshot, matchingPane)),
              '--direction',
              'right',
              '--cwd',
              root,
              '--focus',
            ],
            HERDR_CHILD_OPTIONS,
          )
        : exec(binaryPath, ['workspace', 'create', '--cwd', root, '--label', displayName, '--focus'], HERDR_CHILD_OPTIONS);
    topology = JSON.parse(raw);
  } catch (err) {
    throw new HerdrLaunchError('topology', String(err && err.message));
  }

  // `pane split` answers `.result.pane`; `workspace create` answers
  // `.result.root_pane` (infrastructure-cztns / -p3k9r). Both are objects keyed `.pane_id`.
  const paneId = (matchingPane !== undefined ? topology?.result?.pane : topology?.result?.root_pane)?.pane_id;
  if (!paneId) throw new HerdrLaunchError('pane-id', 'herdr did not report a pane id');
  return paneId;
}

/**
 * Unawaited tail: resolve live agent names and spawn `agent start … -- <argv>`.
 * May throw; the caller decides whether to swallow (ADR-0082 §6).
 */
export function startHerdrAgent({
  binaryPath,
  paneId,
  displayName,
  model,
  skipPermissions,
  prompt,
  exec = defaultExec,
  spawnFn = nodeSpawn,
  listAgentNames = defaultListAgentNames,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const liveNames = listAgentNames(binaryPath, exec);
  const agentName = deriveHerdrAgentName(displayName, liveNames);
  const claudeArgv = buildClaudeArgv({ name: displayName, model, skipPermissions, prompt });
  const args = ['agent', 'start', agentName, '--kind', 'claude', '--pane', String(paneId), '--timeout', String(timeoutMs), '--', ...claudeArgv];
  spawnFn(binaryPath, args, { stdio: 'ignore', ...HERDR_CHILD_OPTIONS });
}

// ---------------------------------------------------------------------------
// Terminal-board launcher (ADR-0086 §3 + amendments, infrastructure-mqbhr):
// sessions open BESIDE the board pane, never splitting the board a second
// time. In-memory anchor only (not persisted; the neighbour fallback covers a
// board restart). "The focused pane" is never read here -- every split is
// `--no-focus`, and no step consults `pane list`'s `focused` field (it
// disagreed with `pane layout` in the spike).
// ---------------------------------------------------------------------------

/** Default async `herdr <args>` runner for `agent start` (result captured; `cb(err, stdout)`). */
export function defaultExecAsync(binaryPath, args, options, cb) {
  return execFile(binaryPath, args, { encoding: 'utf8', ...options }, (err, stdout) => cb(err, stdout));
}

function parseJson(text) {
  try {
    return JSON.parse(String(text));
  } catch {
    return undefined;
  }
}

/** The `error.code` a failed herdr call reported, on stdout (or carried by the thrown error). */
function errorCodeOf(err, stdout) {
  const fromOut = parseJson(stdout)?.error?.code;
  if (fromOut) return fromOut;
  return parseJson(err && err.stdout)?.error?.code;
}

/**
 * Build the board's launcher. `launch(command, report)` returns a status string
 * synchronously (never blocks on `agent start`); the `agent start` outcome
 * arrives later through `report(message)`.
 * @param {object} args
 * @param {string} args.binaryPath
 * @param {string} args.root project root (every split's --cwd)
 * @param {string} [args.boardPaneId] `$HERDR_PANE_ID`; unset -> ADR-0082 topology
 * @param {Function} [args.exec] sync `herdr <args>` invoker (throws = non-zero exit)
 * @param {Function} [args.execAsync] async `agent start` runner `(bin, args, opts, cb(err, stdout))`
 * @param {Function} [args.listAgentNames]
 * @param {string} [args.platform]
 */
export function createBoardHerdrLauncher({
  binaryPath,
  root,
  boardPaneId,
  exec = defaultExec,
  execAsync = defaultExecAsync,
  listAgentNames = defaultListAgentNames,
  platform = process.platform,
}) {
  let anchor = null; // newest session pane; in-memory only

  const run = (args) => JSON.parse(exec(binaryPath, args, HERDR_CHILD_OPTIONS));

  function paneAlive(paneId) {
    try {
      const out = run(['pane', 'get', '--pane', paneId]);
      return !(out && out.error); // `pane_not_found` (or any error body) = closed
    } catch {
      return false; // exit != 0
    }
  }

  function neighbourOfBoard() {
    try {
      const id = run(['pane', 'neighbor', '--pane', boardPaneId, '--direction', 'right'])?.result?.neighbor?.neighbor_pane_id;
      return typeof id === 'string' && id ? id : null; // absent key = no neighbour
    } catch {
      return null;
    }
  }

  function split(target, direction) {
    const out = run(['pane', 'split', '--pane', target, '--direction', direction, '--cwd', root, '--no-focus']);
    const id = out?.result?.pane?.pane_id;
    if (!id) throw new Error('herdr did not report a pane id');
    return id;
  }

  function startAgent(paneId, command, report) {
    const displayName = resolveSessionName({ prompt: command });
    const agentName = deriveHerdrAgentName(displayName, listAgentNames(binaryPath, exec));
    const claudeArgv = buildClaudeArgv({ name: displayName, model: '', skipPermissions: false, prompt: command });
    const args = ['agent', 'start', agentName, '--kind', 'claude', '--pane', String(paneId), '--timeout', String(DEFAULT_TIMEOUT_MS), '--', ...claudeArgv];
    execAsync(binaryPath, args, HERDR_CHILD_OPTIONS, (err, stdout) => {
      const code = errorCodeOf(err, stdout);
      if (code === 'agent_not_ready') report(`launched, blocked - unblock it in the pane: ${command}`);
      else if (err || code) report(`launch failed: ${code || String(err && err.message)} - run: ${command}`);
      else report(`launched in Herdr: ${command}`);
    });
  }

  return {
    /** @returns {string} sync status; the agent-start outcome follows via report() */
    launch(command, report = () => {}) {
      try {
        let paneId;
        if (!boardPaneId) {
          paneId = openHerdrPane({ binaryPath, root, displayName: resolveSessionName({ prompt: command }), exec, platform });
        } else {
          if (anchor && !paneAlive(anchor)) anchor = null;
          if (!anchor) anchor = neighbourOfBoard();
          paneId = anchor ? split(anchor, 'down') : split(boardPaneId, 'right');
          anchor = paneId;
        }
        startAgent(paneId, command, report);
        return `launching in Herdr: ${command}`;
      } catch (err) {
        return `launch failed: ${String(err && err.message)} - run: ${command}`;
      }
    },
  };
}
