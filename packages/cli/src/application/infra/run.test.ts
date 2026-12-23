import { describe, expect, it } from 'vitest';
import { fakeDependencies } from '../../testing/fakes.ts';
import { infra, type InfraOptions } from './run.ts';

const DOPPLER_YAML = `setup:
  - project: app
    config: dev
    path: ./
  - project: app-infra
    config: dev
    path: infra
`;

const repo = (extra: Record<string, string> = {}) => ({
  'doppler.yaml': DOPPLER_YAML,
  'packages/config/package.json': '{"name":"@acme/config"}',
  ...extra,
});

const options = (overrides: Partial<InfraOptions> = {}): InfraOptions => ({
  envs: ['dev'],
  templateVersion: '0.7.0',
  interactive: true,
  ...overrides,
});

const state = (files: Map<string, string>) => JSON.parse(files.get('.template.json') ?? '{}');

describe('infra', () => {
  it('refuses without a terminal', async () => {
    const { dependencies, logger } = fakeDependencies(repo());
    expect(await infra(dependencies, options({ interactive: false }))).toBe(1);
    expect(logger.text).toContain('needs a terminal');
  });

  it('names the tools that are missing', async () => {
    const { dependencies, logger, shell } = fakeDependencies(repo());
    shell.results.set('doppler --version', { code: 127, stdout: '' });
    shell.results.set('terraform --version', { code: 127, stdout: '' });
    shell.results.set('tofu --version', { code: 127, stdout: '' });
    expect(await infra(dependencies, options())).toBe(1);
    expect(logger.text).toContain('doppler, terraform (or tofu)');
  });

  it('walks a new dev environment from login to database URLs', async () => {
    const { dependencies, shell, workspace, logger } = fakeDependencies(repo());
    shell.results.set('doppler me', { code: 1, stdout: '' });
    shell.results.set('doppler projects get app', { code: 1, stdout: '' });
    shell.results.set('doppler projects get app-infra', { code: 1, stdout: '' });
    shell.patterns.push([/^doppler secrets --only-names/, { code: 0, stdout: '' }]);
    shell.results.set('terraform output -json', {
      code: 0,
      stdout: JSON.stringify({
        state_bucket_name: { value: 'tf-state' },
        state_endpoint: { value: 'https://acct.r2.cloudflarestorage.com' },
      }),
    });
    shell.results.set('doppler run -- terraform output -raw neon_project_id', {
      code: 0,
      stdout: 'proj-1\n',
    });
    shell.patterns.push([
      /^bash -c doppler secrets get/,
      { code: 0, stdout: 'ep-1.x.neon.tech\n' },
    ]);

    expect(await infra(dependencies, options())).toBe(0);

    expect(shell.calls).toEqual(
      expect.arrayContaining([
        'doppler login',
        'doppler projects create app --description Created by pnpm template infra',
        'doppler secrets set CLOUDFLARE_API_TOKEN --silent --project app-infra --config dev',
        'pnpm secrets:setup',
        'doppler run -- terraform init @infra/bootstrap',
        'doppler run -- terraform apply @infra/bootstrap',
        'doppler run -- terraform init -backend-config=../backend.hcl @infra/envs/dev',
        'doppler run -- terraform apply @infra/envs/dev',
      ]),
    );
    expect(workspace.files.get('infra/envs/backend.hcl')).toContain('bucket = "tf-state"');
    expect(state(workspace.files).infraDone).toEqual(
      expect.arrayContaining(['doppler-setup', 'tf-apply:dev', 'secret:TF_VAR_NEON_ORG_ID']),
    );
    // The pooled host check warns: both hosts above lack -pooler.
    expect(logger.text).toContain('warn: DATABASE_URL should use the pooled host');
    expect(logger.text).not.toMatch(/postgres(ql)?:\/\//);
  });

  it('pipes connection strings through bash without passing them as arguments', async () => {
    const { dependencies, shell } = fakeDependencies(repo());
    shell.results.set('doppler me', { code: 1, stdout: '' });
    shell.patterns.push([/^doppler secrets --only-names/, { code: 0, stdout: '' }]);
    shell.results.set('terraform output -json', {
      code: 0,
      stdout: '{"state_bucket_name":{"value":"b"},"state_endpoint":{"value":"https://a.b"}}',
    });
    shell.results.set('doppler run -- terraform output -raw neon_project_id', {
      code: 0,
      stdout: 'p1\n',
    });
    shell.patterns.push([/^bash -c doppler secrets get/, { code: 0, stdout: 'ep-1-pooler.x\n' }]);
    await infra(dependencies, options());
    const piped = shell.calls.filter((call) => call.includes('connection-string'));
    expect(piped).toHaveLength(2);
    expect(piped[0]).toMatch(/--pooled/);
    expect(piped[0]).toMatch(/bash neonctl p1 DATABASE_URL app dev @infra$/);
    expect(piped[1]).toMatch(/bash neonctl p1 DIRECT_URL app dev @infra$/);
  });

  it('skips what is already done and runs nothing', async () => {
    const files = repo({
      'infra/bootstrap/terraform.tfstate': '{}',
      'infra/envs/backend.hcl': 'x',
      'infra/envs/dev/.terraform': '',
      '.template.json': JSON.stringify({
        version: '0.7.0',
        scope: '@acme',
        applied: [],
        infraDone: ['doppler-setup', 'tf-apply:dev'],
      }),
    });
    const { dependencies, shell, logger } = fakeDependencies(files);
    shell.patterns.push([
      /^doppler secrets --only-names/,
      {
        code: 0,
        stdout:
          'CLOUDFLARE_API_TOKEN TF_VAR_CLOUDFLARE_ACCOUNT_ID AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY NEON_API_KEY TF_VAR_NEON_ORG_ID DATABASE_URL DIRECT_URL',
      },
    ]);

    expect(await infra(dependencies, options())).toBe(0);

    expect(logger.text).toContain('Infrastructure is ready');
    expect(logger.text).not.toContain('Run this step');
    expect(
      shell.calls.filter((call) => !call.includes('--version') && !call.includes('--only-names')),
    ).toEqual(['doppler me', 'doppler projects get app', 'doppler projects get app-infra']);
  });

  it('stops without error when the person declines a step, and says how to resume', async () => {
    const { dependencies, shell, logger } = fakeDependencies(repo(), [], [false]);
    shell.results.set('doppler me', { code: 1, stdout: '' });
    expect(await infra(dependencies, options())).toBe(0);
    expect(logger.text).toContain('Run `pnpm template infra` again');
    expect(shell.calls).not.toContain('doppler login');
  });

  it('remembers an optional step that was skipped', async () => {
    const all = [
      'CLOUDFLARE_API_TOKEN',
      'TF_VAR_CLOUDFLARE_ACCOUNT_ID',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
      'NEON_API_KEY',
    ];
    const { dependencies, shell, workspace } = fakeDependencies(
      repo({ 'infra/bootstrap/terraform.tfstate': '{}', 'infra/envs/backend.hcl': 'x' }),
      [],
      [false],
    );
    shell.patterns.push([/^doppler secrets --only-names/, { code: 0, stdout: all.join(' ') }]);
    await infra(dependencies, options());
    expect(state(workspace.files).infraDone).toContain('secret:TF_VAR_NEON_ORG_ID');
    expect(shell.calls).not.toContain(
      'doppler secrets set TF_VAR_NEON_ORG_ID --silent --project app-infra --config dev',
    );
  });

  it('reports a failing command and keeps earlier progress', async () => {
    const { dependencies, shell, logger } = fakeDependencies(repo());
    shell.results.set('doppler me', { code: 1, stdout: '' });
    shell.results.set('doppler login', { code: 1, stdout: '' });
    expect(await infra(dependencies, options())).toBe(1);
    expect(logger.text).toContain('`doppler login` exited with code 1');
  });
});

describe('infra for a deployed environment', () => {
  const done = () => {
    const names =
      'CLOUDFLARE_API_TOKEN TF_VAR_CLOUDFLARE_ACCOUNT_ID AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY NEON_API_KEY TF_VAR_NEON_ORG_ID DATABASE_URL DIRECT_URL CORS_ORIGIN';
    return {
      files: repo({
        'infra/bootstrap/terraform.tfstate': '{}',
        'infra/envs/backend.hcl': 'x',
        'infra/envs/stg/.terraform': '',
        '.template.json': JSON.stringify({
          version: '0.7.0',
          scope: '@acme',
          applied: [],
          infraDone: ['doppler-setup', 'tf-apply:stg', 'render-github-app'],
        }),
      }),
      names,
    };
  };

  const setup = (confirmations: boolean[]) => {
    const { files, names } = done();
    const fakes = fakeDependencies(files, ['https://github.com/me/r'], confirmations);
    fakes.shell.patterns.push([/^doppler secrets --only-names/, { code: 0, stdout: names }]);
    fakes.shell.results.set('git remote get-url origin', {
      code: 0,
      stdout: 'git@github.com:me/r.git\n',
    });
    fakes.shell.results.set(
      'render ea blueprints create --repo https://github.com/me/r --branch main --output json',
      {
        code: 0,
        stdout: '{"data":{"blueprint":{"id":"bp-1"}}}',
      },
    );
    return fakes;
  };

  it('creates and approves the Render blueprint after the plan is confirmed', async () => {
    // login run, blueprint run, approve plan, doppler sync run, sync confirmed
    const { dependencies, shell, workspace } = setup([true, true, true, true, true]);
    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(0);
    expect(shell.calls).toEqual(
      expect.arrayContaining([
        'render login',
        'render blueprints validate render.yaml',
        'render ea blueprints plan bp-1',
        'render ea blueprints approve bp-1 --output json',
      ]),
    );
    expect(state(workspace.files).infraDone).toEqual(
      expect.arrayContaining(['render-login', 'render-blueprint', 'doppler-render-sync']),
    );
  });

  it('does not create a second Blueprint when the services already exist', async () => {
    const { dependencies, shell, workspace, logger } = setup([true, true, true, true, true]);
    workspace.files.set('render.yaml', 'services:\n  - type: web\n    name: app-stg-api\n');
    shell.results.set('render services --output json', {
      code: 0,
      stdout: '[{"service":{"name":"app-stg-api-yk87","repo":"https://github.com/me/r"}}]',
    });

    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(0);

    expect(shell.calls.some((call) => call.includes('blueprints'))).toBe(false);
    expect(logger.text).toContain('done  [');
    expect(logger.text).toContain('Create the Render services from render.yaml');
  });

  it('asks for the repository when there is no origin remote', async () => {
    const { dependencies, shell } = setup([true, true, true, true, true]);
    shell.results.set('git remote get-url origin', { code: 2, stdout: '' });
    shell.results.set(
      'render ea blueprints create --repo https://github.com/you/new --branch main --output json',
      { code: 0, stdout: '{"id":"bp-2"}' },
    );
    // The first answer feeds "GitHub repository", the second "Repository URL".
    const answers = ['you/new', 'https://github.com/you/new'];
    dependencies.prompter.ask = (_question, fallback) =>
      Promise.resolve(answers.shift() ?? fallback);
    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(0);
    expect(shell.calls).toContain('render ea blueprints plan bp-2');
  });

  it('shows the output when it holds no Blueprint ID, so the person can copy it', async () => {
    const { dependencies, shell, logger } = setup([true, true, true, true, true]);
    shell.results.set(
      'render ea blueprints create --repo https://github.com/me/r --branch main --output json',
      { code: 0, stdout: '{"unexpected":"exs-shown"}' },
    );
    await infra(dependencies, options({ envs: ['stg'] }));
    expect(logger.text).toContain('exs-shown');
  });

  it('does not approve a plan the person rejects, and does not remember the step', async () => {
    const { dependencies, shell, workspace, logger } = setup([true, true, false]);
    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(1);
    expect(logger.text).toContain('Plan not approved');
    expect(shell.calls.some((call) => call.includes('approve'))).toBe(false);
    expect(state(workspace.files).infraDone).not.toContain('render-blueprint');
  });
});

describe('infra after a failed bootstrap', () => {
  it('applies again, although a state file was left behind', async () => {
    const { dependencies, shell } = fakeDependencies(
      repo({ 'infra/bootstrap/terraform.tfstate': '{}' }),
    );
    shell.patterns.push([/^doppler secrets --only-names/, { code: 0, stdout: '' }]);

    await infra(dependencies, options());

    expect(shell.calls).toContain('doppler run -- terraform apply @infra/bootstrap');
  });
});

describe('the production release step', () => {
  const services = JSON.stringify(
    ['stg', 'prd'].map((env) => ({
      service: { id: `srv-${env}1`, name: `app-${env}-api`, repo: 'https://github.com/me/r' },
    })),
  );

  const release = (answers: string[] = [], listed = services) => {
    const fakes = fakeDependencies(
      repo({
        'infra/bootstrap/terraform.tfstate': '{}',
        'infra/envs/backend.hcl': 'x',
        'infra/envs/prd/.terraform': '',
        '.template.json': JSON.stringify({
          version: '0.8.4',
          scope: '@acme',
          applied: [],
          infraDone: [
            'doppler-setup',
            'tf-apply:prd',
            'render-login',
            'render-github-app',
            'render-blueprint',
            'doppler-render-sync',
          ],
        }),
      }),
      answers,
    );
    fakes.shell.patterns.push([
      /^doppler secrets --only-names/,
      {
        code: 0,
        stdout:
          'CLOUDFLARE_API_TOKEN TF_VAR_CLOUDFLARE_ACCOUNT_ID AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY NEON_API_KEY TF_VAR_NEON_ORG_ID DATABASE_URL DIRECT_URL CORS_ORIGIN',
      },
    ]);
    fakes.shell.results.set('git remote get-url origin', {
      code: 0,
      stdout: 'git@github.com:me/r.git\n',
    });
    fakes.shell.results.set('render services --output json', { code: 0, stdout: listed });
    return fakes;
  };

  const stored = (calls: string[]) =>
    calls.find((call) => call.startsWith('gh variable set RENDER_SERVICE_ID'));

  it('offers the production service as the answer', async () => {
    const { dependencies, shell, logger } = release();
    expect(await infra(dependencies, options({ envs: ['prd'] }))).toBe(0);
    expect(stored(shell.calls)).toContain('--body srv-prd1');
    expect(logger.text).toContain('srv-prd1  app-prd-api');
  });

  it('refuses an ID that no service of this repository has', async () => {
    const { dependencies, shell, logger } = release(['srv-prd']);
    expect(await infra(dependencies, options({ envs: ['prd'] }))).toBe(1);
    expect(logger.text).toContain('"srv-prd" is not one of the services');
    expect(stored(shell.calls)).toBeUndefined();
  });

  it('says to check the workspace when the repository has no service', async () => {
    const { dependencies, logger } = release([], '[]');
    expect(await infra(dependencies, options({ envs: ['prd'] }))).toBe(1);
    expect(logger.text).toContain('render workspace set');
  });
});

describe('the Doppler to Render step', () => {
  it('is not recorded as done when the person only presses Enter', async () => {
    const { dependencies, workspace, logger } = fakeDependencies(
      repo({
        'infra/bootstrap/terraform.tfstate': '{}',
        'infra/envs/backend.hcl': 'x',
        'infra/envs/stg/.terraform': '',
        '.template.json': JSON.stringify({
          version: '0.8.4',
          scope: '@acme',
          applied: [],
          infraDone: [
            'doppler-setup',
            'tf-apply:stg',
            'render-login',
            'render-github-app',
            'render-blueprint',
          ],
        }),
      }),
    );
    dependencies.shell.run = (command, args) =>
      Promise.resolve({
        code: 0,
        stdout: [command, ...args].join(' ').includes('--only-names')
          ? 'CLOUDFLARE_API_TOKEN TF_VAR_CLOUDFLARE_ACCOUNT_ID AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY NEON_API_KEY TF_VAR_NEON_ORG_ID DATABASE_URL DIRECT_URL'
          : '1.0.0',
      });

    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(1);

    expect(logger.text).toContain('Connect Doppler to Render');
    expect(state(workspace.files).infraDone).not.toContain('doppler-render-sync');
  });
});

describe('the Render GitHub app step', () => {
  const start = (confirmations: boolean[]) => {
    const fakes = fakeDependencies(
      repo({
        'infra/bootstrap/terraform.tfstate': '{}',
        'infra/envs/backend.hcl': 'x',
        'infra/envs/stg/.terraform': '',
        '.template.json': JSON.stringify({
          version: '0.8.4',
          scope: '@acme',
          applied: [],
          infraDone: ['doppler-setup', 'tf-apply:stg', 'render-login'],
        }),
      }),
      [],
      confirmations,
    );
    fakes.shell.patterns.push([
      /^doppler secrets --only-names/,
      {
        code: 0,
        stdout:
          'CLOUDFLARE_API_TOKEN TF_VAR_CLOUDFLARE_ACCOUNT_ID AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY NEON_API_KEY TF_VAR_NEON_ORG_ID DATABASE_URL DIRECT_URL CORS_ORIGIN',
      },
    ]);
    return fakes;
  };

  it('stops before the Blueprint when the person only presses Enter', async () => {
    const { dependencies, shell, logger, workspace } = start([]);

    expect(await infra(dependencies, options({ envs: ['stg'] }))).toBe(1);

    expect(logger.text).toContain('github.com/apps/render/installations/new');
    expect(shell.calls.some((call) => call.includes('blueprints'))).toBe(false);
    expect(state(workspace.files).infraDone).not.toContain('render-github-app');
  });

  it('is remembered once confirmed', async () => {
    // run the step, installed, then decline the Blueprint step
    const { dependencies, workspace } = start([true, true, false]);
    await infra(dependencies, options({ envs: ['stg'] }));
    expect(state(workspace.files).infraDone).toContain('render-github-app');
  });
});
