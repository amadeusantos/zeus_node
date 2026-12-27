import { MikroORM } from '@mikro-orm/core';
import { assertTestDatabase } from './guard.js';

// Recria o schema do banco de teste uma vez por execução: derruba tudo (inclusive a
// tabela de controle das migrations) e reaplica as migrations em src/migrations.
export default async function setup() {
  assertTestDatabase();
  const { default: config } = await import('../src/mikro-orm.config.js');
  const orm = await MikroORM.init(config);
  await orm.schema.drop({ dropMigrationsTable: true });
  await orm.migrator.up();
  await orm.close();
}
