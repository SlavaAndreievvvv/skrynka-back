import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module.js';
import { entries } from '../db/schema.js';
import type { EntryInput, EntryView } from './entries.types.js';

const ENTRY_VIEW_COLUMNS = {
  id: entries.id,
  iv: entries.iv,
  ciphertext: entries.ciphertext,
  createdAt: entries.createdAt,
  updatedAt: entries.updatedAt,
};

/** Every query is scoped by the owner's id — there is no unscoped access path. */
@Injectable()
export class EntriesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  findAllByOwner(userId: string): Promise<EntryView[]> {
    return this.db
      .select(ENTRY_VIEW_COLUMNS)
      .from(entries)
      .where(eq(entries.userId, userId))
      .orderBy(asc(entries.createdAt));
  }

  async create(userId: string, input: EntryInput): Promise<EntryView> {
    const [entry] = await this.db
      .insert(entries)
      .values({ userId, iv: input.iv, ciphertext: input.ciphertext })
      .returning(ENTRY_VIEW_COLUMNS);
    return entry;
  }

  /** One INSERT for the whole batch: atomic, all rows or none. */
  createMany(userId: string, inputs: EntryInput[]): Promise<EntryView[]> {
    return this.db
      .insert(entries)
      .values(
        inputs.map((input) => ({
          userId,
          iv: input.iv,
          ciphertext: input.ciphertext,
        })),
      )
      .returning(ENTRY_VIEW_COLUMNS);
  }

  /** `null` when the entry does not exist or belongs to someone else. */
  async updateOwned(
    userId: string,
    id: string,
    input: EntryInput,
  ): Promise<EntryView | null> {
    const [entry] = await this.db
      .update(entries)
      .set({
        iv: input.iv,
        ciphertext: input.ciphertext,
        updatedAt: sql`now()`,
      })
      .where(this.matchOwnedEntry(userId, id))
      .returning(ENTRY_VIEW_COLUMNS);
    return entry ?? null;
  }

  /** `false` when the entry does not exist or belongs to someone else. */
  async deleteOwned(userId: string, id: string): Promise<boolean> {
    const [deletedEntry] = await this.db
      .delete(entries)
      .where(this.matchOwnedEntry(userId, id))
      .returning({ id: entries.id });
    return deletedEntry !== undefined;
  }

  private matchOwnedEntry(userId: string, id: string) {
    return and(eq(entries.id, id), eq(entries.userId, userId));
  }
}
