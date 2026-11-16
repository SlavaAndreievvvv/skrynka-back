/**
 * Shared crypto test vector v1. MUST stay identical to
 * skrynka-front/src/core/crypto/__fixtures__/vector-v1.ts — both repos check it,
 * which proves the client and this test helper derive the same keys.
 *
 * authKey cross-checked with node:crypto pbkdf2Sync + hkdfSync.
 * The password contains Cyrillic and the "ﬁ" ligature (U+FB01) → NFKC "fi".
 */
export const VECTOR_V1 = {
  password: 'Скринька ﬁ 2026!',
  passwordNfkcEquivalent: 'Скринька fi 2026!',
  kdfSalt: 'AAECAwQFBgcICQoLDA0ODw==', // bytes 0..15
  kdfIterations: 600_000,
  authKey: 'bJCCYZgslzyO7a5Uhg3OdSscO09jiwwXkHPk+lcTpoI=',
  entry: {
    iv: '163DhyhxVCo4/rtD',
    ciphertext:
      'pJpJdI6EhVvx+AqUohAeVzQQ+I2WGsG5TeFyHeRcYnJYandFhK/6yUdqoZYI91fWgjz35coFMv/7hyvwxfwNTXslMqaS4JXnbml3OjMRlHF3DvBJ8+yyXgbq7f+AZtN2uKo60xe9Dw==',
  },
  plaintext: {
    name: 'Тест',
    label: 'password',
    value: 'p@ss — 🔐',
    note: 'вектор v1',
  },
} as const;
