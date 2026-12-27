import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { DEFAULT_PASSWORD, bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken, createUserWithToken } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => { await cleanDatabase(); });

const ID = '11111111-1111-4111-8111-111111111111';

// Bodies are valid on purpose: Fastify validates the request before running the
// preHandler, so an invalid body would answer 422 and hide a missing authorization.
const validUserBody = { full_name: 'Some One', email: 'some.one@example.com', password: DEFAULT_PASSWORD };
const validRoleBody = { name: 'some-role', description: 'some role' };

const routes: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; url: string; payload?: object }[] = [
  { method: 'GET', url: '/users' },
  { method: 'POST', url: '/users', payload: validUserBody },
  { method: 'GET', url: `/users/${ID}` },
  { method: 'PATCH', url: `/users/${ID}`, payload: { full_name: 'Other Name' } },
  { method: 'DELETE', url: `/users/${ID}` },
  { method: 'GET', url: '/roles' },
  { method: 'POST', url: '/roles', payload: validRoleBody },
  { method: 'GET', url: `/roles/${ID}` },
  { method: 'PATCH', url: `/roles/${ID}`, payload: { description: 'changed' } },
  { method: 'DELETE', url: `/roles/${ID}` },
];

describe.each(routes)('$method $url', ({ method, url, payload }) => {
  const call = (headers?: Record<string, string>) =>
    app.inject({ method, url, ...(payload ? { payload } : {}), ...(headers ? { headers } : {}) });

  it('returns 401 Not authenticated without a token', async () => {
    const res = await call();
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Not authenticated' });
  });

  it('returns 401 Token is invalid or expired for an invalid token', async () => {
    const res = await call(bearer('not.a.token'));
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });

  it('returns 403 User not authorized for a non-admin user', async () => {
    const { token } = await createUserWithToken(app);
    const res = await call(bearer(token));
    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({ message: 'User not authorized' });
  });

  it('lets an admin through (neither 401 nor 403)', async () => {
    const { token } = await createAdminWithToken(app);
    const res = await call(bearer(token));
    expect(res.statusCode).not.toBe(401);
    expect(res.statusCode).not.toBe(403);
  });
});
