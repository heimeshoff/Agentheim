// Entry for `agentheim-dashboard board` (alias `tui`): wires the real tty, the
// in-process read projection and the watcher into the shell. Never starts the
// HTTP server (ADR-0086 §2/§4).
import { buildTree } from '../tree.mjs';
import { watchAgentheim } from '../watcher.mjs';
import { runBoard } from './shell.mjs';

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
  });
}
