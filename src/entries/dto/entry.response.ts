import type { Entry } from '../../db/schema.js';

/** Public shape of an entry: everything except the owner's id. */
export type EntryResponse = Omit<Entry, 'userId'>;
