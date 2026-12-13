import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { manifestPaths, workspacePatterns } from './workspace.ts';

test('workspacePatterns reads the packages list', () => {
  const yaml = 'packages:\n  - \'apps/*\'\n  - "packages/*"\n\ncatalog:\n  react: 1\n';
  assert.deepEqual(workspacePatterns(yaml), ['apps/*', 'packages/*']);
});

test('manifestPaths finds the root and every workspace package.json, sorted', () => {
  const root = mkdtempSync(join(tmpdir(), 'ws-'));
  try {
    writeFileSync(join(root, 'package.json'), '{}');
    writeFileSync(join(root, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n  - 'packages/*'\n");
    for (const dir of ['apps/web', 'packages/ui', 'packages/types']) {
      mkdirSync(join(root, dir), { recursive: true });
      writeFileSync(join(root, dir, 'package.json'), '{}');
    }
    mkdirSync(join(root, 'apps/empty'), { recursive: true });
    assert.deepEqual(manifestPaths(root), [
      'package.json',
      'apps/web/package.json',
      'packages/types/package.json',
      'packages/ui/package.json',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
