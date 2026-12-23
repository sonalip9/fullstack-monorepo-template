import type { Migration } from '../domain/migration.ts';
import { orderWebTypecheck } from './order-web-typecheck.ts';
import { fixRenderBlueprintId } from './fix-render-blueprint-id.ts';
import { removeTemplateReleaseTooling } from './remove-template-release-tooling.ts';
import { silenceDopplerSecretsSet } from './silence-doppler-secrets-set.ts';
import { reuseRenderServices } from './reuse-render-services.ts';

/**
 * Every migration, in any order: `planUpgrade` sorts them. Add one here when a
 * release changes something a repository made from the template has to follow.
 * See docs/upgrading.md.
 */
export const migrations: readonly Migration[] = [
  removeTemplateReleaseTooling,
  fixRenderBlueprintId,
  silenceDopplerSecretsSet,
  reuseRenderServices,
  orderWebTypecheck,
];
