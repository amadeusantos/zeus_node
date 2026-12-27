import type { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../modules/user/user.entity.js';
import { hashPassword } from '../modules/user/user.password.js';
import { PasswordSchema } from '../modules/user/user.schemas.js';

const AdminCredentialsSchema = z.object({
  ADMIN_EMAIL: z.email({ error: 'ADMIN_EMAIL is required and must be a valid e-mail' }).max(256),
  ADMIN_PASSWORD: PasswordSchema,
});

export interface AdminCredentials {
  email: string;
  password: string;
}

/** Valida `ADMIN_EMAIL` e `ADMIN_PASSWORD` (senha com a mesma política da API) ou lança um erro claro. */
export function loadAdminCredentials(source: { ADMIN_EMAIL?: string | undefined; ADMIN_PASSWORD?: string | undefined }): AdminCredentials {
  const parsed = AdminCredentialsSchema.safeParse(source);

  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Cannot seed the admin user, check ADMIN_EMAIL and ADMIN_PASSWORD in the environment (${problems})`);
  }

  return { email: parsed.data.ADMIN_EMAIL, password: parsed.data.ADMIN_PASSWORD };
}

/** Cria o admin inicial. Se já existe um usuário com o `ADMIN_EMAIL`, não altera nada. */
export class AdminSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const { email, password } = loadAdminCredentials(env);

    if (await em.findOne(User, { email })) {
      console.log(`Admin user ${email} already exists, nothing to do.`);
      return;
    }

    em.create(User, {
      full_name: 'Admin',
      email,
      password: await hashPassword(password),
      active: true,
      is_admin: true,
    });
    await em.flush();
    console.log(`Admin user ${email} created.`);
  }
}
