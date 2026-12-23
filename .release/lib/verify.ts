import { delimiter } from 'node:path';

/** Runs a command to completion and throws if it fails. */
export type Run = (command: string, args: readonly string[], env: NodeJS.ProcessEnv) => void;

/** What the release job can publish or push with. The checks run repository code without them. */
const SECRETS = [
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'NPM_TOKEN',
  'NODE_AUTH_TOKEN',
  'ACTIONS_ID_TOKEN_REQUEST_TOKEN',
  'ACTIONS_ID_TOKEN_REQUEST_URL',
  'ACTIONS_RUNTIME_TOKEN',
];

/**
 * Runs the repository's checks on the tree as it is about to be released. CI only saw it before
 * the release rewrote it. `TEMPLATE_NODE_DIR` holds the Node CI uses, when the release's differs.
 */
export function verifyTree(run: Run, env: NodeJS.ProcessEnv): void {
  const clean = { ...env };
  for (const name of SECRETS) delete clean[name];
  const nodeDir = clean['TEMPLATE_NODE_DIR'];
  if (nodeDir) {
    delete clean['TEMPLATE_NODE_DIR'];
    clean['PATH'] = [nodeDir, clean['PATH']].filter(Boolean).join(delimiter);
  }
  run('pnpm', ['check'], clean);
}
