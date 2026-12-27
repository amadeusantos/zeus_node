import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken, createRole, createUser,
} from './helpers.js';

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

  it('filters by active=false, returning only inactive roles', async () => {
    await createRole({ name: 'on', active: true });
    await createRole({ name: 'off', active: false });

    const res = await call('GET', '/roles?active=false');
    expect(res.statusCode).toBe(200);
    expect(res.json().result.map((r: { name: string }) => r.name)).toEqual(['off']);
  });

  it.each(['talvez', '1', '0', 'yes', ''])('returns 422 for an invalid active value (%j)', async (value) => {
    const res = await call('GET', `/roles?active=${value}`);

    expect(res.statusCode).toBe(422);
    expect(Object.keys(res.json().details).sort()).toEqual(['issues', 'message', 'type']);
  });
});

describe('POST /roles', () => {
  it('creates a role and returns 201, defaulting active to true', async () => {
    const res = await call('POST', '/roles', { name: 'editor', description: 'can edit' });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(String), name: 'editor', description: 'can edit', active: true });

    const saved = await call('GET', `/roles/${res.json().id}`);
    expect(saved.json()).toEqual(res.json());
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
    expect((await call('GET', '/roles?name=editor')).json().total_items).toBe(1);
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
    const saved = await call('GET', `/roles/${role.id}`);
    expect(saved.json()).toEqual({ id: role.id, name: 'editor', description: 'new', active: false });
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
    expect((await call('GET', `/roles/${role.id}`)).json().name).toBe('editor');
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

    const get = await call('GET', `/roles/${role.id}`);
    expect(get.statusCode).toBe(404);
    expect(get.json()).toEqual({ message: 'Role not found.' });
  });

  it('removes a role still assigned to a user (current behavior, kept on purpose)', async () => {
    const role = await createRole();
    const user = await createUser({ roleIds: [role.id] });

    const del = await call('DELETE', `/roles/${role.id}`);
    expect(del.statusCode).toBe(204);
    expect((await call('GET', `/roles/${role.id}`)).statusCode).toBe(404);

    const res = await call('GET', `/users/${user.id}`);
    expect(res.statusCode).toBe(200);
    expect(res.json().roles).toEqual([]);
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
