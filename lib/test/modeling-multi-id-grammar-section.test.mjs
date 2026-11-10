// Presence lint for ADR-0087's multi-id grammar in skills/modeling/SKILL.md
// (agentic-workflow-mdzxh). Mirrors work-argument-grammar-section.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findMultiIdGrammarViolations } from '../modeling-multi-id-grammar-section.mjs';

function withSkill(content, fn) {
  const root = mkdtempSync(path.join(tmpdir(), 'aw-multiid-'));
  try {
    if (content !== null) {
      mkdirSync(path.join(root, 'skills', 'modeling'), { recursive: true });
      writeFileSync(path.join(root, 'skills', 'modeling', 'SKILL.md'), content);
    }
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const FULL =
  '# M\n\n## Multi-id grammar (ADR-0087)\n\n- `refine <id-1> <id-2> …`\n- `promote <id-1> <id-2> …`\n- `dismiss <id-1> <id-2> …`\n\n## Next\n';

test('a section documenting all three verbs is never flagged', () => {
  withSkill(FULL, (root) => assert.deepEqual(findMultiIdGrammarViolations(root), []));
});

for (const verb of ['refine', 'promote', 'dismiss']) {
  test(`a section missing the multi-id "${verb}" form is flagged`, () => {
    const content = FULL.split('\n').filter((l) => !l.includes('`' + verb + ' ')).join('\n');
    withSkill(content, (root) => {
      const v = findMultiIdGrammarViolations(root);
      assert.equal(v.length, 1);
      assert.match(v[0].reason, new RegExp(verb));
    });
  });
}

test('a verb mentioned only outside the section does not count', () => {
  const content =
    '# M\n\n`dismiss <id-1> <id-2>` here.\n\n## Multi-id grammar\n\n- `refine <id-1> <id-2>`\n- `promote <id-1> <id-2>`\n\n## Next\n';
  withSkill(content, (root) => {
    const v = findMultiIdGrammarViolations(root);
    assert.equal(v.length, 1);
    assert.match(v[0].reason, /dismiss/);
  });
});

test('a missing heading is flagged', () => {
  withSkill('# M\n\nnothing\n', (root) => assert.equal(findMultiIdGrammarViolations(root).length, 1));
});

test('a missing file is flagged, not thrown', () => {
  withSkill(null, (root) => assert.equal(findMultiIdGrammarViolations(root).length, 1));
});

test('the live skills/modeling/SKILL.md documents multi-id refine, promote and dismiss', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const v = findMultiIdGrammarViolations(path.resolve(here, '..', '..'));
  assert.deepEqual(v, [], v.map((x) => `${x.file}: ${x.reason}`).join('; '));
});
