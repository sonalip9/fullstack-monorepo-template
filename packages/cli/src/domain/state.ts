import { parseVersion } from './version.ts';

/** Committed at the repository root. Records where the repository is, for upgrades. */
export const STATE_FILE = '.template.json';

export interface TemplateState {
  /** The template version the repository has been migrated to. */
  version: string;
  /** The package scope, such as "@template" or "@acme". */
  scope: string;
  /** Ids of migrations already run. */
  applied: string[];
  /** Ids of infrastructure steps done or skipped, so `pnpm template infra` can resume. */
  infraDone?: string[];
}

export function parseState(text: string): TemplateState {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${STATE_FILE} is not valid JSON.`);
  }
  const { version, scope, applied, infraDone } = (data ?? {}) as Record<string, unknown>;
  if (typeof version !== 'string') throw new Error(`${STATE_FILE} needs a "version" string.`);
  parseVersion(version);
  if (typeof scope !== 'string') throw new Error(`${STATE_FILE} needs a "scope" string.`);
  if (!Array.isArray(applied) || !applied.every((id) => typeof id === 'string')) {
    throw new Error(`${STATE_FILE} needs an "applied" array of strings.`);
  }
  if (infraDone === undefined) return { version, scope, applied: applied as string[] };
  if (!Array.isArray(infraDone) || !infraDone.every((id) => typeof id === 'string')) {
    throw new Error(`${STATE_FILE} needs "infraDone" to be an array of strings.`);
  }
  return { version, scope, applied: applied as string[], infraDone: infraDone as string[] };
}

export function serializeState(state: TemplateState): string {
  return `${JSON.stringify(state, null, 2)}\n`;
}
