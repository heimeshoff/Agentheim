// POST /api/bridge/launch (ADR-0082 §2-§6, infrastructure-xh8tw): the
// dashboard's FOURTH write category — MEDIATED LAUNCH — sibling to the
// forbidden LIFECYCLE write (ADR-0017) and the ADVISORY/RUNTIME
// SELF-LIFECYCLE categories (ADR-0027/0043/0046/0053). Spawning a Herdr-hosted
// Claude session is the server performing, on the builder's explicit request,
// the same external side effect the browser performs directly for VS Code
// (ADR-0018) — it touches no task-lifecycle truth: no task moves, no
// `status` rewrite, no INDEX.md/protocol.md change.
//
// Body shape is the IDENTICAL `{ prompt, skipPermissions?, name?, model? }`
// as VS Code's `POST /run` (deliberately, to minimize bridge-launch.js's
// diff on the frontend side). Security is token-only, no Origin check
// (ADR-0082 §4 — ADR-0053's no-Origin-check ruling for /api/stop does NOT
// carry over as precedent; this endpoint reaches `claude` directly with
// skipPermissions available, the same unbounded blast radius ADR-0018 itself
// already accepted a token-only defense for). The custom header forces a
// CORS preflight this server never answers permissively, and a header-less
// CSRF POST arrives token-less and gets 401.
//
// REQUEST-PATH BUDGET (ADR-0082 §6): `api snapshot` + the matching
// `pane split`/`workspace create` are AWAITED — a failure there is a non-2xx
// before any response commits. Once topology succeeds, the handler responds
// `202 {ok:true}` IMMEDIATELY, then resolves live agent names and spawns
// `agent start … --timeout … -- <argv>` UNAWAITED — a subsequent
// `agent_not_ready` (or any later failure) is never surfaced to the caller;
// the pane is already open.
//
// The argv / agent-naming / cwd-matching / herdr-spawn plumbing lives in
// lib/herdr-launch.mjs (infrastructure-zvzed, ADR-0086 §3) so the terminal
// board can launch without this server; this module keeps only the token
// check and the HTTP shape. EVERY EXTERNAL SEAM IS STILL INJECTED.

import crypto from 'node:crypto';
import os from 'node:os';

import { resolveHerdrBinary } from '../lib/resolve-herdr.mjs';
import {
  HerdrLaunchError,
  DEFAULT_TIMEOUT_MS,
  defaultExec,
  defaultListAgentNames,
  openHerdrPane,
  startHerdrAgent,
  resolveSessionName,
  sanitizeModel,
} from '../lib/herdr-launch.mjs';

// Re-exported so existing importers (and the pinning tests) keep working.
export {
  MODEL_ALLOWLIST,
  sanitizeModel,
  NAME_MAX_LEN,
  sanitizeName,
  deriveNameFromPrompt,
  resolveSessionName,
  buildClaudeArgv,
  deriveHerdrAgentName,
  normalizeCwdForComparison,
  cwdsMatch,
  resolveSplitTarget,
} from '../lib/herdr-launch.mjs';

// Same header name as ADR-0018's VS Code bridge — reused, not reinvented.
export const BRIDGE_TOKEN_HEADER = 'X-Agentheim-Bridge-Token';
const BRIDGE_TOKEN_HEADER_LC = BRIDGE_TOKEN_HEADER.toLowerCase();

// The capability set this endpoint honours — pinned against the VS Code
// extension's CAPABILITIES by dashboard/test/bridge-launch-api.test.mjs.
export const HERDR_CAPABILITIES = ['prompt', 'skipPermissions', 'name', 'model'];

// ---------------------------------------------------------------------------
// HTTP plumbing
// ---------------------------------------------------------------------------

