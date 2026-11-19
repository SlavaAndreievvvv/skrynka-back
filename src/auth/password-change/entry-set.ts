/**
 * True when the submitted entries are exactly the stored ones: same ids, each
 * once. Anything else means the vault changed meanwhile (another tab) or the
 * client is wrong — a partial re-encryption would leave entries unreadable.
 */
export function hasSameEntrySet(
  storedIds: readonly string[],
  submitted: readonly { id: string }[],
): boolean {
  const submittedIds = new Set(submitted.map((entry) => entry.id));
  const hasDuplicates = submittedIds.size !== submitted.length;
  if (hasDuplicates || submittedIds.size !== storedIds.length) return false;
  return storedIds.every((id) => submittedIds.has(id));
}
