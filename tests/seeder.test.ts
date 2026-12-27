import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, cleanDatabase, closeTestOrm, createUser, getEm } from './helpers.js';

// O env é lido quando o módulo carrega, então as credenciais do admin entram antes dos imports.
const ADMIN = vi.hoisted(() => {
  const creds = { email: 'seeded-admin@example.com', password: 'Seed#Admin1234' };
  process.env.ADMIN_EMAIL = creds.email;
  process.env.ADMIN_PASSWORD = creds.password;
  return creds;
});

import { User } from '../src/modules/user/user.entity.js';
import { AdminSeeder, loadAdminCredentials } from '../src/seeders/AdminSeeder.js';

let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => { await cleanDatabase(); });

const runSeeder = () => app.db.orm.seeder.seed(AdminSeeder);
const authenticate = (email: string, password: string) =>
  app.inject({ method: 'POST', url: '/auth/authenticate', payload: { email, password } });

describe('AdminSeeder', () => {
  it('creates an active admin that can authenticate with the env credentials', async () => {
    await runSeeder();

    const res = await authenticate(ADMIN.email, ADMIN.password);
    expect(res.statusCode).toBe(200);

    const saved = await (await getEm()).findOneOrFail(User, { email: ADMIN.email });
    expect(saved.is_admin).toBe(true);
    expect(saved.active).toBe(true);
    expect(saved.password).not.toBe(ADMIN.password);
  });

  it('can run again without duplicating the admin or failing', async () => {
    await runSeeder();
    await expect(runSeeder()).resolves.toBeUndefined();

    expect(await (await getEm()).count(User, { email: ADMIN.email })).toBe(1);
    expect((await authenticate(ADMIN.email, ADMIN.password)).statusCode).toBe(200);
  });

  it('leaves an existing user with the same e-mail untouched', async () => {
    const existing = await createUser({ email: ADMIN.email, full_name: 'Someone Else', active: false, is_admin: false });
    const before = await (await getEm()).findOneOrFail(User, { id: existing.id });

    await runSeeder();

    const em = await getEm();
    expect(await em.count(User, { email: ADMIN.email })).toBe(1);
    const after = await em.findOneOrFail(User, { id: existing.id });
    expect(after.password).toBe(before.password);
    expect(after.is_admin).toBe(false);
    expect(after.active).toBe(false);
    expect(after.full_name).toBe('Someone Else');
    expect((await authenticate(ADMIN.email, ADMIN.password)).statusCode).toBe(401);
  });
});

describe('loadAdminCredentials', () => {
  it('accepts valid credentials', () => {
    expect(loadAdminCredentials({ ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password }))
      .toEqual({ email: ADMIN.email, password: ADMIN.password });
  });

  it('fails clearly when a variable is missing', () => {
    expect(() => loadAdminCredentials({ ADMIN_PASSWORD: ADMIN.password })).toThrow(/ADMIN_EMAIL/);
    expect(() => loadAdminCredentials({ ADMIN_EMAIL: ADMIN.email })).toThrow(/ADMIN_PASSWORD/);
  });

  it('rejects a password that breaks the API password policy', () => {
    expect(() => loadAdminCredentials({ ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: 'weakpass' }))
      .toThrow(/ADMIN_PASSWORD/);
  });
});
