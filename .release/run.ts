// `node run.ts` releases. `--dry-run` computes the next version and notes and publishes nothing.
// `--local` skips the CI check, for a dry run on your machine.
import semanticRelease from 'semantic-release';
import config from './release.config.ts';
import { ROOT } from './lib/root.ts';

const dryRun = process.argv.includes('--dry-run');
const local = process.argv.includes('--local');
if (local && !dryRun) throw new Error('--local only makes sense with --dry-run.');

const result = await semanticRelease({ ...config, dryRun, ci: !local }, { cwd: ROOT });
console.log(
  result
    ? `Next release: ${result.nextRelease.version}`
    : 'No release: no commit since the last tag calls for one.',
);
