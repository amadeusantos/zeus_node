import fp from 'fastify-plugin';
import { RequestContext } from '@mikro-orm/core';
import { initORM, type Services } from '../db.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Services;
  }
}

export const ormPlugin = fp(async (app) => {
  const db = await initORM();

  app.decorate('db', db);

  app.addHook('onRequest', (_request, _reply, done) => {
    RequestContext.create(db.orm.em, done);
  });

  app.addHook('onClose', async () => {
    await db.orm.close();
  });
}, { name: 'orm' });
