import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import {
  DEFAULT_PASSWORD, bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken, createRole,
  createUser, getEm,
} from './helpers.js';
import { User } from '../src/infrastructure/mikro-orm/index.js';

let app: FastifyInstance;
let token: string;
let admin: Awaited<ReturnType<typeof createAdminWithToken>>['user'];

beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  ({ user: admin, token } = await createAdminWithToken(app, { full_name: 'Admin', email: 'admin@example.com' }));
});

const call = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
  app.inject({ method, url, headers: bearer(token), ...(payload ? { payload } : {}) });

const validBody = (overrides: object = {}) => ({
  full_name: 'New Person', email: 'new@example.com', password: DEFAULT_PASSWORD, ...overrides,
});

describe('GET /users', () => {
  it('returns pagination metadata and minimal users', async () => {
    await createUser({ full_name: 'Bob', email: 'bob@example.com' });
    const res = await call('GET', '/users');

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ page: 1, size: 10, total_items: 2, total_pages: 1 });
    expect(body.result).toHaveLength(2);
    expect(body.result.find((u: any) => u.email === 'bob@example.com')).toEqual({
      id: expect.any(String), full_name: 'Bob', email: 'bob@example.com', active: true, is_admin: false,
    });
  });

  it('paginates with page and size', async () => {
    for (const n of ['a', 'b', 'c', 'd']) await createUser({ full_name: n, email: `${n}@example.com` });
    // 5 users in total (4 + admin), size 2 -> 3 pages
    const res = await call('GET', '/users?page=3&size=2&ording=email');

    expect(res.json()).toMatchObject({ page: 3, size: 2, total_items: 5, total_pages: 3 });
    expect(res.json().result.map((u: any) => u.email)).toEqual(['d@example.com']);
  });

  it('orders ascending by a field and descending with a "-" prefix', async () => {
    await createUser({ full_name: 'Carla', email: 'carla@example.com' });
    await createUser({ full_name: 'Beto', email: 'beto@example.com' });

    const asc = await call('GET', '/users?ording=full_name');
    expect(asc.json().result.map((u: any) => u.full_name)).toEqual(['Admin', 'Beto', 'Carla']);

    const desc = await call('GET', '/users?ording=-full_name');
    expect(desc.json().result.map((u: any) => u.full_name)).toEqual(['Carla', 'Beto', 'Admin']);
  });

  it('filters by exact email', async () => {
    await createUser({ email: 'target@example.com' });
    await createUser({ email: 'other@example.com' });
    const res = await call('GET', '/users?email=target@example.com');

    expect(res.json().total_items).toBe(1);
    expect(res.json().result[0].email).toBe('target@example.com');
  });

  it('filters by active=true', async () => {
    await createUser({ email: 'off@example.com', active: false });
    const res = await call('GET', '/users?active=true');

    expect(res.json().result.map((u: any) => u.email)).toEqual(['admin@example.com']);
  });

  it('KNOWN BUG: ?active=false filters as true (z.coerce.boolean turns the string "false" into true)', async () => {
    // Bug conhecido e fora do escopo da refatoração: o comportamento esperado seria listar só inativos.
    await createUser({ email: 'off@example.com', active: false });
    const res = await call('GET', '/users?active=false');

    expect(res.statusCode).toBe(200);
    expect(res.json().result.map((u: any) => u.email)).toEqual(['admin@example.com']);
    expect(res.json().result.every((u: any) => u.active === true)).toBe(true);
  });

  it('filters by full_name_contains ignoring case', async () => {
    await createUser({ full_name: 'Maria Silva', email: 'maria@example.com' });
    await createUser({ full_name: 'João Souza', email: 'joao@example.com' });
    const res = await call('GET', '/users?full_name_contains=SILV');

    expect(res.json().result.map((u: any) => u.email)).toEqual(['maria@example.com']);
  });
});

describe('POST /users', () => {
  it('creates a user and returns 201 with roles, without the password', async () => {
    const res = await call('POST', '/users', validBody());

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({
      id: expect.any(String), full_name: 'New Person', email: 'new@example.com',
      active: true, is_admin: false, roles: [],
    });
    const em = await getEm();
    const saved = await em.findOneOrFail(User, { email: 'new@example.com' });
    expect(saved.password).not.toBe(DEFAULT_PASSWORD);
    expect(await argon2.verify(saved.password, DEFAULT_PASSWORD)).toBe(true);
  });

  it('honors active and is_admin from the body', async () => {
    const res = await call('POST', '/users', validBody({ active: false, is_admin: true }));
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ active: false, is_admin: true });
  });

  it('associates the roles given in role_ids', async () => {
    const r1 = await createRole({ name: 'editor' });
    const r2 = await createRole({ name: 'viewer' });
    const res = await call('POST', '/users', validBody({ role_ids: [r1.id, r2.id] }));

    expect(res.statusCode).toBe(201);
    expect(res.json().roles).toHaveLength(2);
    expect(res.json().roles).toEqual(expect.arrayContaining([
      { id: r1.id, name: 'editor' }, { id: r2.id, name: 'viewer' },
    ]));
    const got = await call('GET', `/users/${res.json().id}`);
    expect(got.json().roles).toHaveLength(2);
  });

  it('ignores role_ids that do not exist, without an error', async () => {
    // Records current behavior: unknown role ids are silently dropped (em.find with $in), no 4xx.
    const role = await createRole({ name: 'editor' });
    const res = await call('POST', '/users', validBody({ role_ids: [role.id, randomUUID()] }));

    expect(res.statusCode).toBe(201);
    expect(res.json().roles).toEqual([{ id: role.id, name: 'editor' }]);

    const patched = await call('PATCH', `/users/${res.json().id}`, { role_ids: [randomUUID()] });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().roles).toEqual([]);
  });

  it.each([
    ['too short', 'Ab1!xyz'],
    ['missing uppercase', 'passw0rd!x'],
    ['missing lowercase', 'PASSW0RD!X'],
    ['missing digit', 'Password!x'],
    ['missing special character', 'Passw0rdxx'],
  ])('returns 422 for a weak password (%s)', async (_label, password) => {
    const res = await call('POST', '/users', validBody({ password }));
    expect(res.statusCode).toBe(422);
    const em = await getEm();
    expect(await em.count(User, { email: 'new@example.com' })).toBe(0);
  });

  it('returns 409 User email already exists for a duplicate e-mail', async () => {
    const res = await call('POST', '/users', validBody({ email: admin.email }));
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ message: 'User email already exists' });
  });
});

