import { MikroORM, type EntityManager } from '@mikro-orm/core';
import config from './mikro-orm.config.js';
import { User, Role } from './infrastructure/mikro-orm/entities/index.js';

export async function initORM() {
  const orm = await MikroORM.init(config);

  return {
    orm,
    em: orm.em as EntityManager,
    user: orm.em.getRepository(User),
    role: orm.em.getRepository(Role),
  };
}

export type Services = Awaited<ReturnType<typeof initORM>>;
