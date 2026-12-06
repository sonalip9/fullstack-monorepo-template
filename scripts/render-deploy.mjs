#!/usr/bin/env node
// Deploys or rolls back the Render service of one environment, and waits for the result.
// Usage:
//   node scripts/render-deploy.mjs deploy <commit-sha>
//   node scripts/render-deploy.mjs rollback [deploy-id]   (default: the previous live deploy)
// Environment: RENDER_API_KEY, RENDER_SERVICE_ID.
import { fileURLToPath } from 'node:url';

const API = 'https://api.render.com/v1';

const PENDING = new Set([
  'created',
  'queued',
  'build_in_progress',
  'pre_deploy_in_progress',
  'update_in_progress',
]);
const FAILED = new Set([
  'build_failed',
  'pre_deploy_failed',
  'update_failed',
  'canceled',
  'deactivated',
]);

/** Maps a Render deploy status to `pending`, `success` or `failure`. */
export function deployOutcome(status) {
  if (status === 'live') return 'success';
  if (PENDING.has(status)) return 'pending';
  if (FAILED.has(status)) return 'failure';
  throw new Error(`Unknown Render deploy status: ${status}`);
}

/** From a newest-first list of `{ deploy }` wrappers, the id of the deploy that was live before the current one. */
export function pickRollbackTarget(deploys) {
  const items = deploys.map((entry) => entry.deploy);
  const liveIndex = items.findIndex((deploy) => deploy.status === 'live');
  if (liveIndex === -1)
    throw new Error('No live deploy found, so there is nothing to roll back from.');
  const previous = items.slice(liveIndex + 1).find((deploy) => deploy.status === 'deactivated');
  if (!previous) throw new Error('No earlier deploy to roll back to in the most recent deploys.');
  return previous.id;
}

export function createRenderClient({ apiKey, serviceId, fetch: fetchImpl = fetch }) {
  const base = `${API}/services/${serviceId}`;

  async function call(path, { method = 'GET', body } = {}) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      throw new Error(`Render API ${method} ${path || '/'} failed with HTTP ${response.status}`);
    }
    return response.json();
  }

  return {
    startDeploy: (commitId) => call('/deploys', { method: 'POST', body: { commitId } }),
    rollback: (deployId) => call('/rollback', { method: 'POST', body: { deployId } }),
    listDeploys: () => call('/deploys?limit=20'),
    getDeploy: (deployId) => call(`/deploys/${deployId}`),
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls a deploy until it is live. Throws on failure or when `timeoutMs` passes. */
export async function waitForDeploy(
  client,
  deployId,
  { intervalMs = 10_000, timeoutMs = 20 * 60_000 } = {},
) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const deploy = await client.getDeploy(deployId);
    const outcome = deployOutcome(deploy.status);
    if (outcome === 'success') return deploy;
    if (outcome === 'failure') throw new Error(`Deploy ${deployId} ended as ${deploy.status}.`);
    if (Date.now() >= deadline)
      throw new Error(`Timed out waiting for deploy ${deployId} (last status ${deploy.status}).`);
    await sleep(intervalMs);
  }
}

async function main(argv, env) {
  const [command, argument] = argv;
  const apiKey = env.RENDER_API_KEY;
  const serviceId = env.RENDER_SERVICE_ID;
  if (!apiKey || !serviceId) throw new Error('Set RENDER_API_KEY and RENDER_SERVICE_ID.');
  const client = createRenderClient({ apiKey, serviceId });

  let started;
  if (command === 'deploy') {
    if (!argument) throw new Error('Usage: render-deploy.mjs deploy <commit-sha>');
    started = await client.startDeploy(argument);
  } else if (command === 'rollback') {
    const target = argument ?? pickRollbackTarget(await client.listDeploys());
    console.log(`Rolling back to deploy ${target}`);
    started = await client.rollback(target);
  } else {
    throw new Error('Usage: render-deploy.mjs deploy <commit-sha> | rollback [deploy-id]');
  }

  console.log(`Started deploy ${started.id} (${started.status})`);
  const done = await waitForDeploy(client, started.id);
  console.log(`Deploy ${done.id} is ${done.status}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2), process.env).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