describe('GET /users/:id', () => {
  it('returns the user with its roles', async () => {
    const role = await createRole({ name: 'editor' });
    const user = await createUser({ full_name: 'Bob', email: 'bob@example.com', roleIds: [role.id] });
    const res = await call('GET', `/users/${user.id}`);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: user.id, full_name: 'Bob', email: 'bob@example.com', active: true, is_admin: false,
      roles: [{ id: role.id, name: 'editor' }],
    });
  });

  it('returns 404 User not found for an unknown id', async () => {
    const res = await call('GET', `/users/${randomUUID()}`);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'User not found' });
  });
});

describe('PATCH /users/:id', () => {
  it('updates only the fields sent', async () => {
    const user = await createUser({ full_name: 'Bob', email: 'bob@example.com' });
    const res = await call('PATCH', `/users/${user.id}`, { full_name: 'Robert' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: user.id, full_name: 'Robert', email: 'bob@example.com', active: true, is_admin: false, roles: [],
    });
    const em = await getEm();
    const saved = await em.findOneOrFail(User, { id: user.id });
    expect(await argon2.verify(saved.password, DEFAULT_PASSWORD)).toBe(true);
  });

  it('updates email, active and is_admin', async () => {
    const user = await createUser({ email: 'bob@example.com' });
    const res = await call('PATCH', `/users/${user.id}`, { email: 'robert@example.com', active: false, is_admin: true });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ email: 'robert@example.com', active: false, is_admin: true });
  });

  it('accepts the user\'s own current e-mail', async () => {
    const user = await createUser({ email: 'bob@example.com' });
    const res = await call('PATCH', `/users/${user.id}`, { email: 'bob@example.com' });
    expect(res.statusCode).toBe(200);
  });

  it('returns 409 when changing to an e-mail that already exists', async () => {
    const user = await createUser({ email: 'bob@example.com' });
    const res = await call('PATCH', `/users/${user.id}`, { email: admin.email });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ message: 'User email already exists' });
  });

  it('replaces the whole set of roles with role_ids', async () => {
    const r1 = await createRole({ name: 'editor' });
    const r2 = await createRole({ name: 'viewer' });
    const user = await createUser({ roleIds: [r1.id] });
    const res = await call('PATCH', `/users/${user.id}`, { role_ids: [r2.id] });

    expect(res.statusCode).toBe(200);
    expect(res.json().roles).toEqual([{ id: r2.id, name: 'viewer' }]);
    const got = await call('GET', `/users/${user.id}`);
    expect(got.json().roles).toEqual([{ id: r2.id, name: 'viewer' }]);
  });

  it('clears the roles with an empty role_ids', async () => {
    const r1 = await createRole();
    const user = await createUser({ roleIds: [r1.id] });
    const res = await call('PATCH', `/users/${user.id}`, { role_ids: [] });
    expect(res.json().roles).toEqual([]);
  });

  it('keeps the roles when role_ids is omitted', async () => {
    const r1 = await createRole({ name: 'editor' });
    const user = await createUser({ roleIds: [r1.id] });
    const res = await call('PATCH', `/users/${user.id}`, { full_name: 'Renamed' });
    expect(res.json().roles).toEqual([{ id: r1.id, name: 'editor' }]);
  });

  it('returns 404 User not found for an unknown id', async () => {
    const res = await call('PATCH', `/users/${randomUUID()}`, { full_name: 'Nobody' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'User not found' });
  });
});

describe('DELETE /users/:id', () => {
  it('returns 204 and the user no longer exists', async () => {
    const user = await createUser();
    const res = await call('DELETE', `/users/${user.id}`);

    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    const after = await call('GET', `/users/${user.id}`);
    expect(after.statusCode).toBe(404);
    expect(after.json()).toEqual({ message: 'User not found' });
    const em = await getEm();
    expect(await em.count(User, { id: user.id })).toBe(0);
  });

  it('returns 404 User not found for an unknown id', async () => {
    const res = await call('DELETE', `/users/${randomUUID()}`);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'User not found' });
  });
});
