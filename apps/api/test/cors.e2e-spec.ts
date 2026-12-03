import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { InMemoryNotesRepository } from '../src/notes/in-memory-notes.repository.js';
import { NotesRepository } from '../src/notes/notes.repository.js';
import { DEFAULT_CORS_ORIGIN, enableCors } from '../src/cors.js';

describe('CORS', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(NotesRepository)
      .useValue(new InMemoryNotesRepository())
      .compile();
    app = moduleRef.createNestApplication();
    enableCors(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows the web app origin', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', DEFAULT_CORS_ORIGIN)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(DEFAULT_CORS_ORIGIN);
  });

  it('does not allow another origin', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'http://example.com')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).not.toBe('http://example.com');
  });
});
