/** The files GitHub's "Use this template" button copies although they only serve the template. */
export const templateOnlyRepo = (): Record<string, string> => ({
  '.gitattributes': [
    '.release export-ignore',
    '.gitattributes export-ignore',
    'CHANGELOG.md export-ignore',
    '.github/workflows/release.yml export-ignore',
    '.github/workflows/release-tooling.yml export-ignore',
    'docs/publishing.md export-ignore',
    '',
  ].join('\n'),
  '.github/workflows/release-tooling.yml': 'run: pnpm --dir .release test\n',
  '.github/workflows/release.yml': 'run: node .release/run.ts\n',
  '.release/lib/root.ts': 'export {};\n',
  '.release/package.json': '{"name":"release-tooling"}',
  'CHANGELOG.md':
    '## [0.8.0](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.7.0...v0.8.0)\n',
  'docs/publishing.md': 'npm create for @sonalip9/create-fullstack-monorepo\n',
});
