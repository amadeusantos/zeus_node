import { randomBytes, randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { MikroORM, type EntityManager } from '@mikro-orm/core';
import type { FastifyInstance } from 'fastify';
import config from '../src/infrastructure/mikro-orm/mikro-orm.config.js';
import { User, Role } from '../src/infrastructure/mikro-orm/index.js';
import { setupApp } from '../src/app.js';
import { assertTestDatabase } from './guard.js';

/**
 * Senhas geradas a cada execução, e não literais, para não ficarem hardcoded no repositório.
 * O prefixo `Aa1!` garante maiúscula, minúscula, dígito e especial (política da API).
 */
const generatePassword = () => `Aa1!${randomBytes(12).toString('base64url')}`;

export const DEFAULT_PASSWORD = generatePassword();
export const WRONG_PASSWORD = generatePassword();

let orm: MikroORM | undefined;
let ownsOrm = false;

/**
 * ORM usado pelos testes para preparar e limpar dados. Reaproveita o ORM do app
 * (`buildApp`): as entidades (`defineEntity`) são singletons de módulo, e um segundo
 * `MikroORM.init` no mesmo processo faz o metadata das entidades apontar para o ORM
 * errado, e o `em.remove()` do app deixa de gerar o DELETE (veja tests/delete.test.ts).
 */
async function getOrm() {
  if (!orm) {
    orm = await MikroORM.init(config);
    ownsOrm = true;
  }
  return orm;
}

export async function getEm(): Promise<EntityManager> {
  return (await getOrm()).em.fork();
}

/** Cria o app do zero (sem listen). Lembre de chamar `app.close()` no afterAll. */
export async function buildApp(options: { beforeReady?: (app: FastifyInstance) => void | Promise<void> } = {}) {
  const app = await setupApp();
  await options.beforeReady?.(app);
  await app.ready();
  if (!orm) {
    orm = (app as unknown as { orm: MikroORM }).orm;
    ownsOrm = false;
  }
  return app;
}

export async function cleanDatabase() {
  assertTestDatabase();
  const o = await getOrm();
  await o.em.getConnection().execute('TRUNCATE TABLE user_roles, users, roles RESTART IDENTITY CASCADE');
}

export async function closeTestOrm() {
  // O ORM do app é fechado por `app.close()`.
  if (ownsOrm) await orm?.close();
  orm = undefined;
  ownsOrm = false;
}

type UserOverrides = Partial<{
  full_name: string;
  email: string;
  password: string;
  active: boolean;
  is_admin: boolean;
  roleIds: string[];
}>;

export async function createRole(overrides: Partial<{ name: string; description: string; active: boolean }> = {}) {
  const em = await getEm();
  const role = em.create(Role, {
    name: overrides.name ?? `role-${randomUUID()}`,
    description: overrides.description ?? 'test role',
    active: overrides.active ?? true,
  });
  await em.flush();
  return role;
}

export async function createUser(overrides: UserOverrides = {}) {
  const em = await getEm();
  const password = overrides.password ?? DEFAULT_PASSWORD;
  const user = em.create(User, {
    full_name: overrides.full_name ?? 'Test User',
    email: overrides.email ?? `${randomUUID()}@example.com`,
    password: await argon2.hash(password),
    active: overrides.active ?? true,
    is_admin: overrides.is_admin ?? false,
  });
  if (overrides.roleIds?.length) {
    const roles = await em.find(Role, { id: { $in: overrides.roleIds } });
    user.roles.set(roles);
  }
  await em.flush();
  return { id: user.id, email: user.email, password, full_name: user.full_name };
}

export const createAdmin = (overrides: UserOverrides = {}) => createUser({ ...overrides, is_admin: true });

/** Faz login por POST /auth/authenticate e devolve o access_token. */
export async function login(app: FastifyInstance, email: string, password: string) {
  const res = await app.inject({ method: 'POST', url: '/auth/authenticate', payload: { email, password } });
  if (res.statusCode !== 200) throw new Error(`login failed: ${res.statusCode} ${res.body}`);
  return res.json().access_token as string;
}

export async function createAdminWithToken(app: FastifyInstance, overrides: UserOverrides = {}) {
  const user = await createAdmin(overrides);
  return { user, token: await login(app, user.email, user.password) };
}

export async function createUserWithToken(app: FastifyInstance, overrides: UserOverrides = {}) {
  const user = await createUser(overrides);
  return { user, token: await login(app, user.email, user.password) };
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

/** Marca o usuário como inativo direto no banco. */
export async function deactivateUser(id: string) {
  const em = await getEm();
  await em.nativeUpdate(User, { id }, { active: false });
}

/** Remove o usuário direto no banco. */
export async function removeUser(id: string) {
  const em = await getEm();
  await em.nativeDelete(User, { id });
}

/** True se a senha está salva como hash argon2 (nunca em texto puro) e confere com `password`. */
export async function isPasswordHashed(userId: string, password: string) {
  const em = await getEm();
  const saved = await em.findOneOrFail(User, { id: userId });
  return saved.password !== password && (await argon2.verify(saved.password, password));
}
