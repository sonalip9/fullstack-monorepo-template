import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findDrift, isReleaseVersion, setVersion } from './lockstep.ts';

test('setVersion changes only the version and keeps the file shape', () => {
  const before = '{\n  "name": "a",\n  "version": "0.7.0",\n  "private": true\n}\n';
  const after = setVersion(before, '0.8.0');
  assert.equal(after, '{\n  "name": "a",\n  "version": "0.8.0",\n  "private": true\n}\n');
});

test('setVersion refuses a manifest with no version', () => {
  assert.throws(() => setVersion('{"name":"a"}', '1.0.0'), /no "version"/);
});

test('setVersion refuses an invalid version', () => {
  assert.throws(() => setVersion('{"version":"1.0.0"}', 'v1'), /not a release version/);
});

test('isReleaseVersion accepts x.y.z only', () => {
  assert.equal(isReleaseVersion('1.2.3'), true);
  assert.equal(isReleaseVersion('1.2.3-beta.1'), false);
  assert.equal(isReleaseVersion('1.2'), false);
});

test('findDrift lists the manifests that differ from the root', () => {
  const manifests = [
    { path: 'package.json', version: '0.8.0' },
    { path: 'apps/api/package.json', version: '0.8.0' },
    { path: 'packages/ui/package.json', version: '0.7.0' },
  ];
  assert.deepEqual(findDrift(manifests), [{ path: 'packages/ui/package.json', version: '0.7.0' }]);
});

test('findDrift is empty when every package agrees', () => {
  assert.deepEqual(findDrift([{ path: 'package.json', version: '1.0.0' }]), []);
});
