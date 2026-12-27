import fp from 'fastify-plugin';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';
import { env } from '../config/env.js';

export const swaggerPlugin = fp(async (app) => {
  if (env.NODE_ENV !== 'dev') return;

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Zeus Authority',
        description: 'Gerenciamento de usuários e permissões',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
    transform: jsonSchemaTransform,
  });

  await app.register(swaggerUi, { routePrefix: '/docs' });
}, { name: 'swagger' });
