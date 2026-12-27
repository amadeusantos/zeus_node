import fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod';
import { env } from './config/env.js';
import { ormPlugin } from './plugins/orm.js';
import { errorHandlerPlugin } from './plugins/error-handler.js';
import { swaggerPlugin } from './plugins/swagger.js';
import { userRoutes } from './modules/user/user.routes.js';
import { roleRoutes } from './modules/role/role.routes.js';
import { authRoutes } from './api/auth/routers.js';

export async function bootstrap() {
  const app = fastify({
    logger: {
      transport: {
        target: '@fastify/one-line-logger',
      },
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(ormPlugin);
  await app.register(errorHandlerPlugin);
  await app.register(swaggerPlugin);

  // Será movido para o plugin de auth na issue 08.
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: '1d',
      algorithm: 'HS512',
    },
  });

  app.get('/health', async () => ({ status: 'ok' }));

  await app.register(userRoutes, { prefix: '/users' });
  await app.register(roleRoutes, { prefix: '/roles' });
  await app.register(authRoutes, { prefix: '/auth' });

  return app;
}
