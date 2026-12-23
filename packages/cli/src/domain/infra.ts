/** Pure rules for the infrastructure walkthrough. See infra/README.md for the steps they come from. */

export const ENVIRONMENTS = ['dev', 'stg', 'prd'] as const;
export type EnvironmentName = (typeof ENVIRONMENTS)[number];

export function isEnvironmentName(value: string): value is EnvironmentName {
  return (ENVIRONMENTS as readonly string[]).includes(value);
}

/** Only stg and prd run on Render. */
export const hasRenderService = (env: EnvironmentName): boolean => env !== 'dev';

export interface InfraSecret {
  readonly name: string;
  /** Where the person finds the value. Shown before Doppler asks for it. */
  readonly where: string;
  readonly optional?: boolean;
}

/** The credentials Terraform needs, stored in the infra Doppler project. */
export const INFRA_SECRETS: readonly InfraSecret[] = [
  {
    name: 'CLOUDFLARE_API_TOKEN',
    where:
      'Cloudflare dashboard: My Profile > API Tokens > Create Custom Token, with Account > Workers R2 Storage > Edit.',
  },
  {
    name: 'TF_VAR_CLOUDFLARE_ACCOUNT_ID',
    where: 'Cloudflare dashboard: Workers & Pages, "Account ID" under Account Details.',
  },
  {
    name: 'AWS_ACCESS_KEY_ID',
    where:
      'Cloudflare dashboard: R2 > Manage API tokens > Create token with object read and write. This is its Access Key ID.',
  },
  {
    name: 'AWS_SECRET_ACCESS_KEY',
    where: 'The Secret Access Key of the same R2 token. Shown once, when you create it.',
  },
  {
    name: 'NEON_API_KEY',
    where:
      'Neon console: Account settings > API keys (Organization settings > API keys for an organization account).',
  },
  {
    name: 'TF_VAR_NEON_ORG_ID',
    where: 'Only for a Neon organization account: the ID from `doppler run -- neonctl orgs list`.',
    optional: true,
  },
];

export interface DopplerEntry {
  readonly project: string;
  readonly config: string;
  readonly path: string;
}

/** Reads the `setup:` entries of doppler.yaml. Handles the flat shape this template uses. */
export function parseDopplerEntries(yaml: string): DopplerEntry[] {
  const entries: { project: string; config?: string; path?: string }[] = [];
  for (const line of yaml.split('\n')) {
    const match = /^\s*(?:-\s+)?(project|config|path):\s*(\S+)\s*$/.exec(line);
    if (!match) continue;
    const [, key, value] = match as unknown as [string, 'project' | 'config' | 'path', string];
    if (key === 'project') entries.push({ project: value });
    else {
      const current = entries.at(-1);
      if (current) current[key] = value;
    }
  }
  return entries.map((e) => ({
    project: e.project,
    config: e.config ?? 'dev',
    path: e.path ?? './',
  }));
}

export interface DopplerProjects {
  readonly app: string;
  readonly infra: string;
}

export function dopplerProjects(entries: readonly DopplerEntry[]): DopplerProjects {
  const isInfra = (e: DopplerEntry) => e.path.replace(/^\.\//, '').replace(/\/$/, '') === 'infra';
  const infra = entries.find(isInfra);
  const app = entries.find((e) => !isInfra(e));
  if (!app || !infra) {
    throw new Error('doppler.yaml needs one project for the app and one with path "infra".');
  }
  return { app: app.project, infra: infra.project };
}

/** Doppler prints names only with --only-names. Reads them from a table or JSON. */
export function secretNamesIn(output: string): Set<string> {
  return new Set(output.match(/\b[A-Z][A-Z0-9_]*\b/g) ?? []);
}

const BUCKET = /^[a-z0-9][a-z0-9.-]*$/;
const ENDPOINT = /^https:\/\/[a-z0-9.-]+$/;

export function backendHcl(bucket: string, endpoint: string): string {
  if (!BUCKET.test(bucket)) throw new Error(`"${bucket}" is not a valid bucket name.`);
  if (!ENDPOINT.test(endpoint)) throw new Error(`"${endpoint}" is not a valid https endpoint.`);
  return [
    '# Written by `pnpm template infra`. Git-ignored. Credentials come from',
    '# AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY (your R2 API token).',
    `bucket = "${bucket}"`,
    '',
    'endpoints = {',
    `  s3 = "${endpoint}"`,
    '}',
    '',
  ].join('\n');
}

/** Reads `terraform output -json` into plain string values. */
export function parseTerraformOutputs(json: string): Record<string, string> {
  const data = JSON.parse(json) as Record<string, { value?: unknown }>;
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(data)) {
    if (typeof entry.value === 'string') result[key] = entry.value;
  }
  return result;
}

