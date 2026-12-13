import type { Workspace } from '../ports.ts';
import { compareVersions, parseVersion } from './version.ts';

/**
 * The `version` to write while the release that ships a migration is not known. The release job
 * replaces it with the real version (see .release/lib/migrations.ts). Until then the migration is
 * never planned.
 */
export const UNRELEASED = 'unreleased';

export interface MigrationContext {
  readonly workspace: Workspace;
  /** The package scope the repository uses now, such as "@acme". */
  readonly scope: string;
}

/**
 * One step that moves a repository made from the template to a newer release.
 * A migration must be safe to run on a repository that already has the change.
 */
export interface Migration {
  /** Unique and never reused. Recorded in the state file once applied. */
  readonly id: string;
  /** The template release that introduces the change, or UNRELEASED. */
  readonly version: string;
  readonly description: string;
  run(context: MigrationContext): Promise<void>;
}

export interface UpgradeRange {
  /** The version recorded in the state file. */
  readonly current: string;
  /** The version of the template the repository is moving to. */
  readonly target: string;
  readonly applied: readonly string[];
}

/** The migrations to run, oldest first: newer than `current`, up to `target`, not yet applied. */
export function planUpgrade(migrations: readonly Migration[], range: UpgradeRange): Migration[] {
  if (compareVersions(range.target, range.current) < 0) {
    throw new Error(`Cannot downgrade from ${range.current} to ${range.target}.`);
  }
  const ids = new Set<string>();
  for (const migration of migrations) {
    if (migration.version !== UNRELEASED) parseVersion(migration.version);
    if (ids.has(migration.id)) throw new Error(`Duplicate migration id "${migration.id}".`);
    ids.add(migration.id);
  }
  const applied = new Set(range.applied);
  return migrations
    .filter(
      (m) =>
        m.version !== UNRELEASED &&
        compareVersions(m.version, range.current) > 0 &&
        compareVersions(m.version, range.target) <= 0 &&
        !applied.has(m.id),
    )
    .sort((a, b) => compareVersions(a.version, b.version) || a.id.localeCompare(b.id));
}
