import {
  hasRenderService,
  hasRenderServices,
  HOST_OF_SECRET_SCRIPT,
  INFRA_SECRETS,
  listRenderServices,
  neonHostProblems,
  neonUrlScript,
  parseBlueprintId,
  parseGithubRemote,
  parseTerraformOutputs,
  renderServiceNames,
  backendHcl,
  repoUrl,
  secretNamesIn,
  type EnvironmentName,
  type GithubRepo,
} from '../../domain/infra.ts';
import { exec, succeeds, type InfraContext, type Step } from './step.ts';

const BOOTSTRAP = 'infra/bootstrap';
const BACKEND_FILE = 'infra/envs/backend.hcl';

async function secretNames(
  ctx: InfraContext,
  project: string,
  config: string,
): Promise<Set<string>> {
  try {
    const result = await ctx.shell.run(
      'doppler',
      ['secrets', '--only-names', '--project', project, '--config', config],
      { capture: true },
    );
    return result.code === 0 ? secretNamesIn(result.stdout) : new Set();
  } catch {
    return new Set();
  }
}

async function githubRepo(ctx: InfraContext): Promise<GithubRepo> {
  // A fresh repository has no origin yet, so a failure here means "ask", not "stop".
  const remote = await ctx.shell
    .run('git', ['remote', 'get-url', 'origin'], { capture: true })
    .catch(() => ({ code: 1, stdout: '' }));
  const found = remote.code === 0 ? parseGithubRemote(remote.stdout) : undefined;
  if (found) return found;
  const answer = await ctx.prompter.ask('GitHub repository (owner/name)', '');
  const [owner, name] = answer.split('/');
  if (!owner || !name) throw new Error('Need a GitHub repository like owner/name.');
  return { owner, name };
}

/** Once the services exist, another Blueprint could not be approved under the same name. */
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

const doppler = (project: string, config: string) => ['--project', project, '--config', config];

function globalSteps(ctx: InfraContext): Step[] {
  const { app, infra } = ctx.projects;
  const tf = ctx.terraform;
  const steps: Step[] = [
    {
      id: 'doppler-login',
      title: 'Log in to Doppler',
      detail: 'Opens a browser to authorize the Doppler CLI on this machine.',
      commands: ['doppler login'],
      isDone: (c) => succeeds(c, 'doppler', ['me']),
      run: async (c) => void (await exec(c, 'doppler', ['login'])),
    },
    ...[app, infra].map((project): Step => ({
      id: `doppler-project:${project}`,
      title: `Create the Doppler project "${project}"`,
      detail: 'A new project comes with dev, stg and prd configs.',
      commands: [`doppler projects create ${project}`],
      isDone: (c) => succeeds(c, 'doppler', ['projects', 'get', project]),
      run: async (c) =>
        void (await exec(c, 'doppler', [
          'projects',
          'create',
          project,
          '--description',
          'Created by pnpm template infra',
        ])),
    })),
    ...INFRA_SECRETS.map((secret): Step => ({
      id: `secret:${secret.name}`,
      title: `Store ${secret.name} in Doppler (${infra}, dev)`,
      detail: `${secret.where}\nDoppler asks for the value itself, so it never passes through this tool.`,
      commands: [`doppler secrets set ${secret.name} --silent --project ${infra} --config dev`],
      ...(secret.optional ? { optional: true } : {}),
      isDone: async (c) => (await secretNames(c, infra, 'dev')).has(secret.name),
      run: async (c) =>
        void (await exec(c, 'doppler', [
          'secrets',
          'set',
          secret.name,
          '--silent',
          ...doppler(infra, 'dev'),
        ])),
    })),
    {
      id: 'doppler-setup',
      title: 'Link this repository to the Doppler projects',
      detail: 'Reads doppler.yaml so `doppler run` knows the project and config.',
      commands: ['pnpm secrets:setup'],
      persist: true,
      run: async (c) => void (await exec(c, 'pnpm', ['secrets:setup'])),
    },
    {
      id: 'tf-bootstrap',
      title: 'Create the Terraform state bucket (Cloudflare R2)',
      detail:
        'Runs once, with local state. Terraform shows its plan and asks you to type "yes". Keep the local terraform.tfstate it leaves in infra/bootstrap.',
      commands: [`doppler run -- ${tf} init`, `doppler run -- ${tf} apply`],
      // Not the state file: a failed apply leaves one behind. This is written after a good one.
      isDone: (c) => c.workspace.exists(BACKEND_FILE),
      persist: true,
      run: async (c) => {
        await exec(c, 'doppler', ['run', '--', tf, 'init'], { cwd: BOOTSTRAP });
        await exec(c, 'doppler', ['run', '--', tf, 'apply'], { cwd: BOOTSTRAP });
      },
    },
    {
      id: 'backend-config',
      title: 'Write infra/envs/backend.hcl from the bootstrap outputs',
      detail: 'The file is git-ignored and holds the bucket name and endpoint, no credentials.',
      commands: [`${tf} output -json (in ${BOOTSTRAP})`],
      isDone: (c) => c.workspace.exists(BACKEND_FILE),
      run: async (c) => {
        const out = parseTerraformOutputs(
          await exec(c, tf, ['output', '-json'], { capture: true, cwd: BOOTSTRAP }),
        );
        const bucket = out['state_bucket_name'];
        const endpoint = out['state_endpoint'];
        if (!bucket || !endpoint)
          throw new Error(
            'The bootstrap outputs state_bucket_name and state_endpoint are missing.',
          );
        await c.workspace.write(BACKEND_FILE, backendHcl(bucket, endpoint));
      },
    },
  ];
  return steps;
}

