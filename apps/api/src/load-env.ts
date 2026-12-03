import { existsSync } from 'node:fs';

/** Loads `.env` from the working directory when it exists. Real environment variables win. */
export function loadEnv(path = '.env'): void {
  if (existsSync(path)) process.loadEnvFile(path);
}
