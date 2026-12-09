import { parseState, serializeState, STATE_FILE, type TemplateState } from '../domain/state.ts';
import type { Workspace } from '../ports.ts';

export async function loadState(workspace: Workspace): Promise<TemplateState | undefined> {
  return (await workspace.exists(STATE_FILE))
    ? parseState(await workspace.read(STATE_FILE))
    : undefined;
}

export function saveState(workspace: Workspace, state: TemplateState): Promise<void> {
  return workspace.write(STATE_FILE, serializeState(state));
}

/** Reads the scope from the config package's name, for repositories without a state file. */
export async function detectScope(workspace: Workspace): Promise<string> {
  const path = 'packages/config/package.json';
  if (!(await workspace.exists(path)))
    throw new Error(`${path} not found. Run from the repository root.`);
  const { name } = JSON.parse(await workspace.read(path)) as { name?: string };
  const match = /^(@[^/]+)\/config$/.exec(name ?? '');
  if (!match) throw new Error(`Cannot find the package scope in ${path}.`);
  return match[1] as string;
}
