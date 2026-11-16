import type { Entry } from '../db/schema.js';

/** Service input: plain data, decoupled from the validation DTO. Both fields are base64. */
export interface EntryInput {
  iv: string;
  ciphertext: string;
}

/** An entry as its owner sees it: everything except the owner's id. */
export type EntryView = Omit<Entry, 'userId'>;
