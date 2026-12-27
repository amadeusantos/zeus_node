import { EntityRepository, type FilterQuery } from '@mikro-orm/core';
import { paginateRepository } from '../common/pagination.js';
import type { IUser } from './user.entity.js';

export interface UserFilters {
  email?: string | undefined;
  active?: boolean | undefined;
  full_name_contains?: string | undefined;
}

export class UserRepository extends EntityRepository<IUser> {
  findPaginated(page: number, size: number, ording?: string, { email, active, full_name_contains }: UserFilters = {}) {
    const filters: FilterQuery<IUser> = {};

    if (email) {
      filters.email = email;
    }

    if (active !== undefined) {
      filters.active = active;
    }

    if (full_name_contains) {
      filters.full_name = { $ilike: `%${full_name_contains}%` };
    }

    return paginateRepository<IUser>(this, page, size, ording, filters);
  }
}
