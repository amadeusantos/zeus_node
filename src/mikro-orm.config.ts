import { defineConfig } from '@mikro-orm/postgresql';
import { Migrator } from '@mikro-orm/migrations';
import { SeedManager } from '@mikro-orm/seeder';
import { User } from './modules/user/user.entity.js';
import { Role } from './modules/role/role.entity.js';
import { BaseEntity } from './modules/common/base.entity.js';
import { env } from './config/env.js';

export default defineConfig({
  entities: [BaseEntity, User, Role],
  dbName: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  host: env.DB_HOST,
  port: env.DB_PORT,
  pool: { max: env.DB_POOL_SIZE },
  extensions: [Migrator, SeedManager],
  migrations: {
    path: 'dist/migrations',
    pathTs: 'src/migrations',
    snapshot: false,
  },
  seeder: {
    path: 'dist/seeders',
    pathTs: 'src/seeders',
  },
  debug: env.NODE_ENV === 'dev',
});
