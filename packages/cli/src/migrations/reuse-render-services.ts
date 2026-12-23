import type { Migration } from '../domain/migration.ts';

/**
 * Rerunning the Render step created another Blueprint, which Render refuses to approve. The step
 * now counts as done when the services already exist. A file is edited only when every place in
 * it still matches the released code, so a file you changed is left alone.
 */
const DOMAIN = 'packages/cli/src/domain/infra.ts';
const STEPS = 'packages/cli/src/application/infra/steps.ts';

const FUNCTIONS = `
/** The \`name\` of each service in render.yaml. */
export function renderServiceNames(blueprint: string): string[] {
  return [...blueprint.matchAll(/^ {4}name:\\s*['"]?([\\w-]+)/gm)].map((match) => match[1] ?? '');
}

/**
 * Whether \`render services --output json\` lists every one of these services for
 * this repository. Render may add a four-character suffix to a name.
 */
export function hasRenderServices(
  json: string,
  names: readonly string[],
  repo: GithubRepo,
): boolean {
  let listed: unknown;
  try {
    listed = JSON.parse(json);
  } catch {
    return false;
  }
  if (!Array.isArray(listed) || names.length === 0) return false;
  const url = repoUrl(repo).toLowerCase();
  const ours = (listed as { service?: { name?: unknown; repo?: unknown } }[])
    .map((entry) => entry.service)
    .filter((service) => String(service?.repo).toLowerCase().replace(/\\.git$/, '') === url)
    .map((service) => String(service?.name));
  return names.every((name) =>
    ours.some((found) => found === name || found.replace(/-[a-z0-9]{4}$/, '') === name),
  );
}
`;

const HELPER = `/** Once the services exist, another Blueprint could not be approved under the same name. */
async function renderServicesExist(ctx: InfraContext): Promise<boolean> {
  const remote = await ctx.shell
    .run('git', ['remote', 'get-url', 'origin'], { capture: true })
    .catch(() => ({ code: 1, stdout: '' }));
  const repo = remote.code === 0 ? parseGithubRemote(remote.stdout) : undefined;
  if (!repo || !(await ctx.workspace.exists('render.yaml'))) return false;
  const listed = await ctx.shell.run('render', ['services', '--output', 'json'], { capture: true });
  if (listed.code !== 0) return false;
  return hasRenderServices(
    listed.stdout,
    renderServiceNames(await ctx.workspace.read('render.yaml')),
    repo,
  );
}

`;

const STEP_EDITS = [
  ['  hasRenderService,\n', '  hasRenderService,\n  hasRenderServices,\n'],
  ['  parseTerraformOutputs,\n', '  parseTerraformOutputs,\n  renderServiceNames,\n'],
  ['const doppler = (project: string', `${HELPER}const doppler = (project: string`],
  [
    `'render ea blueprints approve <id> --output json',
      ],
      persist: true,
`,
    `'render ea blueprints approve <id> --output json',
      ],
      persist: true,
      isDone: renderServicesExist,
`,
  ],
] as const;

export const reuseRenderServices: Migration = {
  id: 'reuse-render-services',
  version: 'unreleased',
  description: 'Skip the Render Blueprint step when its services already exist',
  async run({ workspace }) {
    if (!(await workspace.exists(DOMAIN)) || !(await workspace.exists(STEPS))) return;
    const domain = await workspace.read(DOMAIN);
    let steps = await workspace.read(STEPS);
    if (steps.includes('renderServicesExist')) return;
    if (!STEP_EDITS.every(([from]) => steps.includes(from))) return;
    for (const [from, to] of STEP_EDITS) steps = steps.replace(from, () => to);
    if (!domain.includes('function hasRenderServices'))
      await workspace.write(DOMAIN, domain + FUNCTIONS);
    await workspace.write(STEPS, steps);
  },
};
