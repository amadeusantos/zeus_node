import { defineEntity, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';

/** Base abstrata (sem tabela própria): id UUID e timestamps compartilhados pelas entidades. */
export const BaseEntity = defineEntity({
  name: 'BaseEntity',
  abstract: true,
  properties: {
    id: p.uuid().primary().onCreate(() => randomUUID()),
    created_at: p.datetime().columnType('timestamptz').defaultRaw('now()').onCreate(() => new Date()),
    updated_at: p.datetime().columnType('timestamptz').defaultRaw('now()').onCreate(() => new Date()).onUpdate(() => new Date()),
  },
});
