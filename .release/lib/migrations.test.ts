import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stampMigrations } from './migrations.ts';

const source = `export const m = {
  id: 'x',
  version: 'unreleased',
  description: 'd',
};
export const n = { id: 'y', version: "unreleased" };
export const old = { id: 'z', version: '0.7.0' };
`;

test('stampMigrations replaces every unreleased version with the release', () => {
  const stamped = stampMigrations(source, '0.9.0');
  assert.match(stamped, /version: '0\.9\.0',\n {2}description/);
  assert.match(stamped, /\{ id: 'y', version: '0\.9\.0' \}/);
});

test('stampMigrations leaves released migrations alone', () => {
  assert.match(stampMigrations(source, '0.9.0'), /id: 'z', version: '0\.7\.0'/);
  assert.equal(stampMigrations('const a = 1;\n', '0.9.0'), 'const a = 1;\n');
});

test('stampMigrations refuses a version that is not a release', () => {
  assert.throws(() => stampMigrations(source, 'next'), /not a release version/);
});
