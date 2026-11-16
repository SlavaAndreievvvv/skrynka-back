import { Injectable, type OnModuleInit } from '@nestjs/common';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { AUTH_KEY_BYTES } from '../auth.constants.js';

const ARGON2_OPTIONS = { type: argon2.argon2id } as const;

/**
 * argon2id hashing of the client's authKey.
 * `verify` takes the same time whether or not a stored hash exists,
 * so login cannot be used to probe which emails are registered.
 */
@Injectable()
export class AuthKeyHasher implements OnModuleInit {
  private dummyHash: string;

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hash(
      randomBytes(AUTH_KEY_BYTES).toString('base64'),
    );
  }

  hash(authKey: string): Promise<string> {
    return argon2.hash(authKey, ARGON2_OPTIONS);
  }

  /** `storedHash` is `null` for unknown users: a dummy hash is checked and `false` returned. */
  async verify(storedHash: string | null, authKey: string): Promise<boolean> {
    const matches = await this.verifyOrFalse(
      storedHash ?? this.dummyHash,
      authKey,
    );
    return storedHash !== null && matches;
  }

  /** A corrupt stored hash must read as "no match", not crash the login. */
  private async verifyOrFalse(hash: string, authKey: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, authKey);
    } catch {
      return false;
    }
  }
}
