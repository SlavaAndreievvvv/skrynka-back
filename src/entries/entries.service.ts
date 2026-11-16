import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module.js';
import { entries } from '../db/schema.js';
import type { EntryPayloadDto } from './dto/entry-payload.dto.js';
import type { EntryResponse } from './dto/entry.response.js';

const publicColumns = {
  id: entries.id,
  iv: entries.iv,
  ciphertext: entries.ciphertext,
  createdAt: entries.createdAt,
  updatedAt: entries.updatedAt,
};

/**
 * Encrypted entries. Every query is scoped by the caller's userId;
 * someone else's entry is indistinguishable from a missing one (404).
 */
@Injectable()
export class EntriesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  list(userId: string): Promise<EntryResponse[]> {
    return this.db
      .select(publicColumns)
      .from(entries)
      .where(eq(entries.userId, userId))
      .orderBy(asc(entries.createdAt));
  }

  async create(
    userId: string,
    payload: EntryPayloadDto,
  ): Promise<EntryResponse> {
    const [entry] = await this.db
      .insert(entries)
      .values({ userId, iv: payload.iv, ciphertext: payload.ciphertext })
      .returning(publicColumns);
    return entry;
  }

  async update(
    userId: string,
    id: string,
    payload: EntryPayloadDto,
  ): Promise<EntryResponse> {
    const [entry] = await this.db
      .update(entries)
      .set({
        iv: payload.iv,
        ciphertext: payload.ciphertext,
        updatedAt: sql`now()`,
      })
      .where(this.ownedBy(userId, id))
      .returning(publicColumns);
    if (!entry) throw new NotFoundException();
    return entry;
  }

  async remove(userId: string, id: string): Promise<void> {
    const [deleted] = await this.db
      .delete(entries)
      .where(this.ownedBy(userId, id))
      .returning({ id: entries.id });
    if (!deleted) throw new NotFoundException();
  }

  private ownedBy(userId: string, id: string) {
    return and(eq(entries.id, id), eq(entries.userId, userId));
  }
}
