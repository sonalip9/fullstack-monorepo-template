import { randomUUID } from 'node:crypto';
import type { CreateNoteInput, Note } from '@template/types';
import { NotesRepository } from './notes.repository.js';

/** The fake adapter: used by tests and available as a database-free fallback. */
export class InMemoryNotesRepository extends NotesRepository {
  private readonly notes: Note[] = [];

  create(input: CreateNoteInput): Promise<Note> {
    const note: Note = {
      id: randomUUID(),
      title: input.title,
      createdAt: new Date().toISOString(),
    };
    this.notes.unshift(note);
    return Promise.resolve(note);
  }

  list(): Promise<Note[]> {
    return Promise.resolve([...this.notes]);
  }
}
