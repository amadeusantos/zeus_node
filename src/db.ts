import { MikroORM, type EntityManager } from '@mikro-orm/core';
import config from './mikro-orm.config.js';
import { User } from './infrastructure/mikro-orm/entities/index.js';
import { Role, type IRole } from './modules/role/role.entity.js';
import type { RoleRepository } from './modules/role/role.repository.js';

export async function initORM() {
  const orm = await MikroORM.init(config);

  return {
    orm,
    em: orm.em as EntityManager,
    user: orm.em.getRepository(User),
    role: orm.em.getRepository<IRole, RoleRepository>(Role),
  };
}

export type Services = Awaited<ReturnType<typeof initORM>>;
