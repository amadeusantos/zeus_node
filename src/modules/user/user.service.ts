import type { EntityManager } from '@mikro-orm/core';
import { isUniqueViolation } from '../common/db-errors.js';
import { Role } from '../role/role.entity.js';
import { UserEmailAlreadyExistsError, UserNotFoundError } from './user.errors.js';
import type { IUser } from './user.entity.js';
import { hashPassword } from './user.password.js';
import type { UserFilters, UserRepository } from './user.repository.js';

export interface UserCreateInput {
  full_name: string;
  email: string;
  password: string;
  active: boolean;
  is_admin: boolean;
  role_ids?: string[] | undefined;
}

export interface UserUpdateInput {
  full_name?: string | undefined;
  email?: string | undefined;
  active?: boolean | undefined;
  is_admin?: boolean | undefined;
  role_ids?: string[] | undefined;
}

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly em: EntityManager,
  ) {}

  list(page: number, size: number, ording?: string, filters: UserFilters = {}) {
    return this.users.findPaginated(page, size, ording, filters);
  }

  async create({ role_ids, password, ...data }: UserCreateInput) {
    await this.assertEmailAvailable(data.email);

    const hashedPassword = await hashPassword(password);
    const user = this.users.create({ ...data, password: hashedPassword });

    if (role_ids) {
      await this.syncRoles(user, role_ids);
    }

    // Um único flush: o usuário e a pivot `user_roles` são gravados na mesma transação.
    await this.flushUniqueEmail();

    return user;
  }

  async getById(id: string) {
    const user = await this.users.findOne({ id }, { populate: ['roles'] });

    if (!user) {
      throw new UserNotFoundError();
    }

    return user;
  }

  async update(id: string, data: UserUpdateInput) {
    const user = await this.getById(id);
    const { email, role_ids, ...updates } = data;

    if (email && email !== user.email) {
      await this.assertEmailAvailable(email);
      user.email = email;
    }

    if (role_ids) {
      await this.syncRoles(user, role_ids);
    }

    Object.assign(user, updates);
    await this.flushUniqueEmail();

    return user;
  }

  async remove(id: string) {
    const user = await this.getById(id);

    this.em.remove(user);
    await this.em.flush();
  }

  /**
   * Flush que traduz a violação de `users_email_unique` (corrida entre a checagem prévia e o insert) em 409.
   * Após a falha o `em` é limpo: a transação já foi revertida e as entidades pendentes não devem ser regravadas.
   */
  private async flushUniqueEmail() {
    try {
      await this.em.flush();
    } catch (error) {
      if (isUniqueViolation(error, 'users_email_unique')) {
        this.em.clear();
        throw new UserEmailAlreadyExistsError();
      }
      throw error;
    }
  }

  private async assertEmailAvailable(email: string) {
    if (await this.users.findOne({ email })) {
      throw new UserEmailAlreadyExistsError();
    }
  }

  /** Substitui as roles do usuário (ids inexistentes são ignorados). Não faz flush. */
  private async syncRoles(user: IUser, roleIds: string[]) {
    const roles = roleIds.length ? await this.em.find(Role, { id: { $in: roleIds } }) : [];

    user.roles.set(roles);
  }
}
