import { isReleaseVersion } from './lockstep.ts';

/**
 * A migration is written with `version: 'unreleased'` because nobody knows the release number
 * before the release job computes it. This turns each one into the version being released.
 */
export function stampMigrations(source: string, version: string): string {
  if (!isReleaseVersion(version))
    throw new Error(`"${version}" is not a release version like 1.2.3.`);
  return source.replace(/\bversion:\s*(['"])unreleased\1/g, `version: '${version}'`);
}
