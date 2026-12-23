import assert from 'node:assert/strict';
import { delimiter } from 'node:path';
import { test } from 'node:test';
import { verifyTree, type Run } from './verify.ts';

const record = () => {
  const calls: { command: string; args: readonly string[]; env: NodeJS.ProcessEnv }[] = [];
  const run: Run = (command, args, env) => void calls.push({ command, args, env });
  return { calls, run };
};

test('runs the repository checks', () => {
  const { calls, run } = record();
  verifyTree(run, {});
  assert.deepEqual(
    calls.map((c) => [c.command, ...c.args]),
    [['pnpm', 'check']],
  );
});

test('a failing check fails the release', () => {
  const run: Run = () => {
    throw new Error('a test failed');
  };
  assert.throws(() => verifyTree(run, {}), /a test failed/);
});

test('keeps the publishing credentials away from the checks', () => {
  const { calls, run } = record();
  verifyTree(run, {
    CI: 'true',
    DATABASE_URL: 'db',
    GITHUB_TOKEN: 'x',
    GH_TOKEN: 'x',
    NPM_TOKEN: 'x',
    NODE_AUTH_TOKEN: 'x',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'x',
    ACTIONS_ID_TOKEN_REQUEST_URL: 'x',
    ACTIONS_RUNTIME_TOKEN: 'x',
  });
  assert.deepEqual(calls[0]?.env, { CI: 'true', DATABASE_URL: 'db' });
});

test('puts the template’s Node first on the PATH when the release runs on another one', () => {
  const { calls, run } = record();
  verifyTree(run, { PATH: '/node26', TEMPLATE_NODE_DIR: '/node24' });
  assert.equal(calls[0]?.env['PATH'], `/node24${delimiter}/node26`);
});
