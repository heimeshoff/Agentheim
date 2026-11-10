// Entry for `agentheim-dashboard board` (alias `tui`): wires the real tty, the
// in-process read projection and the watcher into the shell. Never starts the
// HTTP server (ADR-0086 §2/§4).
import { buildTree } from '../tree.mjs';
import { watchAgentheim } from '../watcher.mjs';
import { runBoard } from './shell.mjs';
import os from 'node:os';
import { readBridgeSelection } from '../../lib/bridge-selection.mjs';
import { resolveHerdrBinary } from '../../lib/resolve-herdr.mjs';
import { createBoardHerdrLauncher } from '../../lib/herdr-launch.mjs';

// Herdr is the launch target only when it is the selected bridge AND resolvable;
// anything else keeps the clipboard interpreter (ADR-0086 §3).
export function selectLauncher(root, { env = process.env, homedir = os.homedir(), resolve = resolveHerdrBinary } = {}) {
  if (readBridgeSelection(homedir).bridge !== 'herdr') return undefined;
  const binaryPath = resolve({ homedir, env }).path;
  if (!binaryPath) return undefined;
  return createBoardHerdrLauncher({ binaryPath, root, boardPaneId: env.HERDR_PANE_ID || undefined });
}

export async function boardMain(root) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('agentheim-dashboard board needs an interactive terminal.');
    process.exitCode = 1;
    return;
  }
  await runBoard({
    root,
    stdin: process.stdin,
    stdout: process.stdout,
    buildTree,
    watch: (r, cb) => watchAgentheim(r, cb),
    launcher: selectLauncher(root),
  });
}
