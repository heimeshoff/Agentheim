// modeling-multi-id-grammar-section — ADR-0059 (mechanize-or-drop) presence
// lint for ADR-0087's multi-id grammar of `skills/modeling/SKILL.md`
// (agentic-workflow-mdzxh). Mirrors lib/work-argument-grammar-section.mjs.
//
// Mechanical predicate only: the SKILL.md must carry a top-level
// "## Multi-id grammar" section, and inside it each of the three verbs must
// be documented in its multi-id form (`refine <id-1> <id-2>`,
// `promote <id-1> <id-2>`, `dismiss <id-1> <id-2>`). Runtime behaviour of the
// grammar is PROSE-ONLY, UNENFORCED beyond this presence check (ADR-0087).
//
// stdlib-only, side-effect-free, loss-tolerant (missing file => violation).

import { readFileSync } from 'node:fs';
import path from 'node:path';

export const MODELING_SKILL_PATH = path.join('skills', 'modeling', 'SKILL.md');
export const MULTI_ID_HEADING_RE = /^##\s+Multi-id grammar\b/m;
export const MULTI_ID_VERBS = ['refine', 'promote', 'dismiss'];

/** Extract the body of the Multi-id grammar section (up to the next "## "), or null. */
function sectionBody(content) {
  const m = MULTI_ID_HEADING_RE.exec(content);
  if (!m) return null;
  const rest = content.slice(m.index + m[0].length);
  const next = rest.search(/^##\s/m);
  return next === -1 ? rest : rest.slice(0, next);
}

/**
 * @param {string} root  Absolute project root.
 * @returns {{file: string, reason: string}[]} empty when all three verbs are documented.
 */
export function findMultiIdGrammarViolations(root) {
  const relFile = MODELING_SKILL_PATH.split(path.sep).join('/');
  let content;
  try {
    content = readFileSync(path.join(root, MODELING_SKILL_PATH), 'utf8');
  } catch {
    return [{ file: relFile, reason: 'file is missing or unreadable' }];
  }
  const body = sectionBody(content);
  if (body === null) {
    return [{ file: relFile, reason: 'no "## Multi-id grammar" heading found' }];
  }
  const out = [];
  for (const verb of MULTI_ID_VERBS) {
    const re = new RegExp('`' + verb + '\\s+<id-1>\\s+<id-2>');
    if (!re.test(body)) {
      out.push({ file: relFile, reason: `multi-id form of "${verb}" (\`${verb} <id-1> <id-2> …\`) not documented in the Multi-id grammar section` });
    }
  }
  return out;
}
