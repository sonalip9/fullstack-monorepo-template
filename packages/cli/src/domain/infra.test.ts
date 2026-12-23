import { describe, expect, it } from 'vitest';
import {
  backendHcl,
  dopplerProjects,
  hasRenderServices,
  renderServiceNames,
  neonHostProblems,
  neonUrlScript,
  parseBlueprintId,
  parseDopplerEntries,
  parseEnvironments,
  parseGithubRemote,
  parseTerraformOutputs,
  repoUrl,
  secretNamesIn,
} from './infra.ts';

const yaml = `# comment
setup:
  - project: template
    config: dev
    path: ./
  # more
  - project: template-infra
    config: dev
    path: infra
`;

describe('doppler.yaml', () => {
  it('reads entries and tells the app project from the infra one', () => {
    const entries = parseDopplerEntries(yaml);
    expect(entries).toEqual([
      { project: 'template', config: 'dev', path: './' },
      { project: 'template-infra', config: 'dev', path: 'infra' },
    ]);
    expect(dopplerProjects(entries)).toEqual({ app: 'template', infra: 'template-infra' });
  });

  it('explains what is missing', () => {
    expect(() =>
      dopplerProjects(parseDopplerEntries('setup:\n  - project: a\n    path: ./')),
    ).toThrow(/path "infra"/);
  });
});

describe('secretNamesIn', () => {
  it('finds names in a table and in JSON, and ignores other words', () => {
    expect(secretNamesIn('NAME\nDATABASE_URL\nDIRECT_URL\n')).toEqual(
      new Set(['NAME', 'DATABASE_URL', 'DIRECT_URL']),
    );
    expect(secretNamesIn('{"DIRECT_URL":{}}').has('DIRECT_URL')).toBe(true);
  });
});

describe('backendHcl', () => {
  it('writes the bucket and endpoint', () => {
    const text = backendHcl('tf-state', 'https://abc.r2.cloudflarestorage.com');
    expect(text).toContain('bucket = "tf-state"');
    expect(text).toContain('s3 = "https://abc.r2.cloudflarestorage.com"');
  });

  it.each([
    ['bad"name', 'https://a.com'],
    ['ok', 'http://a.com'],
    ['ok', 'https://a.com"\nx'],
  ])('rejects %j %j', (bucket, endpoint) => {
    expect(() => backendHcl(bucket, endpoint)).toThrow();
  });
});

describe('parseTerraformOutputs', () => {
  it('keeps string values', () => {
    const json = '{"a":{"value":"x","type":"string"},"b":{"value":{"k":1}}}';
    expect(parseTerraformOutputs(json)).toEqual({ a: 'x' });
  });
});

describe('parseGithubRemote', () => {
  it.each([
    'git@github.com:me/repo.git',
    'https://github.com/me/repo.git',
    'https://github.com/me/repo',
  ])('reads %s', (remote) => {
    const repo = parseGithubRemote(remote);
    expect(repo).toEqual({ owner: 'me', name: 'repo' });
    expect(repoUrl(repo!)).toBe('https://github.com/me/repo');
  });

  it('rejects other hosts', () => {
    expect(parseGithubRemote('git@gitlab.com:me/repo.git')).toBeUndefined();
  });
});

describe('parseBlueprintId', () => {
  // The shape `render ea blueprints create --output json` printed in Render CLI 2.41.1, trimmed.
  const created = JSON.stringify({
    data: {
      blueprint: { id: 'exs-abc', status: 'created' },
      sync: { id: 'exe-def', state: 'pending' },
    },
  });

  it('reads the id of the blueprint, not of its sync', () =>
    expect(parseBlueprintId(created)).toBe('exs-abc'));
  it('also reads a top-level id', () => expect(parseBlueprintId('{"id":"bp-1"}')).toBe('bp-1'));
  it('returns undefined for anything else', () => {
    for (const text of ['not json', 'null', '{"id":3}', '{"data":{"sync":{"id":"exe-def"}}}']) {
      expect(parseBlueprintId(text), text).toBeUndefined();
    }
  });
});

describe('neonUrlScript', () => {
  it('adds --pooled only for the pooled string', () => {
    expect(neonUrlScript(true)).toContain('--pooled');
    expect(neonUrlScript(false)).not.toContain('--pooled');
  });

  it('pipes into doppler and never echoes the value', () => {
    const script = neonUrlScript(true);
    expect(script).toContain('set -o pipefail');
    expect(script).toContain('| doppler secrets set "$3" --silent ');
    expect(script).not.toContain('echo');
  });
});

describe('neonHostProblems', () => {
  it('accepts a pooled and a direct host', () => {
    expect(neonHostProblems('ep-1-pooler.x.neon.tech', 'ep-1.x.neon.tech')).toEqual([]);
  });

  it('flags swapped hosts', () => {
    expect(neonHostProblems('ep-1.x.neon.tech', 'ep-1-pooler.x.neon.tech')).toHaveLength(2);
  });
});

describe('parseEnvironments', () => {
  it('accepts commas or spaces, orders and removes duplicates', () => {
    expect(parseEnvironments('prd, dev dev')).toEqual(['dev', 'prd']);
  });

  it.each(['', 'qa', 'dev,qa'])('rejects %j', (text) => {
    expect(() => parseEnvironments(text)).toThrow(/Unknown environment/);
  });
});

describe('renderServiceNames', () => {
  it('reads the service names, not the variable names', () => {
    const blueprint = [
      'services:',
      '  - type: web',
      '    name: app-stg-api',
      '    envVars:',
      '      - key: NODE_VERSION',
      '  - type: web',
      "    name: 'app-prd-api'",
    ].join('\n');
    expect(renderServiceNames(blueprint)).toEqual(['app-stg-api', 'app-prd-api']);
  });
});

describe('hasRenderServices', () => {
  const repo = { owner: 'Me', name: 'App' };
  const list = (...names: string[]) =>
    JSON.stringify(names.map((name) => ({ service: { name, repo: 'https://github.com/me/app' } })));

  it('matches names with or without the suffix Render adds', () => {
    const listed = list('app-stg-api-yk87', 'app-prd-api');
    expect(hasRenderServices(listed, ['app-stg-api', 'app-prd-api'], repo)).toBe(true);
  });

  it('needs every service', () => {
    expect(hasRenderServices(list('app-stg-api'), ['app-stg-api', 'app-prd-api'], repo)).toBe(
      false,
    );
  });

  it('ignores services of another repository and longer names', () => {
    const other = { owner: 'me', name: 'other' };
    expect(hasRenderServices(list('app-stg-api'), ['app-stg-api'], other)).toBe(false);
    expect(hasRenderServices(list('app-stg-api-worker'), ['app-stg-api'], repo)).toBe(false);
  });

  it('is false for output it cannot read, and when there is nothing to look for', () => {
    expect(hasRenderServices('not json', ['app-stg-api'], repo)).toBe(false);
    expect(hasRenderServices('{}', ['app-stg-api'], repo)).toBe(false);
    expect(hasRenderServices('[]', [], repo)).toBe(false);
  });
});
