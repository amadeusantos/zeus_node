import argon2 from 'argon2';
import type { UserRepository } from '../user/user.repository.js';
import type { IUser } from '../user/user.entity.js';
import { InvalidCredentialsError, UserInactiveError } from './auth.errors.js';
import { UserPrincipal } from './auth.schemas.js';

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  /** Verifica as credenciais. A senha é checada antes do `active`, e e-mail inexistente e senha errada dão o mesmo erro. */
  async authenticate(email: string, password: string): Promise<IUser> {
    const user = await this.users.findOne({ email });

    if (!user || !(await argon2.verify(user.password, password))) {
      throw new InvalidCredentialsError();
    }

    if (!user.active) {
      throw new UserInactiveError();
    }

    return user;
  }

  /** Carrega o principal de um usuário ativo, só com as roles ativas. Devolve `null` se inativo ou removido. */
  async loadPrincipal(id: string): Promise<UserPrincipal | null> {
    const user = await this.users.findOne({ id, active: true }, { populate: ['roles'] });

    if (!user) {
      return null;
    }

    return UserPrincipal.parse({
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      is_admin: user.is_admin,
      roles: user.roles.getItems().filter((role) => role.active).map((role) => ({ id: role.id, name: role.name })),
    });
  }
}
