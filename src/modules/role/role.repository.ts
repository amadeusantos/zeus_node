import { EntityRepository, type FilterQuery } from '@mikro-orm/core';
import { paginateRepository } from '../common/pagination.js';
import type { IRole } from './role.entity.js';

export interface RoleFilters {
  name?: string | undefined;
  active?: boolean | undefined;
}

export class RoleRepository extends EntityRepository<IRole> {
  findPaginated(page: number, size: number, ording?: string, { name, active }: RoleFilters = {}) {
    const filters: FilterQuery<IRole> = {};

    if (name) {
      filters.name = name;
    }

    if (active !== undefined) {
      filters.active = active;
    }

    return paginateRepository<IRole>(this, page, size, ording, filters);
  }
}
