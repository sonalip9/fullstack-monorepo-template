import { fileURLToPath } from 'node:url';
import type { Options } from 'semantic-release';

/** Plugins are resolved from this folder, so the repository itself needs none of them. */
const plugin = (name: string) => fileURLToPath(import.meta.resolve(name));

const WORKSPACE_MANIFESTS = ['package.json', 'apps/*/package.json', 'packages/*/package.json'];
// Migrations whose release was 'unreleased' get the version of this release.
const MIGRATIONS = 'packages/cli/src/migrations/*.ts';

// semantic-release runs every `prepare` (changelog, bump, version, commit) before any `publish`
// (template snapshot, npm, GitHub), so the snapshot is taken from the release commit. Prepare
// steps run in plugin order, and `git` pushes: the exec step, which tests the bumped tree, must
// stay ahead of it.
const config: Options = {
  branches: ['main'],
  tagFormat: 'v${version}',
  plugins: [
    plugin('@semantic-release/commit-analyzer'),
    plugin('@semantic-release/release-notes-generator'),
    [plugin('@semantic-release/changelog'), { changelogFile: 'CHANGELOG.md' }],
    [
      plugin('@semantic-release/exec'),
      {
        prepareCmd: 'node .release/prepare.ts ${nextRelease.version}',
        publishCmd: 'node .release/bundle-template.ts',
      },
    ],
    [plugin('@semantic-release/npm'), { pkgRoot: '.release/package' }],
    [
      plugin('@semantic-release/git'),
      {
        assets: ['CHANGELOG.md', ...WORKSPACE_MANIFESTS, MIGRATIONS],
        message: 'chore(release): ${nextRelease.version}',
      },
    ],
    [
      plugin('@semantic-release/github'),
      { successComment: false, failComment: false, releasedLabels: false },
    ],
  ],
};

export default config;
