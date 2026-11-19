export const ENTRIES_ROUTE = 'entries';

/** POST /api/entries/import — a batch of entries restored from a backup. */
export const IMPORT_ROUTE = 'import';

/**
 * One batch: the client splits a backup into batches of at most this many
 * entries and about 3 MB, which also fits serverless request limits (~4.5 MB).
 */
export const MAX_IMPORT_BATCH = 500;
export const IMPORT_BODY_LIMIT = '4mb';
