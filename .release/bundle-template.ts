// Run by semantic-release (@semantic-release/exec publishCmd), after the release commit exists:
// snapshots the committed template into the package. `export-ignore` in .gitattributes keeps the
// release tooling and the changelog out of it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { PACKAGE_DIR, ROOT } from './lib/root.ts';

const template = join(PACKAGE_DIR, 'template');
rmSync(template, { recursive: true, force: true });
mkdirSync(template, { recursive: true });
// npm leaves .gitignore out of a tarball, so it ships as _gitignore. `init` restores the name.
const SNAPSHOT = [
  'set -o pipefail',
  'git archive --format=tar HEAD | tar -x -C "$1"',
  'find "$1" -name .gitignore -execdir mv .gitignore _gitignore \\;',
].join('\n');
execFileSync('bash', ['-c', SNAPSHOT, 'bash', template], { cwd: ROOT, stdio: 'inherit' });

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as { version: string };
const packageVersion = read(join(PACKAGE_DIR, 'package.json')).version;
const templateVersion = read(join(template, 'packages/cli/package.json')).version;
if (packageVersion !== templateVersion) {
  throw new Error(
    `The package is ${packageVersion} but its template is ${templateVersion}. Refusing to publish.`,
  );
}
if (!existsSync(join(template, '_gitignore')))
  throw new Error('The template has no _gitignore. Refusing to publish.');
for (const leaked of ['.release', 'CHANGELOG.md', '.gitattributes']) {
  if (existsSync(join(template, leaked)))
    throw new Error(`${leaked} leaked into the template. Check .gitattributes.`);
}
console.log(`Bundled the template at ${templateVersion}.`);
