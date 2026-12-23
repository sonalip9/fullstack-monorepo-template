// Run by semantic-release (@semantic-release/exec prepareCmd): moves every package to the new
// version, then runs the checks on the result. A failure stops the release before anything is pushed.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setVersion } from './lib/lockstep.ts';
import { stampMigrations } from './lib/migrations.ts';
import { assertLockstep, ROOT } from './lib/root.ts';
import { verifyTree } from './lib/verify.ts';
import { manifestPaths } from './lib/workspace.ts';

const version = process.argv[2];
if (!version) throw new Error('Usage: node prepare.ts <version>');

for (const path of manifestPaths(ROOT)) {
  const file = join(ROOT, path);
  writeFileSync(file, setVersion(readFileSync(file, 'utf8'), version));
}
// Migrations written as 'unreleased' belong to this release.
const migrationsDir = join(ROOT, 'packages/cli/src/migrations');
for (const name of readdirSync(migrationsDir).filter(
  (n) => n.endsWith('.ts') && !n.endsWith('.test.ts'),
)) {
  const file = join(migrationsDir, name);
  const source = readFileSync(file, 'utf8');
  const stamped = stampMigrations(source, version);
  if (stamped !== source) writeFileSync(file, stamped);
}

console.log(`Set ${manifestPaths(ROOT).length} packages to ${assertLockstep()}.`);

verifyTree(
  (command, args, env) => void execFileSync(command, args, { cwd: ROOT, env, stdio: 'inherit' }),
  process.env,
);
