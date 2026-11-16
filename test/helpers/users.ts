import { http, type TestApp } from './app.js';
import { type ClientKeys, deriveKeys, randomBase64 } from './client-crypto.js';
import { refreshCookie } from './cookies.js';

/** Same default as the client and the fake prelogin answer. */
export const ITERATIONS = 600_000;

export interface Session {
  keys: ClientKeys;
  accessToken: string;
  /** `skrynka_rt=<token>` */
  cookie: string;
}

export interface TestUser extends Session {
  email: string;
  password: string;
  kdfSalt: string;
}

/** Client registration flow: random salt → derive keys → POST /auth/register. */
export async function registerUser(
  app: TestApp,
  email: string,
  password: string,
): Promise<TestUser> {
  const kdfSalt = randomBase64(16);
  const keys = await deriveKeys(password, kdfSalt, ITERATIONS);
  const res = await http(app)
    .post('/api/auth/register')
    .send({ email, authKey: keys.authKey, kdfSalt, kdfIterations: ITERATIONS })
    .expect(201);
  return {
    email,
    password,
    kdfSalt,
    keys,
    accessToken: res.body.accessToken,
    cookie: refreshCookie(res),
  };
}

/** Client login flow: prelogin → derive keys → POST /auth/login. */
export async function loginUser(
  app: TestApp,
  email: string,
  password: string,
): Promise<Session> {
  const pre = await http(app)
    .post('/api/auth/prelogin')
    .send({ email })
    .expect(200);
  const keys = await deriveKeys(
    password,
    pre.body.kdfSalt,
    pre.body.kdfIterations,
  );
  const res = await http(app)
    .post('/api/auth/login')
    .send({ email, authKey: keys.authKey })
    .expect(200);
  return {
    keys,
    accessToken: res.body.accessToken,
    cookie: refreshCookie(res),
  };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
