import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import z from 'zod';
import { authorization } from '../../api/authentication.js';
import { createPaginationSchema } from '../common/pagination.js';
import { RoleCreateSchema, RoleQuerySchema, RoleSchema, RoleUpdateSchema } from './role.schemas.js';
import { RoleService } from './role.service.js';

export const roleRoutes: FastifyPluginAsyncZod = async (app) => {
  // O `em` do RequestContext é resolvido a cada chamada (`app.db.em` é o em global, que delega ao contexto atual).
  const service = new RoleService(app.db.role, app.db.em);

  app.get('', { preHandler: [authorization(true)], schema: { tags: ['roles'], querystring: RoleQuerySchema, security: [{ bearerAuth: [] }], response: { 200: createPaginationSchema(RoleSchema) } } }, async (request) => {
    const { page, size, ording, name, active } = request.query;

    return service.list(page, size, ording, { name, active });
  });

  app.post('', { preHandler: [authorization(true)], schema: { tags: ['roles'], body: RoleCreateSchema, security: [{ bearerAuth: [] }], response: { 201: RoleSchema } } }, async (request, reply) => {
    const role = await service.create(request.body);

    return reply.status(201).send(role);
  });

  app.get('/:id', { preHandler: [authorization(true)], schema: { tags: ['roles'], params: z.object({ id: z.uuid() }), security: [{ bearerAuth: [] }], response: { 200: RoleSchema } } }, async (request) => {
    return service.getById(request.params.id);
  });

  app.patch('/:id', { preHandler: [authorization(true)], schema: { tags: ['roles'], params: z.object({ id: z.uuid() }), body: RoleUpdateSchema, security: [{ bearerAuth: [] }], response: { 200: RoleSchema } } }, async (request) => {
    return service.update(request.params.id, request.body);
  });

  app.delete('/:id', { preHandler: [authorization(true)], schema: { tags: ['roles'], params: z.object({ id: z.uuid() }), security: [{ bearerAuth: [] }], response: { 204: z.undefined() } } }, async (request, reply) => {
    await service.remove(request.params.id);

    return reply.status(204).send();
  });
};
