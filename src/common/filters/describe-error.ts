/**
 * Builds a log line for an error WITHOUT its message.
 *
 * Messages are unsafe to log: a Drizzle query error embeds every SQL
 * parameter ("Failed query: … params: <auth hash>, <ciphertext>, …") and
 * body-parser errors quote the request body. We log only the error class,
 * driver diagnostic fields known to be safe, and stack frames.
 */

const MAX_CAUSE_DEPTH = 3;
const MAX_FIELD_LENGTH = 100;
const MAX_STACK_FRAMES = 5;
/** pg / http-errors fields that never contain user data (unlike `detail`, `hint`, `message`). */
const SAFE_FIELDS = [
  'code',
  'constraint',
  'table',
  'column',
  'routine',
  'statusCode',
  'type',
] as const;

export function describeErrorSafely(error: unknown): string {
  const causeChain = collectCauseChain(error)
    .map(describeOneError)
    .join(' <- ');
  const stackFrames = readStackFrames(error);
  return stackFrames.length > 0
    ? `${causeChain}\n${stackFrames.join('\n')}`
    : causeChain;
}

function collectCauseChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  let current: unknown = error;
  while (chain.length < MAX_CAUSE_DEPTH && current !== undefined) {
    chain.push(current);
    current = readSafely(current, 'cause');
  }
  return chain;
}

function describeOneError(error: unknown): string {
  if (typeof error !== 'object' || error === null) return typeof error;

  const className = readClassName(error);
  const safeFields = SAFE_FIELDS.map((field) =>
    formatField(error, field),
  ).filter((formatted): formatted is string => formatted !== null);
  return safeFields.length > 0
    ? `${className}(${safeFields.join(', ')})`
    : className;
}

function formatField(error: object, field: string): string | null {
  const fieldValue = readSafely(error, field);
  if (typeof fieldValue !== 'string' && typeof fieldValue !== 'number') {
    return null;
  }
  return `${field}=${String(fieldValue).slice(0, MAX_FIELD_LENGTH)}`;
}

/** Only "at …" lines: the first stack line repeats the (unsafe) message. */
function readStackFrames(error: unknown): string[] {
  const stack = readSafely(error, 'stack');
  if (typeof stack !== 'string') return [];
  return stack
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .slice(0, MAX_STACK_FRAMES);
}

function readClassName(error: object): string {
  const constructorName = readSafely(readSafely(error, 'constructor'), 'name');
  return typeof constructorName === 'string' ? constructorName : 'Object';
}

/** Third-party errors may have throwing getters; never let logging throw. */
function readSafely(target: unknown, key: string): unknown {
  if (typeof target !== 'object' && typeof target !== 'function') {
    return undefined;
  }
  if (target === null) return undefined;
  try {
    return Reflect.get(target, key) as unknown;
  } catch {
    return undefined;
  }
}
