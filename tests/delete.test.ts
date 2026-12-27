import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken, createRole, createUser, getEm } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => { await cleanDatabase(); });

describe('DELETE /users/:id', () => {
  it('removes the user: 204, then GET by id is 404', async () => {
    const { token } = await createAdminWithToken(app);
    const target = await createUser();

    const del = await app.inject({ method: 'DELETE', url: `/users/${target.id}`, headers: bearer(token) });
    expect(del.statusCode).toBe(204);

    const get = await app.inject({ method: 'GET', url: `/users/${target.id}`, headers: bearer(token) });
    expect(get.statusCode).toBe(404);
    expect(get.json()).toEqual({ message: 'User not found' });
  });

  it('removes the user_roles rows but keeps the roles', async () => {
    const { token } = await createAdminWithToken(app);
    const role = await createRole();
    const target = await createUser({ roleIds: [role.id] });

    const del = await app.inject({ method: 'DELETE', url: `/users/${target.id}`, headers: bearer(token) });
    expect(del.statusCode).toBe(204);

    const rows = await (await getEm()).getConnection().execute('select * from user_roles where users_id = ?', [target.id]);
    expect(rows).toHaveLength(0);
    const get = await app.inject({ method: 'GET', url: `/roles/${role.id}`, headers: bearer(token) });
    expect(get.statusCode).toBe(200);
  });
});

describe('DELETE /roles/:id', () => {
  it('removes the role: 204, then GET by id is 404', async () => {
    const { token } = await createAdminWithToken(app);
    const role = await createRole();

    const del = await app.inject({ method: 'DELETE', url: `/roles/${role.id}`, headers: bearer(token) });
    expect(del.statusCode).toBe(204);

    const get = await app.inject({ method: 'GET', url: `/roles/${role.id}`, headers: bearer(token) });
    expect(get.statusCode).toBe(404);
    expect(get.json()).toEqual({ message: 'Role not found.' });
  });
});
