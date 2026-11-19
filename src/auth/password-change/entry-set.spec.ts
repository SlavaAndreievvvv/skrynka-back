import { hasSameEntrySet } from './entry-set.js';

const ids = (...entryIds: string[]) => entryIds.map((id) => ({ id }));

describe('hasSameEntrySet', () => {
  it('accepts exactly the stored ids, in any order', () => {
    expect(hasSameEntrySet(['a', 'b', 'c'], ids('c', 'a', 'b'))).toBe(true);
    expect(hasSameEntrySet([], [])).toBe(true);
  });

  it.each([
    ['a missing entry (added in another tab)', ['a', 'b'], ids('a')],
    ['an extra entry (deleted in another tab)', ['a'], ids('a', 'b')],
    ['a foreign or unknown id', ['a', 'b'], ids('a', 'x')],
    ['a duplicate hiding a missing one', ['a', 'b'], ids('a', 'a')],
  ])('rejects %s', (_case, storedIds, submitted) => {
    expect(hasSameEntrySet(storedIds, submitted)).toBe(false);
  });
});
