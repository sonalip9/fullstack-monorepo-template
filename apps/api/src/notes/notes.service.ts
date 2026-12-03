import { Injectable } from '@nestjs/common';
import type { CreateNoteInput, Note } from '@template/types';
import { NotesRepository } from './notes.repository.js';

export const MAX_TITLE_LENGTH = 120;

/** Thrown when input breaks a domain rule. The controller turns it into a 400. */
export class InvalidNoteError extends Error {}

@Injectable()
export class NotesService {
  constructor(private readonly notes: NotesRepository) {}

  async create(input: CreateNoteInput): Promise<Note> {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (title.length === 0) throw new InvalidNoteError('title must not be empty');
    if (title.length > MAX_TITLE_LENGTH) {
      throw new InvalidNoteError(`title must be at most ${MAX_TITLE_LENGTH} characters`);
    }
    return await this.notes.create({ title });
  }

  list(): Promise<Note[]> {
    return this.notes.list();
  }
}
