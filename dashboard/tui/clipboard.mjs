// No-bridge clipboard interpreter (ADR-0086 §3). Pure of globals: platform and
// spawn are injected. Chain: platform command(s) -> OSC 52 -> status line.
// Never touches the filesystem; child processes are spawned windowsHide.
import { spawnSync } from 'node:child_process';

/** Ordered clipboard commands for a platform. */
export function clipboardCommands(platform) {
  if (platform === 'win32') {
    return [{ cmd: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-Command', '$input | Set-Clipboard'] }];
  }
  if (platform === 'darwin') return [{ cmd: 'pbcopy', args: [] }];
  return [
    { cmd: 'wl-copy', args: [] },
    { cmd: 'xclip', args: ['-selection', 'clipboard'] },
    { cmd: 'xsel', args: ['--clipboard', '--input'] },
  ];
}

/** OSC 52 "set clipboard" escape sequence for `text`. */
export function osc52Sequence(text) {
  return '\x1b]52;c;' + Buffer.from(String(text), 'utf8').toString('base64') + '\x07';
}

/**
 * Copy `text`. Returns {via:'native'|'osc52'|'status', cmd?}. `via:'status'`
 * means nothing worked and the caller must print the text.
 * @param {string} text
 * @param {{platform?:string, spawn?:Function, osc52?:(seq:string)=>boolean}} seams
 */
export function copyToClipboard(text, { platform = process.platform, spawn = spawnSync, osc52 } = {}) {
  for (const { cmd, args } of clipboardCommands(platform)) {
    try {
      const r = spawn(cmd, args, { input: text, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
      if (r && !r.error && r.status === 0) return { via: 'native', cmd };
    } catch { /* try the next one */ }
  }
  try {
    if (osc52 && osc52(osc52Sequence(text)) === true) return { via: 'osc52' };
  } catch { /* fall through */ }
  return { via: 'status' };
}
