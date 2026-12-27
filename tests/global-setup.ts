import 'reflect-metadata';
import { MikroORM } from '@mikro-orm/core';
import { assertTestDatabase } from './guard.js';

// Recria o schema do banco de teste uma vez por execução.
export default async function setup() {
  assertTestDatabase();
  const { default: config } = await import('../src/infrastructure/mikro-orm/mikro-orm.config.js');
  const orm = await MikroORM.init(config);
  await orm.schema.refresh();
  await orm.close();
}
