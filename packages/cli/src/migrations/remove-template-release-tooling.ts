import { removeTemplateOnlyFiles } from '../application/template-only.ts';
import type { Migration } from '../domain/migration.ts';

export const removeTemplateReleaseTooling: Migration = {
  id: 'remove-template-release-tooling',
  version: '0.8.1',
  description: 'Remove the template’s own release tooling from this repository',
  async run({ workspace }) {
    await removeTemplateOnlyFiles(workspace);
  },
};
