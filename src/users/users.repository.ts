import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module.js';
import { type NewUser, type User, users } from '../db/schema.js';

/** `find*` returns `null` when nothing matches. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user ?? null;
  }

  /** Current credentials version; `null` when the user no longer exists. */
  async findCredentialsVersion(id: string): Promise<number | null> {
    const [row] = await this.db
      .select({ credentialsVersion: users.credentialsVersion })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ? row.credentialsVersion : null;
  }

  /** Inserts the user; returns `null` if the email is already taken. */
  async createIfEmailFree(newUser: NewUser): Promise<User | null> {
    const [user] = await this.db
      .insert(users)
      .values(newUser)
      .onConflictDoNothing({ target: users.email })
      .returning();
    return user ?? null;
  }
}
