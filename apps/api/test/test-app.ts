import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { InMemoryNotesRepository } from '../src/notes/in-memory-notes.repository.js';
import { NotesRepository } from '../src/notes/notes.repository.js';

// ConfigModule checks the environment when AppModule is imported, so the variable must be set
// first. A real DATABASE_URL, if there is one, is left alone. The database itself is swapped
// for the fake below, so the value is never used to connect.
process.env['DATABASE_URL'] ??= 'postgresql://test:test@localhost:5432/test';
const { AppModule } = await import('../src/app.module.js');

/** The whole app with the database swapped for the in-memory fake. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(NotesRepository)
    .useValue(new InMemoryNotesRepository())
    .compile();
  return moduleRef.createNestApplication();
}
