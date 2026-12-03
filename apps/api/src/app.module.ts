import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { NotesModule } from './notes/notes.module.js';

@Module({ imports: [NotesModule], controllers: [HealthController] })
export class AppModule {}
