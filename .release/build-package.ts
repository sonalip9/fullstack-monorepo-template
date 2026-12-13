// Builds .release/package: the compiled cli and its package.json. The template is added later
// by bundle-template.ts, from the release commit, so it carries the new version.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseGithubRemote } from '../packages/cli/src/domain/infra.ts';
import { publishManifest } from './lib/publish-manifest.ts';
import { assertLockstep, PACKAGE_DIR, ROOT } from './lib/root.ts';

const version = assertLockstep();
const { engines } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  engines: { node: string };
};

function repository(): string {
  const fromCi = process.env['GITHUB_REPOSITORY'];
  if (fromCi) return fromCi;
  const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const parsed = parseGithubRemote(remote);
  if (!parsed)
    throw new Error('Cannot read owner/name from the origin remote. Set GITHUB_REPOSITORY.');
  return `${parsed.owner}/${parsed.name}`;
}

rmSync(PACKAGE_DIR, { recursive: true, force: true });
mkdirSync(PACKAGE_DIR, { recursive: true });

// Compile with the repository's own TypeScript: npm refuses to run .ts files from node_modules.
execFileSync(
  'pnpm',
  ['--dir', 'packages/cli', 'exec', 'tsc', '-p', '../../.release/tsconfig.cli.json'],
  {
    cwd: ROOT,
    stdio: 'inherit',
  },
);

const manifest = publishManifest({ version, node: engines.node, repository: repository() });
writeFileSync(join(PACKAGE_DIR, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
copyFileSync(join(ROOT, 'LICENSE'), join(PACKAGE_DIR, 'LICENSE'));
writeFileSync(
  join(PACKAGE_DIR, 'README.md'),
  [
    '# @sonalip9/create-fullstack-monorepo',
    '',
    'Creates a fullstack TypeScript monorepo (pnpm, Turborepo, NestJS, Next.js, Expo, Tamagui) with its own git history, then sets it up.',
    '',
    '```bash',
    'npm create @sonalip9/fullstack-monorepo my-app',
    '```',
    '',
    `Each version of this package contains exactly the template of the same version. Needs Node ${engines.node.replace('>=', '')} or newer and pnpm.`,
    '',
    `Source, docs and decisions: https://github.com/${repository()}`,
    '',
  ].join('\n'),
);
console.log(`Built ${PACKAGE_DIR} at ${version}.`);
