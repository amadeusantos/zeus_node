import type { EntityManager } from '@mikro-orm/core';
import { isUniqueViolation } from '../common/db-errors.js';
import { RoleNameAlreadyExistsError, RoleNotFoundError } from './role.errors.js';
import type { RoleFilters, RoleRepository } from './role.repository.js';

export interface RoleInput {
  name: string;
  description: string;
  active: boolean;
}

export class RoleService {
  constructor(
    private readonly roles: RoleRepository,
    private readonly em: EntityManager,
  ) {}

  list(page: number, size: number, ording?: string, filters: RoleFilters = {}) {
    return this.roles.findPaginated(page, size, ording, filters);
  }

  async create(data: RoleInput) {
    await this.assertNameAvailable(data.name);

    const role = this.roles.create(data);
    await this.flushUniqueName();

    return role;
  }

  async getById(id: string) {
    const role = await this.roles.findOne({ id });

    if (!role) {
      throw new RoleNotFoundError();
    }

    return role;
  }

  async update(id: string, data: { [K in keyof RoleInput]?: RoleInput[K] | undefined }) {
    const role = await this.getById(id);
    const { name, ...updates } = data;

    if (name && name !== role.name) {
      await this.assertNameAvailable(name);
      role.name = name;
    }

    Object.assign(role, updates);
    await this.flushUniqueName();

    return role;
  }

  async remove(id: string) {
    const role = await this.getById(id);

    this.em.remove(role);
    await this.em.flush();
  }

  /**
   * Flush que traduz a violação de `roles_name_unique` (corrida entre a checagem prévia e o insert) em 409.
   * Após a falha o `em` é limpo: a transação já foi revertida e as entidades pendentes não devem ser regravadas.
   */
  private async flushUniqueName() {
    try {
      await this.em.flush();
    } catch (error) {
      if (isUniqueViolation(error, 'roles_name_unique')) {
        this.em.clear();
        throw new RoleNameAlreadyExistsError();
      }
      throw error;
    }
  }

  private async assertNameAvailable(name: string) {
    if (await this.roles.findOne({ name })) {
      throw new RoleNameAlreadyExistsError();
    }
  }
}
