import { assertLockstep } from './lib/root.ts';

try {
  console.log(`All packages are at ${assertLockstep()}.`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
