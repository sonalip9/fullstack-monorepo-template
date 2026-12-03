import type { INestApplication } from '@nestjs/common';

export const DEFAULT_CORS_ORIGIN = 'http://localhost:3001';

/** Lets one browser origin (the web app) call the API. Set CORS_ORIGIN to change it. */
export function enableCors(app: INestApplication, origin = DEFAULT_CORS_ORIGIN): void {
  app.enableCors({ origin });
}
