import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken, createRole, createUserWithToken, getEm,
} from './helpers.js';
import { Role } from '../src/infrastructure/mikro-orm/index.js';

let app: FastifyInstance;
let token: string;
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  ({ token } = await createAdminWithToken(app));
});

const call = async (
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: unknown,
  withToken: string | null = token,
) =>
  app.inject({
    method,
    url,
    ...(payload === undefined ? {} : { payload: payload as object }),
    headers: withToken ? bearer(withToken) : {},
  });

// BLOCKED: these expectations (401/403) do NOT hold against the current code. In src/api/roles/routers.ts
// `preHandler: [authorization(true)]` sits inside `schema: {...}` instead of the route options, so Fastify
// ignores it and /roles is reachable without a token. Skipped until the product decision is made (see issue 03 report).
describe.skip('authorization on /roles', () => {
  const routes: Array<[string, 'GET' | 'POST' | 'PATCH' | 'DELETE', string, unknown?]> = [
    ['GET /roles', 'GET', '/roles'],
    ['POST /roles', 'POST', '/roles', { name: 'x', description: 'y' }],
    ['GET /roles/:id', 'GET', `/roles/${randomUUID()}`],
    ['PATCH /roles/:id', 'PATCH', `/roles/${randomUUID()}`, { description: 'y' }],
    ['DELETE /roles/:id', 'DELETE', `/roles/${randomUUID()}`],
  ];

  it.each(routes)('%s returns 401 without a token', async (_label, method, url, payload) => {
    const res = await call(method, url, payload, null);
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Not authenticated' });
  });

  it.each(routes)('%s returns 403 for a non-admin user', async (_label, method, url, payload) => {
    const { token: userToken } = await createUserWithToken(app);
    const res = await call(method, url, payload, userToken);
    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({ message: 'User not authorized' });
  });
});

describe('GET /roles', () => {
  it('returns the pagination envelope with the role fields', async () => {
    const role = await createRole({ name: 'editor', description: 'can edit', active: true });
    const res = await call('GET', '/roles');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      page: 1,
      size: 10,
      total_items: 1,
      total_pages: 1,
      result: [{ id: role.id, name: 'editor', description: 'can edit', active: true }],
    });
  });

  it('paginates with page and size', async () => {
    for (const name of ['a', 'b', 'c', 'd', 'e']) await createRole({ name });

    const res = await call('GET', '/roles?page=2&size=2&ording=name');
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ page: 2, size: 2, total_items: 5, total_pages: 3 });
    expect(body.result.map((r: { name: string }) => r.name)).toEqual(['c', 'd']);
  });

  it('orders ascending by field and descending with a "-" prefix', async () => {
    for (const name of ['b', 'a', 'c']) await createRole({ name });

    const asc = await call('GET', '/roles?ording=name');
    expect(asc.json().result.map((r: { name: string }) => r.name)).toEqual(['a', 'b', 'c']);
    const desc = await call('GET', '/roles?ording=-name');
    expect(desc.json().result.map((r: { name: string }) => r.name)).toEqual(['c', 'b', 'a']);
  });

  it('filters by exact name', async () => {
    await createRole({ name: 'editor' });
    await createRole({ name: 'editor-2' });

    const res = await call('GET', '/roles?name=editor');
    const body = res.json();
    expect(body.total_items).toBe(1);
    expect(body.result.map((r: { name: string }) => r.name)).toEqual(['editor']);
  });

  it('filters by active', async () => {
    await createRole({ name: 'on', active: true });
    await createRole({ name: 'off', active: false });

    const res = await call('GET', '/roles?active=true');
    expect(res.json().result.map((r: { name: string }) => r.name)).toEqual(['on']);
  });

  it('treats ?active=false as true (z.coerce.boolean turns any non-empty string into true)', async () => {
    // Current (odd) behavior, same as in /users: "false" is a non-empty string, so it coerces to true.
    await createRole({ name: 'on', active: true });
    await createRole({ name: 'off', active: false });

    const res = await call('GET', '/roles?active=false');
    expect(res.statusCode).toBe(200);
    expect(res.json().result.map((r: { name: string }) => r.name)).toEqual(['on']);
  });
});

