import { removeTemplateOnlyFiles } from '../application/template-only.ts';
import type { Migration } from '../domain/migration.ts';

export const removeTemplateReleaseTooling: Migration = {
  id: 'remove-template-release-tooling',
  version: 'unreleased',
  description: 'Remove the template’s own release tooling from this repository',
  async run({ workspace }) {
    await removeTemplateOnlyFiles(workspace);
  },
};
