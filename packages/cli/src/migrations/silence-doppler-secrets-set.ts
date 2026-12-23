import type { Migration } from '../domain/migration.ts';

/**
 * `doppler secrets set` prints a table of the values it saved, so database URLs
 * and tokens showed up in the terminal. `--silent` stops that.
 * Code edits apply only to the released lines, so a line you changed is left alone.
 */
const EDITS = [
  {
    path: 'packages/cli/src/domain/infra.ts',
    from: 'doppler secrets set "$3" --project',
    to: 'doppler secrets set "$3" --silent --project',
  },
  {
    path: 'packages/cli/src/application/infra/steps.ts',
    from: 'doppler secrets set ${secret.name} --project',
    to: 'doppler secrets set ${secret.name} --silent --project',
  },
  {
    path: 'packages/cli/src/application/infra/steps.ts',
    from: "'set', secret.name, ...doppler(",
    to: "'set', secret.name, '--silent', ...doppler(",
  },
] as const;

/** Documented commands may name your own projects, so only the flag is added. */
const DOCS = ['README.md', 'infra/README.md'] as const;

export const silenceDopplerSecretsSet: Migration = {
  id: 'silence-doppler-secrets-set',
  version: 'unreleased',
  description: 'Stop `doppler secrets set` printing the values it saves',
  async run({ workspace }) {
    for (const { path, from, to } of EDITS) {
      if (!(await workspace.exists(path))) continue;
      const text = await workspace.read(path);
      if (text.includes(from))
        await workspace.write(
          path,
          text.replace(from, () => to),
        );
    }
    for (const path of DOCS) {
      if (!(await workspace.exists(path))) continue;
      const text = await workspace.read(path);
      const silenced = text.replace(
        /doppler secrets set (?!--silent)/g,
        'doppler secrets set --silent ',
      );
      if (silenced !== text) await workspace.write(path, silenced);
    }
  },
};
