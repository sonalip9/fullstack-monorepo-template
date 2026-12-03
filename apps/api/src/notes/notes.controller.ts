import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import type { CreateNoteInput, Note } from '@template/types';
import { InvalidNoteError, NotesService } from './notes.service.js';

@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Post()
  async create(@Body() body: CreateNoteInput): Promise<Note> {
    try {
      return await this.notes.create(body ?? {});
    } catch (error) {
      if (error instanceof InvalidNoteError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  @Get()
  list(): Promise<Note[]> {
    return this.notes.list();
  }
}
