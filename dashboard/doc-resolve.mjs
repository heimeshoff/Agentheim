// Shared root-confined document resolver (infrastructure-zxv5y, ADR-0086 §2,
// ADR-0017). One function behind both GET /api/doc and the terminal board's
// reader view: same rejection behaviour, no second guard. Pure read: it only
// stats the target, never writes.
import { existsSync, statSync } from 'node:fs';
import { resolveInRoot } from './discovery.mjs';

/**
 * Resolve `rawPath` against `root`. Returns
 *   { status: 200, target }  an existing in-root file
 *   { status: 400 }          missing/empty path
 *   { status: 403 }          traversal / escape rejected (no file touched)
 *   { status: 404 }          in root but not an existing file
 */
export function resolveDocFile(root, rawPath) {
  if (!rawPath) return { status: 400 };
  let target;
  try {
    target = resolveInRoot(root, rawPath);
  } catch {
    return { status: 403 };
  }
  if (!existsSync(target) || !statSync(target).isFile()) return { status: 404 };
  return { status: 200, target };
}
