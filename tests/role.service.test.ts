import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { EntityManager } from '@mikro-orm/core';
import { buildApp, cleanDatabase, closeTestOrm } from './helpers.js';
import { RoleService } from '../src/modules/role/role.service.js';
import { RoleNameAlreadyExistsError, RoleNotFoundError } from '../src/modules/role/role.errors.js';
import { Role } from '../src/modules/role/role.entity.js';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { AppError } from '../src/modules/common/errors.js';

let app: FastifyInstance;
let em: EntityManager;
let service: RoleService;

beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  em = app.db.orm.em.fork();
  service = new RoleService(em.getRepository(Role), em);
});

const input = (overrides: Partial<{ name: string; description: string; active: boolean }> = {}) => ({
  name: 'editor',
  description: 'can edit',
  active: true,
  ...overrides,
});

describe('RoleService.create', () => {
  it('persists the role', async () => {
    const role = await service.create(input());

    const saved = await app.db.orm.em.fork().findOneOrFail(Role, { id: role.id });
    expect(saved).toMatchObject({ name: 'editor', description: 'can edit', active: true });
  });

  it('fills created_at and updated_at on creation', async () => {
    const before = Date.now();
    const role = await service.create(input());

    const saved = await app.db.orm.em.fork().findOneOrFail(Role, { id: role.id });
    expect(saved.created_at).toBeInstanceOf(Date);
    expect(saved.updated_at).toBeInstanceOf(Date);
    expect(saved.created_at.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(saved.updated_at.getTime()).toBeGreaterThanOrEqual(saved.created_at.getTime() - 1000);
  });

  it('rejects a duplicated name with 409', async () => {
    await service.create(input());

    const err = await service.create(input()).catch((e) => e);
    expect(err).toBeInstanceOf(RoleNameAlreadyExistsError);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode: 409, message: 'Role name already exists.' });
  });
});

describe('RoleService.getById', () => {
  it('returns the role', async () => {
    const created = await service.create(input());
    expect((await service.getById(created.id)).name).toBe('editor');
  });

  it('throws 404 when the role does not exist', async () => {
    const err = await service.getById('00000000-0000-4000-8000-000000000000').catch((e) => e);
    expect(err).toBeInstanceOf(RoleNotFoundError);
    expect(err).toMatchObject({ statusCode: 404, message: 'Role not found.' });
  });
});

describe('RoleService.update', () => {
  it('updates only the given fields', async () => {
    const created = await service.create(input());

    await service.update(created.id, { description: 'new description' });

    const saved = await app.db.orm.em.fork().findOneOrFail(Role, { id: created.id });
    expect(saved).toMatchObject({ name: 'editor', description: 'new description', active: true });
  });

  it('refreshes updated_at and keeps created_at', async () => {
    const created = await service.create(input());
    const before = await app.db.orm.em.fork().findOneOrFail(Role, { id: created.id });
    await new Promise((resolve) => setTimeout(resolve, 20));

    await service.update(created.id, { description: 'changed' });

    const after = await app.db.orm.em.fork().findOneOrFail(Role, { id: created.id });
    expect(after.created_at.getTime()).toBe(before.created_at.getTime());
    expect(after.updated_at.getTime()).toBeGreaterThan(before.updated_at.getTime());
  });

  it('accepts the same name for the same role', async () => {
    const created = await service.create(input());
    await expect(service.update(created.id, { name: 'editor', active: false })).resolves.toMatchObject({ active: false });
  });

  it('rejects a name used by another role with 409', async () => {
    await service.create(input({ name: 'admin' }));
    const other = await service.create(input({ name: 'editor' }));

    await expect(service.update(other.id, { name: 'admin' })).rejects.toBeInstanceOf(RoleNameAlreadyExistsError);
  });

  it('throws 404 when the role does not exist', async () => {
    await expect(service.update('00000000-0000-4000-8000-000000000000', { active: false }))
      .rejects.toBeInstanceOf(RoleNotFoundError);
  });
});

