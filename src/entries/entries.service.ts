import { Injectable, NotFoundException } from '@nestjs/common';
import { EntriesRepository } from './entries.repository.js';
import type { EntryInput, EntryView } from './entries.types.js';

/**
 * Encrypted entries of one owner. Someone else's entry is indistinguishable
 * from a missing one (404), so ids cannot be probed.
 */
@Injectable()
export class EntriesService {
  constructor(private readonly entries: EntriesRepository) {}

  list(userId: string): Promise<EntryView[]> {
    return this.entries.findAllByOwner(userId);
  }

  create(userId: string, input: EntryInput): Promise<EntryView> {
    return this.entries.create(userId, input);
  }

  /** A backup batch, already re-encrypted with the current key in the browser. */
  importBatch(userId: string, inputs: EntryInput[]): Promise<EntryView[]> {
    return this.entries.createMany(userId, inputs);
  }

  async update(
    userId: string,
    id: string,
    input: EntryInput,
  ): Promise<EntryView> {
    const entry = await this.entries.updateOwned(userId, id, input);
    if (!entry) throw new NotFoundException();
    return entry;
  }

  async remove(userId: string, id: string): Promise<void> {
    const isDeleted = await this.entries.deleteOwned(userId, id);
    if (!isDeleted) throw new NotFoundException();
  }
}
