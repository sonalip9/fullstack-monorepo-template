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
    expect(files['apps/web/turbo.json']).toContain(
      '"dependsOn": ["^build", "db:generate", "build"]',
    );
  });

  it('keeps your own turbo.json, and skips a repository without the web app', async () => {
    const own = { 'apps/web/package.json': '{}', 'apps/web/turbo.json': 'mine' };
    expect(await run(own)).toEqual(own);
    expect(await run({})).toEqual({});
  });
});
