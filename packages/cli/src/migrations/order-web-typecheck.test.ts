import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { migrations } from './index.ts';
import { orderWebTypecheck } from './order-web-typecheck.ts';

const run = async (files: Record<string, string>) => {
  const workspace = new MemoryWorkspace(files);
  await orderWebTypecheck.run({ workspace, scope: '@acme' });
  return Object.fromEntries(workspace.files);
};

describe('order-web-typecheck', () => {
  it('is listed', () => expect(migrations).toContain(orderWebTypecheck));

  it('adds the task order to the web app', async () => {
    const files = await run({ 'apps/web/package.json': '{}' });
    expect(files['apps/web/turbo.jsonc']).toContain(
      '"dependsOn": ["^build", "db:generate", "build"]',
    );
  });

  it('keeps your own configuration under either name', async () => {
    for (const name of ['turbo.json', 'turbo.jsonc']) {
      const own = { 'apps/web/package.json': '{}', [`apps/web/${name}`]: 'mine' };
      expect(await run(own)).toEqual(own);
    }
  });

  it('skips a repository without the web app', async () => {
    expect(await run({})).toEqual({});
  });
});
