import type { OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { CreateNoteInput, Note } from '@template/types';
import { NotesRepository } from '../../notes/notes.repository.js';
import { PrismaClient } from './generated/client.js';

/** The Prisma adapter for the notes port. The only file that maps database rows to `Note`. */
export class PrismaNotesRepository extends NotesRepository implements OnModuleDestroy {
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    super();
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }

  async create(input: CreateNoteInput): Promise<Note> {
    const row = await this.prisma.note.create({ data: { title: input.title } });
    return toNote(row);
  }

  async list(): Promise<Note[]> {
    const rows = await this.prisma.note.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(toNote);
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

function toNote(row: { id: string; title: string; createdAt: Date }): Note {
  return { id: row.id, title: row.title, createdAt: row.createdAt.toISOString() };
}