function environmentSteps(ctx: InfraContext, env: EnvironmentName): Step[] {
  const { app } = ctx.projects;
  const tf = ctx.terraform;
  const dir = `infra/envs/${env}`;
  const steps: Step[] = [
    {
      id: `tf-init:${env}`,
      title: `Initialise Terraform for ${env}`,
      detail: `Each environment keeps its own state under its own key, so ${env} cannot touch the others.`,
      commands: [`doppler run -- ${tf} init -backend-config=../backend.hcl (in ${dir})`],
      isDone: (c) => c.workspace.exists(`${dir}/.terraform`),
      run: async (c) =>
        void (await exec(
          c,
          'doppler',
          ['run', '--', tf, 'init', '-backend-config=../backend.hcl'],
          { cwd: dir },
        )),
    },
    {
      id: `tf-apply:${env}`,
      title: `Create the ${env} database (Neon project)`,
      detail: 'Terraform shows its plan and asks you to type "yes".',
      commands: [`doppler run -- ${tf} apply (in ${dir})`],
      persist: true,
      run: async (c) => void (await exec(c, 'doppler', ['run', '--', tf, 'apply'], { cwd: dir })),
    },
    {
      id: `neon-urls:${env}`,
      title: `Store the ${env} database URLs in Doppler (${app}, ${env})`,
      detail:
        'neonctl reads each connection string from Neon and pipes it straight into Doppler. Terraform never sees it and it is never printed.',
      commands: [
        `neonctl connection-string ... | doppler secrets set --silent DATABASE_URL / DIRECT_URL`,
      ],
      isDone: async (c) => {
        const names = await secretNames(c, app, env);
        return names.has('DATABASE_URL') && names.has('DIRECT_URL');
      },
      run: async (c) => {
        const id = (
          await exec(c, 'doppler', ['run', '--', tf, 'output', '-raw', 'neon_project_id'], {
            capture: true,
            cwd: dir,
          })
        ).trim();
        const neonctl = c.neonctl.join(' ');
        for (const [name, pooled] of [
          ['DATABASE_URL', true],
          ['DIRECT_URL', false],
        ] as const) {
          await exec(
            c,
            'bash',
            ['-c', neonUrlScript(pooled), 'bash', neonctl, id, name, app, env],
            { cwd: 'infra' },
          );
        }
        // Print only hosts, never a password, to catch swapped URLs.
        const host = (name: string) =>
          exec(c, 'bash', ['-c', HOST_OF_SECRET_SCRIPT, 'bash', name, app, env], { capture: true });
        const problems = neonHostProblems(
          (await host('DATABASE_URL')).trim(),
          (await host('DIRECT_URL')).trim(),
        );
        for (const problem of problems) c.logger.warn(problem);
      },
    },
  ];
  return steps;
}

