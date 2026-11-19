import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../common/auth/auth-user.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { EntryPayloadDto } from '../common/dto/entry-payload.dto.js';
import type { EntryResponse } from './dto/entry.response.js';
import { EntriesService } from './entries.service.js';

/** Protected by the global JwtAuthGuard (no @Public()). */
@Controller('entries')
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<EntryResponse[]> {
    return this.entries.list(user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: AuthUser,
    @Body() payload: EntryPayloadDto,
  ): Promise<EntryResponse> {
    return this.entries.create(user.id, payload);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() payload: EntryPayloadDto,
  ): Promise<EntryResponse> {
    return this.entries.update(user.id, id, payload);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.entries.remove(user.id, id);
  }
}
