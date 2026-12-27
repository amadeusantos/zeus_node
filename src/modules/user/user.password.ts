import argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { env } from '../../config/env.js';

/** Hash argon2 usado para todas as senhas (UserService e seeder do admin). */
export function hashPassword(password: string) {
  return argon2.hash(password, { salt: randomBytes(env.ARGON2_SALT_LENGTH) });
}
