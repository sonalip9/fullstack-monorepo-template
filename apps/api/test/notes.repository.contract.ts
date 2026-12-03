import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaNotesRepository } from '../src/database/prisma/prisma-notes.repository.js';
import { InMemoryNotesRepository } from '../src/notes/in-memory-notes.repository.js';
import type { NotesRepository } from '../src/notes/notes.repository.js';

/**
 * Behavior every NotesRepository adapter must have. Run against the fake always,
 * and against Prisma when DATABASE_URL points at a migrated database.
 */
function contract(name: string, make: () => NotesRepository, skip = false): void {
  describe.skipIf(skip)(`NotesRepository contract: ${name}`, () => {
    let repository: NotesRepository;

    beforeAll(() => {
      repository = make();
    });

    afterAll(async () => {
      const closable = repository as { onModuleDestroy?: () => Promise<void> };
      await closable.onModuleDestroy?.();
    });

    it('creates a note with an id and an ISO timestamp', async () => {
      const note = await repository.create({ title: `contract ${name}` });

      expect(note.id).not.toBe('');
      expect(note.title).toBe(`contract ${name}`);
      expect(new Date(note.createdAt).toISOString()).toBe(note.createdAt);
    });

    it('lists a created note, newest first', async () => {
      await repository.create({ title: 'older' });
      await new Promise((resolve) => setTimeout(resolve, 5));
      const newer = await repository.create({ title: 'newer' });

      const notes = await repository.list();

      expect(notes[0]).toEqual(newer);
    });
  });
}

const databaseUrl = process.env['DATABASE_URL'];
// On CI a missing DATABASE_URL must fail the run, not skip half of the contract.
const skipPrisma = !databaseUrl && !process.env['CI'];

contract('in memory', () => new InMemoryNotesRepository());
contract('prisma', () => new PrismaNotesRepository(databaseUrl ?? ''), skipPrisma);
