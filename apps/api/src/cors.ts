import type { INestApplication } from '@nestjs/common';

import { DEFAULT_CORS_ORIGIN } from './config/environment.js';

export { DEFAULT_CORS_ORIGIN };

/** Lets one browser origin (the web app) call the API. Set CORS_ORIGIN to change it. */
export function enableCors(app: INestApplication, origin = DEFAULT_CORS_ORIGIN): void {
  app.enableCors({ origin });
}
