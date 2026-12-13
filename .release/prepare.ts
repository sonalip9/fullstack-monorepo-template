// Run by semantic-release (@semantic-release/exec prepareCmd): moves every package to the new version.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setVersion } from './lib/lockstep.ts';
import { assertLockstep, ROOT } from './lib/root.ts';
import { manifestPaths } from './lib/workspace.ts';

const version = process.argv[2];
if (!version) throw new Error('Usage: node prepare.ts <version>');

for (const path of manifestPaths(ROOT)) {
  const file = join(ROOT, path);
  writeFileSync(file, setVersion(readFileSync(file, 'utf8'), version));
}
console.log(`Set ${manifestPaths(ROOT).length} packages to ${assertLockstep()}.`);
