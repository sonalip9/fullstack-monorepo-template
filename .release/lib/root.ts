import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDrift, type VersionedManifest } from './lockstep.ts';
import { manifestPaths } from './workspace.ts';

/** The repository root: the parent of .release. */
export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const PACKAGE_DIR = join(ROOT, '.release/package');

export function readManifests(root = ROOT): VersionedManifest[] {
  return manifestPaths(root).map((path) => ({
    path,
    version: (JSON.parse(readFileSync(join(root, path), 'utf8')) as { version: string }).version,
  }));
}

/** Throws if any package version differs from the root's. */
export function assertLockstep(root = ROOT): string {
  const manifests = readManifests(root);
  const drift = findDrift(manifests);
  if (drift.length > 0) {
    const lines = drift.map((m) => `  ${m.path}: ${m.version}`).join('\n');
    throw new Error(`Package versions must match the root (${manifests[0]?.version}):\n${lines}`);
  }
  return manifests[0]?.version ?? '';
}
