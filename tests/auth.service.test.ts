import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, cleanDatabase, closeTestOrm, createRole, createUser, DEFAULT_PASSWORD, WRONG_PASSWORD } from './helpers.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { InvalidCredentialsError, UserInactiveError } from '../src/modules/auth/auth.errors.js';
import { User } from '../src/modules/user/user.entity.js';
import { AppError } from '../src/modules/common/errors.js';

let app: FastifyInstance;
let service: AuthService;

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  const em = app.db.orm.em.fork();
  service = new AuthService(em.getRepository(User));
});

describe('AuthService.authenticate', () => {
  it('returns the user for valid credentials', async () => {
    const created = await createUser({ email: 'ok@example.com' });

    const user = await service.authenticate('ok@example.com', DEFAULT_PASSWORD);

    expect(user.id).toBe(created.id);
  });

  it('rejects an unknown email with 401', async () => {
    const err = await service.authenticate('nobody@example.com', DEFAULT_PASSWORD).catch((e) => e);

    expect(err).toBeInstanceOf(InvalidCredentialsError);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
  });

  it('rejects a wrong password with the same error as an unknown email', async () => {
    await createUser({ email: 'ok@example.com' });

    const wrongPassword = await service.authenticate('ok@example.com', WRONG_PASSWORD).catch((e) => e);
    const unknownEmail = await service.authenticate('nobody@example.com', WRONG_PASSWORD).catch((e) => e);

    expect(wrongPassword).toBeInstanceOf(InvalidCredentialsError);
    expect(wrongPassword).toMatchObject({ statusCode: unknownEmail.statusCode, message: unknownEmail.message });
  });

  it('rejects an inactive user with the right password with 403', async () => {
    await createUser({ email: 'off@example.com', active: false });

    const err = await service.authenticate('off@example.com', DEFAULT_PASSWORD).catch((e) => e);

    expect(err).toBeInstanceOf(UserInactiveError);
    expect(err).toMatchObject({ statusCode: 403, message: 'User account is inactive' });
  });

  it('checks the password before the active flag (inactive + wrong password is 401)', async () => {
    await createUser({ email: 'off@example.com', active: false });

    const err = await service.authenticate('off@example.com', WRONG_PASSWORD).catch((e) => e);

    expect(err).toBeInstanceOf(InvalidCredentialsError);
    expect(err).toMatchObject({ statusCode: 401 });
  });
});

describe('AuthService.loadPrincipal', () => {
  it('loads the principal with only the active roles as { id, name }', async () => {
    const active = await createRole({ name: 'role-active', active: true });
    const inactive = await createRole({ name: 'role-inactive', active: false });
    const created = await createUser({ full_name: 'Ana', email: 'ana@example.com', is_admin: true, roleIds: [active.id, inactive.id] });

    const principal = await service.loadPrincipal(created.id);

    expect(principal).toEqual({
      id: created.id,
      full_name: 'Ana',
      email: 'ana@example.com',
      is_admin: true,
      roles: [{ id: active.id, name: 'role-active' }],
    });
  });

  it('does not expose the password', async () => {
    const created = await createUser();

    const principal = await service.loadPrincipal(created.id);

    expect(principal).not.toHaveProperty('password');
  });

  it('returns null for an inactive user', async () => {
    const created = await createUser({ active: false });

    expect(await service.loadPrincipal(created.id)).toBeNull();
  });

  it('returns null for a user that does not exist', async () => {
    expect(await service.loadPrincipal(MISSING_ID)).toBeNull();
  });
});
