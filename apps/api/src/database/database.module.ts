import { Module } from '@nestjs/common';
import { NotesRepository } from '../notes/notes.repository.js';
import { PrismaNotesRepository } from './prisma/prisma-notes.repository.js';

/**
 * Binds the notes port to its Prisma adapter. This is the one place that picks the
 * adapter, so a different database changes this file and the adapter folder.
 */
@Module({
  providers: [
    {
      provide: NotesRepository,
      useFactory: () => {
        const url = process.env['DATABASE_URL'];
        if (!url) throw new Error('DATABASE_URL is not set. See apps/api/.env.example.');
        return new PrismaNotesRepository(url);
      },
    },
  ],
  exports: [NotesRepository],
})
export class DatabaseModule {}