function renderSteps(ctx: InfraContext, envs: readonly EnvironmentName[]): Step[] {
  const { app } = ctx.projects;
  const deployed = envs.filter(hasRenderService);
  if (deployed.length === 0) return [];
  return [
    {
      id: 'render-login',
      title: 'Log in to Render',
      commands: ['render login'],
      persist: true,
      run: async (c) => void (await exec(c, 'render', ['login'])),
    },
    {
      id: 'render-github-app',
      title: 'Give the Render GitHub app access to this repository (browser step)',
      detail: [
        'Without it Render can still build a public repository, but is never told about a push, so staging silently stops deploying.',
        '  1. Open https://github.com/apps/render/installations/new and choose the account that owns the repository.',
        '  2. Under Repository access, include this repository, then Save or Install.',
      ].join('\n'),
      persist: true,
      run: async (c) => {
        if (
          !(await c.prompter.confirm('Does the Render app have access to this repository?', false))
        ) {
          throw new Error(
            'Install it at https://github.com/apps/render/installations/new, then run `pnpm template infra` again.',
          );
        }
      },
    },
    {
      id: 'render-blueprint',
      title: 'Create the Render services from render.yaml',
      detail:
        'Creates the stg and prd services on the free plan. Their first deploy fails until the secrets sync in; that is expected. ',
      commands: [
        'render blueprints validate render.yaml',
        'render ea blueprints create --repo <url> --branch main --output json',
        'render ea blueprints plan <id>',
        'render ea blueprints approve <id> --output json',
      ],
      persist: true,
      isDone: renderServicesExist,
      run: async (c) => {
        await exec(c, 'render', ['blueprints', 'validate', 'render.yaml']);
        const url = await c.prompter.ask('Repository URL', repoUrl(await githubRepo(c)));
        const created = await exec(
          c,
          'render',
          ['ea', 'blueprints', 'create', '--repo', url, '--branch', 'main', '--output', 'json'],
          { capture: true },
        );
        let id = parseBlueprintId(created);
        if (!id) {
          // The output was captured, so show it before asking for the ID in it.
          c.logger.info(created);
          id = await c.prompter.ask('Blueprint ID (from the output above)', '');
        }
        if (!id) throw new Error('No Blueprint ID.');
        await exec(c, 'render', ['ea', 'blueprints', 'plan', id]);
        if (!(await c.prompter.confirm('Approve this plan?', false))) {
          throw new Error(
            `Plan not approved. Approve later with \`render ea blueprints approve ${id}\`.`,
          );
        }
        await exec(c, 'render', ['ea', 'blueprints', 'approve', id, '--output', 'json']);
      },
    },
    {
      id: 'doppler-render-sync',
      title: 'Connect Doppler to Render (dashboard step)',
      detail: [
        'Doppler has no CLI or API for this integration, so it is the one step you do by hand:',
        '  1. Render: Account settings > API Keys > create a key.',
        `  2. Doppler: open the "${app}" project > Integrations > Render. Paste the key, click Connect.`,
        `  3. For each config (${deployed.join(', ')}) pick the matching Render service and click Set Up Integration.`,
        '  4. Render: check that each service now lists DATABASE_URL under Environment.',
        'No free sync left? Copy the values by hand, once per config (macOS):',
        ...deployed.map(
          (env) =>
            `  doppler secrets download --project ${app} --config ${env} --no-file --format env-no-quotes | grep -E '^(DATABASE_URL|DIRECT_URL|CORS_ORIGIN)=' | pbcopy`,
        ),
        '  Paste with "Add from .env" on the service\'s Environment page, then clear the clipboard: pbcopy < /dev/null',
        '  Run this after the CORS_ORIGIN steps below if a config has no value yet, and again after any change in Doppler.',
      ].join('\n'),
      persist: true,
      run: async (c) => {
        if (!(await c.prompter.confirm('Does each Render service now list DATABASE_URL?', false))) {
          throw new Error('Connect Doppler to Render, then run `pnpm template infra` again.');
        }
      },
    },
    ...deployed.map((env): Step => ({
      id: `cors-origin:${env}`,
      title: `Set CORS_ORIGIN for ${env} (${app}, ${env})`,
      detail: "The web app's URL in this environment. The API allows exactly this origin.",
      commands: [`doppler secrets set CORS_ORIGIN=<url> --project ${app} --config ${env}`],
      isDone: async (c) => (await secretNames(c, app, env)).has('CORS_ORIGIN'),
      run: async (c) => {
        const url = (await c.prompter.ask(`Web app URL for ${env}`, '')).replace(/\/$/, '');
        if (!/^https?:\/\/\S+$/.test(url))
          throw new Error('Need a URL like https://app.example.com.');
        await exec(c, 'doppler', ['secrets', 'set', `CORS_ORIGIN=${url}`, ...doppler(app, env)]);
      },
    })),
    ...(deployed.includes('prd') ? [productionReleaseStep()] : []),
  ];
}