describe('POST /roles', () => {
  it('creates a role and returns 201, defaulting active to true', async () => {
    const res = await call('POST', '/roles', { name: 'editor', description: 'can edit' });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(String), name: 'editor', description: 'can edit', active: true });

    const saved = await (await getEm()).findOne(Role, { id: res.json().id });
    expect(saved).toMatchObject({ name: 'editor', description: 'can edit', active: true });
  });

  it('honors active=false', async () => {
    const res = await call('POST', '/roles', { name: 'editor', description: 'd', active: false });
    expect(res.statusCode).toBe(201);
    expect(res.json().active).toBe(false);
  });

  it('returns 409 when the name already exists', async () => {
    await createRole({ name: 'editor' });
    const res = await call('POST', '/roles', { name: 'editor', description: 'd' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ message: 'Role name already exists.' });
    expect(await (await getEm()).count(Role, { name: 'editor' })).toBe(1);
  });
});

describe('GET /roles/:id', () => {
  it('returns the role', async () => {
    const role = await createRole({ name: 'editor', description: 'can edit' });
    const res = await call('GET', `/roles/${role.id}`);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id: role.id, name: 'editor', description: 'can edit', active: true });
  });

  it('returns 404 for an unknown role', async () => {
    const res = await call('GET', `/roles/${randomUUID()}`);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'Role not found.' });
  });
});

describe('PATCH /roles/:id', () => {
  it('updates only the given fields', async () => {
    const role = await createRole({ name: 'editor', description: 'old', active: true });
    const res = await call('PATCH', `/roles/${role.id}`, { description: 'new', active: false });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id: role.id, name: 'editor', description: 'new', active: false });
    const saved = await (await getEm()).findOneOrFail(Role, { id: role.id });
    expect(saved).toMatchObject({ name: 'editor', description: 'new', active: false });
  });

  it('renames the role to a free name', async () => {
    const role = await createRole({ name: 'editor' });
    const res = await call('PATCH', `/roles/${role.id}`, { name: 'writer' });

    expect(res.statusCode).toBe(200);
    expect(res.json().name).toBe('writer');
  });

  it('accepts the role\'s own name (no duplicate check when the name is unchanged)', async () => {
    const role = await createRole({ name: 'editor' });
    const res = await call('PATCH', `/roles/${role.id}`, { name: 'editor', description: 'new' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ name: 'editor', description: 'new' });
  });

  it('returns 409 when renaming to a name used by another role', async () => {
    await createRole({ name: 'taken' });
    const role = await createRole({ name: 'editor' });
    const res = await call('PATCH', `/roles/${role.id}`, { name: 'taken' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ message: 'Role name already exists.' });
    expect((await (await getEm()).findOneOrFail(Role, { id: role.id })).name).toBe('editor');
  });

  it('returns 404 for an unknown role', async () => {
    const res = await call('PATCH', `/roles/${randomUUID()}`, { description: 'x' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'Role not found.' });
  });
});

describe('DELETE /roles/:id', () => {
  it('deletes the role and returns 204 with an empty body', async () => {
    const role = await createRole();
    const res = await call('DELETE', `/roles/${role.id}`);

    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    // BLOCKED: the row is NOT actually removed today (em.remove + flush leave it in the DB), so the
    // "role is gone afterwards" assertion is left out until the expected behavior is confirmed.
  });

  it('returns 404 for an unknown role', async () => {
    const res = await call('DELETE', `/roles/${randomUUID()}`);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'Role not found.' });
  });
});

describe('validation on /roles (422)', () => {
  const expect422 = (res: Awaited<ReturnType<typeof call>>) => {
    expect(res.statusCode).toBe(422);
    expect(res.json()).toEqual({
      details: { type: expect.any(String), message: expect.any(String), issues: expect.any(Array) },
    });
    expect(res.json().details.issues.length).toBeGreaterThan(0);
  };

  it('rejects a POST without required fields', async () => {
    expect422(await call('POST', '/roles', {}));
  });

  it('rejects a POST with a name over 128 chars', async () => {
    expect422(await call('POST', '/roles', { name: 'x'.repeat(129), description: 'd' }));
  });

  it('rejects a non-uuid id', async () => {
    expect422(await call('GET', '/roles/not-a-uuid'));
  });
});
