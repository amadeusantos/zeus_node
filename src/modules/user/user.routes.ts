import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import z from 'zod';
import { authorization } from '../../api/authentication.js';
import { createPaginationSchema } from '../common/pagination.js';
import { UserCreateSchema, UserMinimalSchema, UserQuerySchema, UserSchema, UserUpdateSchema } from './user.schemas.js';
import { UserService } from './user.service.js';

export const userRoutes: FastifyPluginAsyncZod = async (app) => {
  // O `em` do RequestContext é resolvido a cada chamada (`app.db.em` é o em global, que delega ao contexto atual).
  const service = new UserService(app.db.user, app.db.em);

  app.get('', { preHandler: [authorization(true)], schema: { tags: ['users'], querystring: UserQuerySchema, security: [{ bearerAuth: [] }], response: { 200: createPaginationSchema(UserMinimalSchema) } } }, async (request) => {
    const { page, size, ording, email, active, full_name_contains } = request.query;

    return service.list(page, size, ording, { email, active, full_name_contains });
  });

  app.post('', { preHandler: [authorization(true)], schema: { tags: ['users'], body: UserCreateSchema, security: [{ bearerAuth: [] }], response: { 201: UserSchema } } }, async (request, reply) => {
    const user = await service.create(request.body);

    return reply.status(201).send(user);
  });

  app.get('/:id', { preHandler: [authorization(true)], schema: { tags: ['users'], params: z.object({ id: z.uuid() }), security: [{ bearerAuth: [] }], response: { 200: UserSchema } } }, async (request) => {
    return service.getById(request.params.id);
  });

  app.patch('/:id', { preHandler: [authorization(true)], schema: { tags: ['users'], params: z.object({ id: z.uuid() }), body: UserUpdateSchema, security: [{ bearerAuth: [] }], response: { 200: UserSchema } } }, async (request) => {
    return service.update(request.params.id, request.body);
  });

  app.delete('/:id', { preHandler: [authorization(true)], schema: { tags: ['users'], params: z.object({ id: z.uuid() }), security: [{ bearerAuth: [] }], response: { 204: z.undefined() } } }, async (request, reply) => {
    await service.remove(request.params.id);

    return reply.status(204).send();
  });
};
