import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PACKAGE_NAME, publishManifest } from './publish-manifest.ts';

const input = { version: '0.8.0', node: '>=24.15.0', repository: 'me/tpl' };

test('names the package and sets its version', () => {
  const manifest = publishManifest(input);
  assert.equal(manifest.name, '@sonalip9/create-fullstack-monorepo');
  assert.equal(manifest.name, PACKAGE_NAME);
  assert.equal(manifest.version, '0.8.0');
});

test('runs as an ES module through a create-* bin', () => {
  const manifest = publishManifest(input);
  assert.equal(manifest.type, 'module');
  assert.deepEqual(manifest.bin, { 'create-fullstack-monorepo': 'dist/main.js' });
});

test('ships the compiled cli and the template, and nothing else', () => {
  assert.deepEqual(publishManifest(input).files, ['dist', 'template', 'README.md', 'LICENSE']);
});

test('is public with provenance, and points at the repository', () => {
  const manifest = publishManifest(input);
  assert.deepEqual(manifest.publishConfig, { access: 'public', provenance: true });
  assert.equal(manifest.repository.url, 'git+https://github.com/me/tpl.git');
  assert.equal(manifest.engines.node, '>=24.15.0');
});

test('has no dependencies, so npx stays fast', () => {
  assert.equal('dependencies' in publishManifest(input), false);
});

test('rejects a repository that is not owner/name', () => {
  assert.throws(() => publishManifest({ ...input, repository: 'nope' }), /owner\/name/);
});
