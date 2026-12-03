import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Note } from '@template/types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { InMemoryNotesRepository } from '../src/notes/in-memory-notes.repository.js';
import { NotesRepository } from '../src/notes/notes.repository.js';

describe('/notes', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(NotesRepository)
      .useValue(new InMemoryNotesRepository())
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a note and lists it', async () => {
    const created = await request(app.getHttpServer())
      .post('/notes')
      .send({ title: 'Write the post' })
      .expect(201);
    const note = created.body as Note;

    const listed = await request(app.getHttpServer()).get('/notes').expect(200);

    expect(note.title).toBe('Write the post');
    expect(listed.body as Note[]).toEqual([note]);
  });

  it('answers 400 for a blank title', async () => {
    await request(app.getHttpServer()).post('/notes').send({ title: '  ' }).expect(400);
  });

  it('answers 400 for a missing body', async () => {
    await request(app.getHttpServer()).post('/notes').expect(400);
  });
});
