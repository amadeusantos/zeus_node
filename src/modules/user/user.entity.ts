import { defineEntity, type InferEntity, p } from '@mikro-orm/core';
import { BaseEntity } from '../common/base.entity.js';
import { Role } from '../role/role.entity.js';
import { UserRepository } from './user.repository.js';

export const User = defineEntity({
  name: 'users',
  extends: BaseEntity,
  properties: {
    full_name: p.string().length(256),
    email: p.string().unique().index(),
    password: p.string(),
    active: p.boolean().default(true).index(),
    is_admin: p.boolean().default(false).index(),
    roles: () => p.manyToMany(Role).pivotTable('user_roles'),
  },
  repository: () => UserRepository,
});

// Interface (resolvida de forma preguiçosa) para quebrar a circularidade entre a entidade e o repositório.
export interface IUser extends InferEntity<typeof User> {}
