import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/environment.js';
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
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        new PrismaNotesRepository(config.get('DATABASE_URL', { infer: true })),
    },
  ],
  exports: [NotesRepository],
})
export class DatabaseModule {}
