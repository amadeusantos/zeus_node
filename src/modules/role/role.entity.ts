import { defineEntity, type InferEntity, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { RoleRepository } from './role.repository.js';

const properties = {
  id: p.uuid().primary().onCreate(() => randomUUID()),
  name: p.string().length(128).unique().index(),
  description: p.string(),
  active: p.boolean().default(true),
};

// Definição só para inferir o tipo: o `InferEntity` da entidade ligada ao repositório
// é circular (o repositório precisa do tipo da entidade), então o tipo vem daqui.
const RoleBase = defineEntity({ name: 'roles', properties });

export type IRole = InferEntity<typeof RoleBase>;

export const Role = defineEntity({
  name: 'roles',
  properties,
  repository: () => RoleRepository,
});
