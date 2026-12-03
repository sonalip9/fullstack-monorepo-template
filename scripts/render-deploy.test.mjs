import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createRenderClient,
  deployOutcome,
  pickRollbackTarget,
  waitForDeploy,
} from './render-deploy.mjs';

function fakeFetch(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    return { ok: next.status < 300, status: next.status, json: async () => next.body };
  };
  return { fetch, calls };
}

describe('deployOutcome', () => {
  it('treats live as success', () => {
    assert.equal(deployOutcome('live'), 'success');
  });

  it('treats in-progress statuses as pending', () => {
    for (const status of [
      'created',
      'queued',
      'build_in_progress',
      'pre_deploy_in_progress',
      'update_in_progress',
    ]) {
      assert.equal(deployOutcome(status), 'pending', status);
    }
  });

  it('treats failures, cancellation and replacement as failure', () => {
    for (const status of [
      'build_failed',
      'pre_deploy_failed',
      'update_failed',
      'canceled',
      'deactivated',
    ]) {
      assert.equal(deployOutcome(status), 'failure', status);
    }
  });

  it('refuses a status it does not know', () => {
    assert.throws(() => deployOutcome('exploded'), /exploded/);
  });
});

describe('pickRollbackTarget', () => {
  const deploy = (id, status) => ({ deploy: { id, status } });

  it('picks the newest deploy that was live before the current one', () => {
    const deploys = [
      deploy('d4', 'build_failed'),
      deploy('d3', 'live'),
      deploy('d2', 'deactivated'),
      deploy('d1', 'deactivated'),
    ];
    assert.equal(pickRollbackTarget(deploys), 'd2');
  });

  it('ignores failed deploys older than the live one', () => {
    const deploys = [
      deploy('d3', 'live'),
      deploy('d2', 'pre_deploy_failed'),
      deploy('d1', 'deactivated'),
    ];
    assert.equal(pickRollbackTarget(deploys), 'd1');
  });

  it('throws when nothing is live', () => {
    assert.throws(() => pickRollbackTarget([deploy('d1', 'build_failed')]), /live/);
  });

  it('throws when there is no earlier deploy to go back to', () => {
    assert.throws(() => pickRollbackTarget([deploy('d1', 'live')]), /earlier/);
  });
});

describe('createRenderClient', () => {
  it('starts a deploy of one commit with the bearer token', async () => {
    const { fetch, calls } = fakeFetch([{ status: 201, body: { id: 'dep-1', status: 'created' } }]);
    const client = createRenderClient({ apiKey: 'k', serviceId: 'srv-1', fetch });

    const deploy = await client.startDeploy('abc123');

    assert.equal(deploy.id, 'dep-1');
    assert.equal(calls[0].url, 'https://api.render.com/v1/services/srv-1/deploys');
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers.Authorization, 'Bearer k');
    assert.deepEqual(JSON.parse(calls[0].init.body), { commitId: 'abc123' });
  });

  it('accepts 202 Queued as well as 201', async () => {
    const { fetch } = fakeFetch([{ status: 202, body: { id: 'dep-2', status: 'queued' } }]);
    const client = createRenderClient({ apiKey: 'k', serviceId: 'srv-1', fetch });

    assert.equal((await client.startDeploy('abc')).id, 'dep-2');
  });

  it('rolls back to a deploy id', async () => {
    const { fetch, calls } = fakeFetch([{ status: 201, body: { id: 'dep-9', status: 'created' } }]);
    const client = createRenderClient({ apiKey: 'k', serviceId: 'srv-1', fetch });

    await client.rollback('dep-3');

    assert.equal(calls[0].url, 'https://api.render.com/v1/services/srv-1/rollback');
    assert.deepEqual(JSON.parse(calls[0].init.body), { deployId: 'dep-3' });
  });

  it('lists recent deploys', async () => {
    const { fetch, calls } = fakeFetch([{ status: 200, body: [] }]);
    const client = createRenderClient({ apiKey: 'k', serviceId: 'srv-1', fetch });

    await client.listDeploys();

    assert.equal(calls[0].url, 'https://api.render.com/v1/services/srv-1/deploys?limit=20');
  });

  it('fails with the status code and never prints the key', async () => {
    const { fetch } = fakeFetch([{ status: 401, body: { message: 'unauthorized' } }]);
    const client = createRenderClient({ apiKey: 'secret-key', serviceId: 'srv-1', fetch });

    await assert.rejects(
      () => client.startDeploy('abc'),
      (error) => /401/.test(error.message) && !error.message.includes('secret-key'),
    );
  });
});

describe('waitForDeploy', () => {
  it('polls until the deploy is live', async () => {
    const statuses = ['build_in_progress', 'pre_deploy_in_progress', 'live'];
    const client = { getDeploy: async () => ({ id: 'dep-1', status: statuses.shift() }) };

    const result = await waitForDeploy(client, 'dep-1', { intervalMs: 0, timeoutMs: 1000 });

    assert.equal(result.status, 'live');
    assert.equal(statuses.length, 0);
  });

  it('fails when the deploy fails, naming the status', async () => {
    const client = { getDeploy: async () => ({ id: 'dep-1', status: 'pre_deploy_failed' }) };

    await assert.rejects(
      () => waitForDeploy(client, 'dep-1', { intervalMs: 0, timeoutMs: 1000 }),
      /pre_deploy_failed/,
    );
  });

  it('gives up after the timeout', async () => {
    const client = { getDeploy: async () => ({ id: 'dep-1', status: 'build_in_progress' }) };

    await assert.rejects(
      () => waitForDeploy(client, 'dep-1', { intervalMs: 1, timeoutMs: 5 }),
      /timed out/i,
    );
  });
});
