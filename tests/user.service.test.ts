import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import argon2 from 'argon2';
import type { FastifyInstance } from 'fastify';
import type { EntityManager } from '@mikro-orm/core';
import { buildApp, cleanDatabase, closeTestOrm, createRole, DEFAULT_PASSWORD } from './helpers.js';
import { UserService, type UserCreateInput } from '../src/modules/user/user.service.js';
import { UserEmailAlreadyExistsError, UserNotFoundError } from '../src/modules/user/user.errors.js';
import { User } from '../src/modules/user/user.entity.js';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { AppError } from '../src/modules/common/errors.js';

let app: FastifyInstance;
let em: EntityManager;
let service: UserService;

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  em = app.db.orm.em.fork();
  service = new UserService(em.getRepository(User), em);
});

const input = (overrides: Partial<UserCreateInput> = {}): UserCreateInput => ({
  full_name: 'Test User',
  email: 'user@example.com',
  password: DEFAULT_PASSWORD,
  active: true,
  is_admin: false,
  ...overrides,
});

const load = (id: string) => app.db.orm.em.fork().findOneOrFail(User, { id }, { populate: ['roles'] });
const roleNames = (user: { roles: { getItems(): { name: string }[] } }) => user.roles.getItems().map((r) => r.name).sort();

describe('UserService.create', () => {
  it('persists the user', async () => {
    const user = await service.create(input());

    const saved = await load(user.id);
    expect(saved).toMatchObject({ full_name: 'Test User', email: 'user@example.com', active: true, is_admin: false });
  });

  it('fills created_at and updated_at on creation', async () => {
    const before = Date.now();
    const user = await service.create(input());

    const saved = await load(user.id);
    expect(saved.created_at).toBeInstanceOf(Date);
    expect(saved.updated_at).toBeInstanceOf(Date);
    expect(saved.created_at.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(saved.updated_at.getTime()).toBeGreaterThanOrEqual(saved.created_at.getTime() - 1000);
  });

  it('stores the password as an argon2 hash, never in plain text', async () => {
    const user = await service.create(input());

    const saved = await load(user.id);
    expect(saved.password).not.toBe(DEFAULT_PASSWORD);
    expect(saved.password.startsWith('$argon2')).toBe(true);
    expect(await argon2.verify(saved.password, DEFAULT_PASSWORD)).toBe(true);
  });

  it('rejects a duplicated email with 409', async () => {
    await service.create(input());

    const err = await service.create(input({ full_name: 'Other' })).catch((e) => e);
    expect(err).toBeInstanceOf(UserEmailAlreadyExistsError);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode: 409, message: 'User email already exists' });
  });

  it('attaches the given roles', async () => {
    const a = await createRole({ name: 'role-a' });
    const b = await createRole({ name: 'role-b' });

    const user = await service.create(input({ role_ids: [a.id, b.id] }));

    expect(roleNames(await load(user.id))).toEqual(['role-a', 'role-b']);
  });

  it('ignores role ids that do not exist', async () => {
    const a = await createRole({ name: 'role-a' });

    const user = await service.create(input({ role_ids: [a.id, MISSING_ID] }));

    expect(roleNames(await load(user.id))).toEqual(['role-a']);
  });

  it('creates a user with roles in a single flush', async () => {
    const a = await createRole({ name: 'role-a' });
    const flush = vi.spyOn(em, 'flush');

    await service.create(input({ role_ids: [a.id] }));

    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('creates no user when the roles cannot be attached', async () => {
    const a = await createRole({ name: 'role-a' });
    vi.spyOn(em, 'find').mockRejectedValueOnce(new Error('boom'));

    await expect(service.create(input({ role_ids: [a.id] }))).rejects.toThrow('boom');

    expect(await app.db.orm.em.fork().count(User)).toBe(0);
  });
});

describe('UserService.getById', () => {
  it('returns the user with its roles', async () => {
    const a = await createRole({ name: 'role-a' });
    const created = await service.create(input({ role_ids: [a.id] }));

    const user = await service.getById(created.id);

    expect(user.email).toBe('user@example.com');
    expect(roleNames(user)).toEqual(['role-a']);
  });

  it('throws 404 when the user does not exist', async () => {
    const err = await service.getById(MISSING_ID).catch((e) => e);

    expect(err).toBeInstanceOf(UserNotFoundError);
    expect(err).toMatchObject({ statusCode: 404, message: 'User not found' });
  });
});

describe('UserService.update', () => {
  it('updates only the given fields', async () => {
    const created = await service.create(input());

    await service.update(created.id, { full_name: 'New Name' });

    const saved = await load(created.id);
    expect(saved).toMatchObject({ full_name: 'New Name', email: 'user@example.com', active: true });
    expect(await argon2.verify(saved.password, DEFAULT_PASSWORD)).toBe(true);
  });

  it('refreshes updated_at and keeps created_at', async () => {
    const created = await service.create(input());
    const before = await load(created.id);
    await new Promise((resolve) => setTimeout(resolve, 20));

    await service.update(created.id, { full_name: 'New Name' });

    const after = await load(created.id);
    expect(after.created_at.getTime()).toBe(before.created_at.getTime());
    expect(after.updated_at.getTime()).toBeGreaterThan(before.updated_at.getTime());
  });

  it('accepts the same email for the same user', async () => {
    const created = await service.create(input());

    await expect(service.update(created.id, { email: 'user@example.com', active: false }))
      .resolves.toMatchObject({ active: false });
  });

  it('changes the email when it is free', async () => {
    const created = await service.create(input());

    await service.update(created.id, { email: 'new@example.com' });

    expect((await load(created.id)).email).toBe('new@example.com');
  });

  it('rejects an email used by another user with 409', async () => {
    await service.create(input({ email: 'taken@example.com' }));
    const other = await service.create(input({ email: 'other@example.com' }));

    await expect(service.update(other.id, { email: 'taken@example.com' }))
      .rejects.toBeInstanceOf(UserEmailAlreadyExistsError);
    expect((await load(other.id)).email).toBe('other@example.com');
  });

  it('replaces the role set when role_ids is given', async () => {
    const a = await createRole({ name: 'role-a' });
    const b = await createRole({ name: 'role-b' });
    const created = await service.create(input({ role_ids: [a.id] }));

    await service.update(created.id, { role_ids: [b.id] });

    expect(roleNames(await load(created.id))).toEqual(['role-b']);
  });

  it('keeps the roles when role_ids is omitted', async () => {
    const a = await createRole({ name: 'role-a' });
    const created = await service.create(input({ role_ids: [a.id] }));

    await service.update(created.id, { full_name: 'New Name' });

    expect(roleNames(await load(created.id))).toEqual(['role-a']);
  });

  it('clears the roles when role_ids is empty', async () => {
    const a = await createRole({ name: 'role-a' });
    const created = await service.create(input({ role_ids: [a.id] }));

    await service.update(created.id, { role_ids: [] });

    expect(roleNames(await load(created.id))).toEqual([]);
  });

  it('ignores role ids that do not exist', async () => {
    const a = await createRole({ name: 'role-a' });
    const created = await service.create(input());

    await service.update(created.id, { role_ids: [a.id, MISSING_ID] });

    expect(roleNames(await load(created.id))).toEqual(['role-a']);
  });

  it('throws 404 when the user does not exist', async () => {
    await expect(service.update(MISSING_ID, { active: false })).rejects.toBeInstanceOf(UserNotFoundError);
  });
});

describe('UserService.remove', () => {
  it('deletes the user and its role links, keeping the roles', async () => {
    const a = await createRole({ name: 'role-a' });
    const created = await service.create(input({ role_ids: [a.id] }));

    await service.remove(created.id);

    const fork = app.db.orm.em.fork();
    expect(await fork.findOne(User, { id: created.id })).toBeNull();
    expect(await fork.getConnection().execute('select * from user_roles')).toHaveLength(0);
    expect(await fork.getConnection().execute('select id from roles')).toHaveLength(1);
  });

  it('throws 404 when the user does not exist', async () => {
    await expect(service.remove(MISSING_ID)).rejects.toBeInstanceOf(UserNotFoundError);
  });
});

describe('UserService.list', () => {
  beforeEach(async () => {
    await service.create(input({ full_name: 'Alice Silva', email: 'a@example.com', active: true }));
    await service.create(input({ full_name: 'Bob Souza', email: 'b@example.com', active: false }));
    await service.create(input({ full_name: 'Carla SILVA', email: 'c@example.com', active: true }));
  });

  it('returns the pagination envelope', async () => {
    const page = await service.list(1, 2, 'email');

    expect(page).toMatchObject({ page: 1, size: 2, total_items: 3, total_pages: 2 });
    expect(page.result.map((u) => u.email)).toEqual(['a@example.com', 'b@example.com']);
  });

  it('orders descending with a leading dash and honours the page offset', async () => {
    const page = await service.list(2, 2, '-email');

    expect(page.result.map((u) => u.email)).toEqual(['a@example.com']);
  });

  it('filters by exact email', async () => {
    const page = await service.list(1, 10, undefined, { email: 'b@example.com' });

    expect(page.result.map((u) => u.full_name)).toEqual(['Bob Souza']);
  });

  it('filters by active, including false', async () => {
    const inactive = await service.list(1, 10, undefined, { active: false });
    const active = await service.list(1, 10, undefined, { active: true });

    expect(inactive.result.map((u) => u.email)).toEqual(['b@example.com']);
    expect(active.total_items).toBe(2);
  });

  it('filters by full name containing the text, ignoring case', async () => {
    const page = await service.list(1, 10, 'email', { full_name_contains: 'silva' });

    expect(page.result.map((u) => u.email)).toEqual(['a@example.com', 'c@example.com']);
  });
});

describe('UserService concurrent email uniqueness (DB constraint)', () => {
  /** Faz a checagem prévia de e-mail "não ver" o registro, simulando a corrida entre a checagem e o flush. */
  const blindEmailCheck = () => {
    const repo = em.getRepository(User);
    const original = repo.findOne.bind(repo);
    vi.spyOn(repo, 'findOne').mockImplementation(((where: any, ...rest: any[]) =>
      where && typeof where === 'object' && 'email' in where ? Promise.resolve(null) : (original as any)(where, ...rest)) as any);
    return new UserService(repo, em);
  };

  it('create: translates the unique violation into UserEmailAlreadyExistsError', async () => {
    await service.create(input({ email: 'dup@example.com' }));
    const racing = blindEmailCheck();

    const promise = racing.create(input({ email: 'dup@example.com' }));

    await expect(promise).rejects.toBeInstanceOf(UserEmailAlreadyExistsError);
    await expect(promise).rejects.toMatchObject({ statusCode: 409 });
  });

  it('create: leaves the em usable after the failure', async () => {
    await service.create(input({ email: 'dup@example.com' }));
    const racing = blindEmailCheck();
    await expect(racing.create(input({ email: 'dup@example.com' }))).rejects.toBeInstanceOf(UserEmailAlreadyExistsError);

    await expect(racing.create(input({ email: 'other@example.com' }))).resolves.toMatchObject({ email: 'other@example.com' });
  });

  it('update: translates the unique violation into UserEmailAlreadyExistsError', async () => {
    await service.create(input({ email: 'taken@example.com' }));
    const other = await service.create(input({ email: 'other@example.com' }));
    const racing = blindEmailCheck();

    await expect(racing.update(other.id, { email: 'taken@example.com' })).rejects.toBeInstanceOf(UserEmailAlreadyExistsError);
  });

  it('does not turn another unique violation (primary key) into a 409', async () => {
    const first = await service.create(input({ email: 'a@example.com' }));
    const otherEm = app.db.orm.em.fork();
    const racing = new UserService(otherEm.getRepository(User), otherEm);
    const conflicting = { ...input({ email: 'b@example.com' }), id: first.id } as UserCreateInput;

    const err = await racing.create(conflicting).catch((e) => e);

    expect(err).not.toBeInstanceOf(UserEmailAlreadyExistsError);
    expect(err).not.toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(UniqueConstraintViolationException);
  });
});
