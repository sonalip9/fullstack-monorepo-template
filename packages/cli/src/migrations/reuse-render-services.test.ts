import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { migrations } from './index.ts';
import { reuseRenderServices } from './reuse-render-services.ts';

const DOMAIN = 'packages/cli/src/domain/infra.ts';
const STEPS = 'packages/cli/src/application/infra/steps.ts';

// The lines as released in 0.8.4.
const before = {
  [DOMAIN]: 'export const released = true;\n',
  [STEPS]: [
    'import {',
    '  hasRenderService,',
    '  parseTerraformOutputs,',
    "} from '../../domain/infra.ts';",
    'const doppler = (project: string, config: string) => [];',
    "        'render ea blueprints approve <id> --output json',",
    '      ],',
    '      persist: true,',
    '',
  ].join('\n'),
};

const run = (workspace: MemoryWorkspace) => reuseRenderServices.run({ workspace, scope: '@acme' });

describe('reuse-render-services', () => {
  it('is listed', () => expect(migrations).toContain(reuseRenderServices));

  it('adds the check to the step', async () => {
    const workspace = new MemoryWorkspace(before);

    await run(workspace);

    expect(workspace.files.get(DOMAIN)).toContain('export function hasRenderServices(');
    expect(workspace.files.get(STEPS)).toContain('async function renderServicesExist(');
    expect(workspace.files.get(STEPS)).toContain('isDone: renderServicesExist,');
    expect(workspace.files.get(STEPS)).toContain('  renderServiceNames,');
  });

  it('changes nothing on a second run', async () => {
    const workspace = new MemoryWorkspace(before);
    await run(workspace);
    const once = Object.fromEntries(workspace.files);
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual(once);
  });

  it('leaves both files alone when you changed the step', async () => {
    const own = { ...before, [STEPS]: 'export const mine = true;\n' };
    const workspace = new MemoryWorkspace(own);
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual(own);
  });
});
