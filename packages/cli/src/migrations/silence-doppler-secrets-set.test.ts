import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { migrations } from './index.ts';
import { silenceDopplerSecretsSet } from './silence-doppler-secrets-set.ts';

const DOMAIN = 'packages/cli/src/domain/infra.ts';
const STEPS = 'packages/cli/src/application/infra/steps.ts';

// The lines as released in 0.8.3.
const before = {
  [DOMAIN]: String.raw`      ' | tr -d | doppler secrets set "$3" --project "$4" --config "$5"',`,
  [STEPS]: [
    'commands: [`doppler secrets set ${secret.name} --project ${infra} --config dev`],',
    "void (await exec(c, 'doppler', ['secrets', 'set', secret.name, ...doppler(infra, 'dev')])),",
  ].join('\n'),
  'README.md': 'doppler secrets set --project acme --config dev \\\n',
  'infra/README.md':
    'pbpaste | doppler secrets set NEON_API_KEY --project acme-infra --config dev\n',
};

const run = (workspace: MemoryWorkspace) =>
  silenceDopplerSecretsSet.run({ workspace, scope: '@acme' });

describe('silence-doppler-secrets-set', () => {
  it('is listed', () => expect(migrations).toContain(silenceDopplerSecretsSet));

  it('silences the code and the documented commands', async () => {
    const workspace = new MemoryWorkspace(before);

    await run(workspace);

    expect(workspace.files.get(DOMAIN)).toContain('doppler secrets set "$3" --silent --project');
    expect(workspace.files.get(STEPS)).toContain('set ${secret.name} --silent --project');
    expect(workspace.files.get(STEPS)).toContain("'set', secret.name, '--silent',");
    expect(workspace.files.get('README.md')).toContain('set --silent --project acme');
    expect(workspace.files.get('infra/README.md')).toContain('set --silent NEON_API_KEY');
  });

  it('changes nothing on a second run', async () => {
    const workspace = new MemoryWorkspace(before);
    await run(workspace);
    const once = Object.fromEntries(workspace.files);
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual(once);
  });

  it('leaves a repository without the files alone', async () => {
    const workspace = new MemoryWorkspace({});
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual({});
  });
});
