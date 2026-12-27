import 'reflect-metadata';
import { MikroORM } from '@mikro-orm/core';

// Recria o schema do banco de teste uma vez por execução.
export default async function setup() {
  const { default: config } = await import('../src/infrastructure/mikro-orm/mikro-orm.config.js');
  const orm = await MikroORM.init(config);
  await orm.schema.refresh();
  await orm.close();
}