describe('RoleService.remove', () => {
  it('deletes the role', async () => {
    const created = await service.create(input());

    await service.remove(created.id);

    expect(await app.db.orm.em.fork().findOne(Role, { id: created.id })).toBeNull();
  });

  it('throws 404 when the role does not exist', async () => {
    await expect(service.remove('00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(RoleNotFoundError);
  });
});

describe('RoleService.list', () => {
  beforeEach(async () => {
    await service.create(input({ name: 'a-role', active: true }));
    await service.create(input({ name: 'b-role', active: false }));
    await service.create(input({ name: 'c-role', active: true }));
  });

  it('returns the pagination envelope', async () => {
    const page = await service.list(1, 2, 'name');

    expect(page).toMatchObject({ page: 1, size: 2, total_items: 3, total_pages: 2 });
    expect(page.result.map((r) => r.name)).toEqual(['a-role', 'b-role']);
  });

  it('orders descending with a leading dash and honours the page offset', async () => {
    const page = await service.list(2, 2, '-name');

    expect(page.result.map((r) => r.name)).toEqual(['a-role']);
  });

  it('filters by exact name', async () => {
    const page = await service.list(1, 10, undefined, { name: 'b-role' });

    expect(page.total_items).toBe(1);
    expect(page.result[0]?.name).toBe('b-role');
  });

  it('filters by active, including false', async () => {
    const inactive = await service.list(1, 10, undefined, { active: false });
    const active = await service.list(1, 10, undefined, { active: true });

    expect(inactive.result.map((r) => r.name)).toEqual(['b-role']);
    expect(active.total_items).toBe(2);
  });
});

describe('RoleService concurrent name uniqueness (DB constraint)', () => {
  /** Faz a checagem prévia de nome "não ver" o registro, simulando a corrida entre a checagem e o flush. */
  const blindNameCheck = () => {
    const repo = em.getRepository(Role);
    const original = repo.findOne.bind(repo);
    vi.spyOn(repo, 'findOne').mockImplementation(((where: any, ...rest: any[]) =>
      where && typeof where === 'object' && 'name' in where ? Promise.resolve(null) : (original as any)(where, ...rest)) as any);
    return new RoleService(repo, em);
  };

  it('create: translates the unique violation into RoleNameAlreadyExistsError', async () => {
    await service.create(input({ name: 'dup' }));
    const racing = blindNameCheck();

    const promise = racing.create(input({ name: 'dup' }));

    await expect(promise).rejects.toBeInstanceOf(RoleNameAlreadyExistsError);
    await expect(promise).rejects.toMatchObject({ statusCode: 409 });
  });

  it('create: leaves the em usable after the failure', async () => {
    await service.create(input({ name: 'dup' }));
    const racing = blindNameCheck();
    await expect(racing.create(input({ name: 'dup' }))).rejects.toBeInstanceOf(RoleNameAlreadyExistsError);

    await expect(racing.create(input({ name: 'other' }))).resolves.toMatchObject({ name: 'other' });
  });

  it('update: translates the unique violation into RoleNameAlreadyExistsError', async () => {
    await service.create(input({ name: 'taken' }));
    const other = await service.create(input({ name: 'other' }));
    const racing = blindNameCheck();

    await expect(racing.update(other.id, { name: 'taken' })).rejects.toBeInstanceOf(RoleNameAlreadyExistsError);
  });

  it('does not turn another unique violation (primary key) into a 409', async () => {
    const first = await service.create(input({ name: 'a' }));
    const otherEm = app.db.orm.em.fork();
    const racing = new RoleService(otherEm.getRepository(Role), otherEm);

    const err = await racing.create({ ...input({ name: 'b' }), id: first.id } as any).catch((e) => e);

    expect(err).not.toBeInstanceOf(RoleNameAlreadyExistsError);
    expect(err).not.toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(UniqueConstraintViolationException);
  });
});
