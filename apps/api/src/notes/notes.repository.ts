import type { CreateNoteInput, Note } from '@template/types';

/**
 * The port the application owns. Services depend on this class, never on a
 * database library. An abstract class doubles as the Nest injection token.
 */
export abstract class NotesRepository {
  abstract create(input: CreateNoteInput): Promise<Note>;
  /** Newest note first. */
  abstract list(): Promise<Note[]>;
}
