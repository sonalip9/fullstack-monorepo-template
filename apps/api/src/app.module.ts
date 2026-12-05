import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validate } from './config/environment.js';
import { HealthController } from './health.controller.js';
import { NotesModule } from './notes/notes.module.js';

// ConfigModule reads `.env` from the working directory (real environment variables win),
// then checks everything with `validate` before the app starts.
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate }), NotesModule],
  controllers: [HealthController],
})
export class AppModule {}