function send(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(payload === undefined ? '' : JSON.stringify(payload));
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function tokensMatch(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/**
 * Handle `POST /api/bridge/launch`. See module banner for the full contract.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {string} root — discovered project root (workspace-matching cwd).
 * @param {object} [opts]
 * @param {string} opts.token — the per-process bridge token (server.mjs mints it).
 * @param {string} [opts.homedir] — defaults to `os.homedir()`.
 * @param {object} [opts.resolveDeps] — forwarded to `resolveHerdrBinary`.
 * @param {(binaryPath: string, args: string[], options?: object) => string} [opts.exec] — injectable `herdr <args>` invoker (receives `HERDR_CHILD_OPTIONS` as its third argument — infrastructure-nz2e8); throws = failure.
 * @param {(binaryPath: string, args: string[], spawnOpts: object) => object} [opts.spawnFn] — injectable `spawn`.
 * @param {(binaryPath: string, exec: Function) => string[]} [opts.listAgentNames] — injectable live-agent-name lookup.
 * @param {number} [opts.timeoutMs] — `agent start --timeout`; defaults to 30000.
 * @param {string} [opts.platform] — injectable for the workspace-reuse cwd comparison; defaults to `process.platform`.
 */
export async function handleBridgeLaunch(req, res, root, opts = {}) {
  const homedir = opts.homedir ?? os.homedir();
  const resolveDeps = opts.resolveDeps ?? {};
  const exec = opts.exec ?? defaultExec;
  const spawnFn = opts.spawnFn;
  const listAgentNames = opts.listAgentNames ?? defaultListAgentNames;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const platform = opts.platform ?? process.platform;

  // Token gate FIRST (ADR-0082 §4: token-only, no Origin check).
  const presented = req.headers[BRIDGE_TOKEN_HEADER_LC];
  if (!presented || typeof opts.token !== 'string' || !tokensMatch(presented, opts.token)) {
    send(res, 401, { error: 'unauthorized' });
    return;
  }

  let raw;
  try {
    raw = await readBody(req);
  } catch {
    send(res, 400, { error: 'bad body' });
    return;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    send(res, 400, { error: 'malformed json' });
    return;
  }
  const prompt = typeof parsed?.prompt === 'string' ? parsed.prompt.trim() : '';
  if (!prompt) {
    send(res, 400, { error: 'empty prompt' });
    return;
  }

  // Resolution itself is wrapped: an unexpected throw from the resolver (a
  // broken filesystem read, or — in tests — a deliberately-throwing fake)
  // must still degrade to a non-2xx response, never an unhandled rejection
  // (verifier iteration 1, AC6 "never a 5xx crash").
  let resolved;
  try {
    resolved = (opts.resolveHerdrBinaryFn ?? resolveHerdrBinary)({ homedir, ...resolveDeps });
  } catch (err) {
    send(res, 502, { error: 'herdr binary resolution failed', detail: String(err && err.message) });
    return;
  }
  if (!resolved.path) {
    send(res, 503, { error: 'herdr binary not found' });
    return;
  }
  const binaryPath = resolved.path;

  const displayName = resolveSessionName({ name: parsed?.name, prompt });
  const model = sanitizeModel(parsed?.model);
  const skipPermissions = parsed?.skipPermissions === true;


  // Fast path: awaited (ADR-0082 §6).
  let paneId;
  try {
    paneId = openHerdrPane({ binaryPath, root, displayName, exec, platform });
  } catch (err) {
    if (err instanceof HerdrLaunchError) {
      if (err.stage === 'snapshot') send(res, 502, { error: 'herdr api snapshot failed', detail: err.message });
      else if (err.stage === 'topology') send(res, 502, { error: 'herdr pane split/workspace create failed', detail: err.message });
      else send(res, 502, { error: 'herdr did not report a pane id' });
    } else {
      send(res, 502, { error: 'herdr launch failed', detail: String(err && err.message) });
    }
    return;
  }

  // The response commits HERE (ADR-0082 §6) — everything past this point is
  // fire-and-report and MUST NOT be surfaced to the caller, success or fail.
  send(res, 202, { ok: true });

  try {
    startHerdrAgent({ binaryPath, paneId, displayName, model, skipPermissions, prompt, exec, spawnFn, listAgentNames, timeoutMs });
  } catch {
    // Deliberately swallowed (ADR-0082 §6): the pane is already open, and a
    // post-202 failure (agent_not_ready, spawn error, agent-list failure) is
    // never surfaced to a caller that has already received its 202.
  }
}
