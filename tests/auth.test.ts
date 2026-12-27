import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  DEFAULT_PASSWORD, WRONG_PASSWORD, bearer, buildApp, cleanDatabase, closeTestOrm, createAdmin, createRole,
  createUser, createUserWithToken, getEm, login,
} from './helpers.js';
import { User } from '../src/infrastructure/mikro-orm/index.js';

let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => { await cleanDatabase(); });

const authenticate = (payload: unknown) =>
  app.inject({ method: 'POST', url: '/auth/authenticate', payload: payload as object });

describe('POST /auth/authenticate', () => {
  it('returns a bearer token valid for one day', async () => {
    const user = await createUser();
    const res = await authenticate({ email: user.email, password: user.password });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toEqual({
      access_token: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/),
      token_type: 'Bearer',
      expires_in: 86400,
    });
    const payload = JSON.parse(Buffer.from(body.access_token.split('.')[1], 'base64url').toString());
    expect(payload.sub).toBe(user.id);
    expect(payload.exp - payload.iat).toBe(86400);
  });

  it('returns 401 for a wrong password', async () => {
    const user = await createUser();
    const res = await authenticate({ email: user.email, password: WRONG_PASSWORD });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Invalid email or password' });
  });

  it('returns the same 401 for an unknown e-mail, not revealing it exists', async () => {
    const known = await createUser();
    const wrongPassword = await authenticate({ email: known.email, password: WRONG_PASSWORD });
    const unknown = await authenticate({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    expect(unknown.statusCode).toBe(401);
    expect(unknown.json()).toEqual({ message: 'Invalid email or password' });
    expect(unknown.body).toBe(wrongPassword.body);
  });

  it('returns 403 for an inactive user with the correct password', async () => {
    const user = await createUser({ active: false });
    const res = await authenticate({ email: user.email, password: user.password });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({ message: 'User account is inactive' });
  });

  it('returns 401 (not 403) for an inactive user with a wrong password', async () => {
    // Current behavior: the password is checked before the active flag.
    const user = await createUser({ active: false });
    const res = await authenticate({ email: user.email, password: WRONG_PASSWORD });
    expect(res.statusCode).toBe(401);
  });

  it('returns 422 with validation details for an invalid payload', async () => {
    const res = await authenticate({ email: 'not-an-email' });
    expect(res.statusCode).toBe(422);
    expect(res.json().details).toEqual({
      type: expect.any(String),
      message: expect.any(String),
      issues: expect.any(Array),
    });
  });
});

describe('GET /auth/authenticated', () => {
  const me = (headers?: Record<string, string>) =>
    app.inject({ method: 'GET', url: '/auth/authenticated', ...(headers ? { headers } : {}) });

  it('returns the principal with only the active roles', async () => {
    const active = await createRole({ name: 'editors' });
    const inactive = await createRole({ name: 'retired', active: false });
    const { user, token } = await createUserWithToken(app, {
      full_name: 'Jane Doe', roleIds: [active.id, inactive.id],
    });

    const res = await me(bearer(token));

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: user.id,
      full_name: 'Jane Doe',
      email: user.email,
      is_admin: false,
      roles: [{ id: active.id, name: 'editors' }],
    });
  });

  it('reports is_admin for an admin', async () => {
    const admin = await createAdmin();
    const token = await login(app, admin.email, admin.password);
    const res = await me(bearer(token));
    expect(res.statusCode).toBe(200);
    expect(res.json().is_admin).toBe(true);
    expect(res.json().roles).toEqual([]);
  });

  it('returns 401 Not authenticated without a token', async () => {
    const res = await me();
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Not authenticated' });
  });

  it('returns 401 Token is invalid or expired for a malformed token', async () => {
    const res = await me(bearer('not.a.token'));
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });

  it('returns 401 Token is invalid or expired for a token with a tampered signature', async () => {
    const { token } = await createUserWithToken(app);
    const [h, p] = token.split('.');
    const res = await me(bearer(`${h}.${p}.invalidsignature`));
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });

  it('stops authenticating a token whose user became inactive', async () => {
    const { user, token } = await createUserWithToken(app);
    expect((await me(bearer(token))).statusCode).toBe(200);

    const em = await getEm();
    await em.nativeUpdate(User, { id: user.id }, { active: false });

    const res = await me(bearer(token));
    expect(res.statusCode).toBe(401);
    // Current behavior: the NotAuthenticated thrown inside the try is caught and
    // rewrapped, so the message is the generic invalid-token one.
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });

  it('stops authenticating a token whose user was removed', async () => {
    const { user, token } = await createUserWithToken(app);
    const em = await getEm();
    await em.nativeDelete(User, { id: user.id });

    const res = await me(bearer(token));
    expect(res.statusCode).toBe(401);
  });
});