export interface GithubRepo {
  readonly owner: string;
  readonly name: string;
}

export function parseGithubRemote(remote: string): GithubRepo | undefined {
  const match =
    /^(?:git@github\.com:|https:\/\/github\.com\/)([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(
      remote.trim(),
    );
  return match ? { owner: match[1] as string, name: match[2] as string } : undefined;
}

export const repoUrl = (repo: GithubRepo): string =>
  `https://github.com/${repo.owner}/${repo.name}`;

/** Reads the Blueprint ID from `render ea blueprints create --output json`. */
export function parseBlueprintId(json: string): string | undefined {
  try {
    const output = JSON.parse(json) as {
      id?: unknown;
      data?: { blueprint?: { id?: unknown } };
    } | null;
    const id = output?.data?.blueprint?.id ?? output?.id;
    return typeof id === 'string' && id ? id : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A bash script that pipes a Neon connection string straight into Doppler, so
 * the value never reaches this process or the terminal (`--silent` stops doppler
 * printing what it saved). Arguments:
 * $1 neonctl command, $2 Neon project id, $3 secret name, $4 Doppler project, $5 Doppler config.
 */
export function neonUrlScript(pooled: boolean): string {
  return [
    'set -o pipefail',
    // $1 is intentionally unquoted: it may be "pnpm dlx neonctl".
    `doppler run -- $1 connection-string --project-id "$2"${pooled ? ' --pooled' : ''}` +
      ` | tr -d '\\n' | doppler secrets set "$3" --silent --project "$4" --config "$5"`,
  ].join('\n');
}

/** Bash that prints only the host part of a stored URL, never the password. */
export const HOST_OF_SECRET_SCRIPT = `doppler secrets get "$1" --project "$2" --config "$3" --plain | sed -nE 's#.*@([^/]+)/.*#\\1#p'`;

/** The pooled URL must use a -pooler host and the direct one must not. Returns problems, if any. */
export function neonHostProblems(pooledHost: string, directHost: string): string[] {
  const problems: string[] = [];
  if (!pooledHost.includes('-pooler'))
    problems.push('DATABASE_URL should use the pooled host (it contains -pooler).');
  if (directHost.includes('-pooler'))
    problems.push('DIRECT_URL should use the direct host, not the pooled one.');
  return problems;
}

/** Reads "dev,stg" or "dev stg" into environments, in the order of ENVIRONMENTS, without duplicates. */
export function parseEnvironments(text: string): EnvironmentName[] {
  const names = text.split(/[\s,]+/).filter(Boolean);
  const unknown = names.filter((name) => !isEnvironmentName(name));
  if (names.length === 0 || unknown.length > 0) {
    throw new Error(
      `Unknown environment ${unknown.length > 0 ? `"${unknown.join('", "')}"` : '(none given)'}. Use ${ENVIRONMENTS.join(', ')}.`,
    );
  }
  return ENVIRONMENTS.filter((env) => names.includes(env));
}

/** The `name` of each service in render.yaml. */
export function renderServiceNames(blueprint: string): string[] {
  return [...blueprint.matchAll(/^ {4}name:\s*['"]?([\w-]+)/gm)].map((match) => match[1] ?? '');
}

/** The services of this repository in `render services --output json`. */
export function listRenderServices(json: string, repo: GithubRepo): { id: string; name: string }[] {
  let listed: unknown;
  try {
    listed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(listed)) return [];
  const url = repoUrl(repo).toLowerCase();
  return (listed as { service?: { id?: unknown; name?: unknown; repo?: unknown } }[])
    .map((entry) => entry.service)
    .filter(
      (service) =>
        String(service?.repo)
          .toLowerCase()
          .replace(/\.git$/, '') === url,
    )
    .map((service) => ({ id: String(service?.id), name: String(service?.name) }));
}

/**
 * Whether every one of these services exists for this repository. Render may add a
 * four-character suffix to a name.
 */
export function hasRenderServices(
  json: string,
  names: readonly string[],
  repo: GithubRepo,
): boolean {
  if (names.length === 0) return false;
  const ours = listRenderServices(json, repo).map((service) => service.name);
  return names.every((name) =>
    ours.some((found) => found === name || found.replace(/-[a-z0-9]{4}$/, '') === name),
  );
}
