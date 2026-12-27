import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AuthenticateSchema, TokenSchema, UserPrincipal } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = new AuthService(app.db.user);

  app.post('/authenticate', {
    schema: {
      tags: ['auth'],
      body: AuthenticateSchema,
      response: { 200: TokenSchema },
    },
  }, async (request, reply) => {
    const { email, password } = request.body;
    const user = await service.authenticate(email, password);

    const token = await reply.jwtSign({ sub: user.id });

    return {
      access_token: token,
      token_type: 'Bearer',
      expires_in: 86400,
    };
  });

  app.get('/authenticated', {
    preHandler: [app.authenticate],
    schema: { tags: ['auth'], security: [{ bearerAuth: [] }], response: { 200: UserPrincipal } },
  }, async (request) => {
    return request.userPrincipal;
  });
};
