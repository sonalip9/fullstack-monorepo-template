export const PACKAGE_NAME = '@sonalip9/create-fullstack-monorepo';

export interface PublishInput {
  readonly version: string;
  /** The `engines.node` range of the template, such as ">=24.15.0". */
  readonly node: string;
  /** "owner/name" of the GitHub repository. npm provenance checks it against the build. */
  readonly repository: string;
}

/** The package.json of the published package. The repository's own packages stay private. */
export function publishManifest({ version, node, repository }: PublishInput) {
  if (!/^[^/\s]+\/[^/\s]+$/.test(repository)) throw new Error(`"${repository}" is not owner/name.`);
  return {
    name: PACKAGE_NAME,
    version,
    description:
      'Create a fullstack TypeScript monorepo: pnpm, Turborepo, NestJS, Next.js, Expo and Tamagui.',
    keywords: ['template', 'monorepo', 'create', 'nestjs', 'nextjs', 'expo', 'turborepo'],
    license: 'MIT',
    type: 'module' as const,
    bin: { 'create-fullstack-monorepo': 'dist/main.js' },
    files: ['dist', 'template', 'README.md', 'LICENSE'],
    engines: { node },
    repository: { type: 'git', url: `git+https://github.com/${repository}.git` },
    publishConfig: { access: 'public', provenance: true },
  };
}
