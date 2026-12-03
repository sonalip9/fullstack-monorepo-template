import { describe, expect, it } from 'vitest';
import { InMemoryNotesRepository } from './in-memory-notes.repository.js';
import { InvalidNoteError, MAX_TITLE_LENGTH, NotesService } from './notes.service.js';

function setup() {
  return new NotesService(new InMemoryNotesRepository());
}

describe('NotesService', () => {
  it('stores a note and returns it', async () => {
    const service = setup();

    const note = await service.create({ title: 'Buy milk' });

    expect(note.title).toBe('Buy milk');
    expect(await service.list()).toEqual([note]);
  });

  it('trims the title', async () => {
    const note = await setup().create({ title: '  padded  ' });

    expect(note.title).toBe('padded');
  });

  it('rejects an empty or blank title', async () => {
    const service = setup();

    await expect(service.create({ title: '' })).rejects.toBeInstanceOf(InvalidNoteError);
    await expect(service.create({ title: '   ' })).rejects.toBeInstanceOf(InvalidNoteError);
  });

  it('rejects a title that is too long', async () => {
    const service = setup();

    await expect(
      service.create({ title: 'x'.repeat(MAX_TITLE_LENGTH + 1) }),
    ).rejects.toBeInstanceOf(InvalidNoteError);
    await expect(service.create({ title: 'x'.repeat(MAX_TITLE_LENGTH) })).resolves.toBeDefined();
  });

  it('rejects a title that is not a string', async () => {
    const service = setup();

    await expect(service.create({ title: 42 as unknown as string })).rejects.toBeInstanceOf(
      InvalidNoteError,
    );
  });

  it('lists the newest note first', async () => {
    const service = setup();
    await service.create({ title: 'first' });
    await service.create({ title: 'second' });

    const titles = (await service.list()).map((note) => note.title);

    expect(titles).toEqual(['second', 'first']);
  });
});
