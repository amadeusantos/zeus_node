import { defineEntity, type InferEntity, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { RoleRepository } from './role.repository.js';

export const Role = defineEntity({
  name: 'roles',
  properties: {
    id: p.uuid().primary().onCreate(() => randomUUID()),
    name: p.string().length(128).unique().index(),
    description: p.string(),
    active: p.boolean().default(true),
  },
  repository: () => RoleRepository,
});

// Interface (resolvida de forma preguiçosa) para quebrar a circularidade entre a entidade e o repositório.
export interface IRole extends InferEntity<typeof Role> {}