/** Sets up the GitHub environment that `release-production.yml` uses. See docs/releasing.md. */
function productionReleaseStep(): Step {
  return {
    id: 'github-production',
    title: 'Set up the GitHub "production" environment for releases',
    detail:
      'Creates the environment, stores RENDER_API_KEY as its secret (gh asks for the value itself) and RENDER_SERVICE_ID as its variable.',
    commands: [
      'gh api -X PUT repos/<repo>/environments/production',
      'gh secret set RENDER_API_KEY --env production --repo <repo>',
      'gh variable set RENDER_SERVICE_ID --env production --repo <repo> --body <srv-id>',
    ],
    persist: true,
    run: async (c) => {
      const repo = await githubRepo(c);
      const slug = `${repo.owner}/${repo.name}`;
      const listed = await exec(c, 'render', ['services', '--output', 'json'], { capture: true });
      const services = listRenderServices(listed, repo);
      if (services.length === 0) {
        throw new Error(
          `No Render service for ${slug} in the current workspace. Choose the right one with \`render workspace set\`, then run this again.`,
        );
      }
      c.logger.info(
        ['Services for this repository:', ...services.map((s) => `  ${s.id}  ${s.name}`)].join(
          '\n',
        ),
      );
      const production = services.filter((s) => s.name.includes('-prd-'));
      const serviceId = (
        await c.prompter.ask(
          'Production service ID (starts with srv-)',
          (production.length === 1 && production[0]?.id) || '',
        )
      ).trim();
      if (!services.some((s) => s.id === serviceId))
        throw new Error(`"${serviceId}" is not one of the services listed above.`);

      const reviewer = await c.prompter.confirm(
        'Require yourself as reviewer? (needs a public repository or a paid plan)',
        false,
      );
      const reviewerFlags = reviewer
        ? [
            '-F',
            'reviewers[][type]=User',
            '-F',
            `reviewers[][id]=${(await exec(c, 'gh', ['api', 'user', '--jq', '.id'], { capture: true })).trim()}`,
          ]
        : [];
      await exec(c, 'gh', [
        'api',
        '-X',
        'PUT',
        `repos/${slug}/environments/production`,
        ...reviewerFlags,
        '--silent',
      ]);
      await exec(c, 'gh', [
        'secret',
        'set',
        'RENDER_API_KEY',
        '--env',
        'production',
        '--repo',
        slug,
      ]);
      await exec(c, 'gh', [
        'variable',
        'set',
        'RENDER_SERVICE_ID',
        '--env',
        'production',
        '--repo',
        slug,
        '--body',
        serviceId,
      ]);
    },
  };
}

export function buildSteps(ctx: InfraContext, envs: readonly EnvironmentName[]): Step[] {
  return [
    ...globalSteps(ctx),
    ...envs.flatMap((env) => environmentSteps(ctx, env)),
    ...renderSteps(ctx, envs),
  ];
}
