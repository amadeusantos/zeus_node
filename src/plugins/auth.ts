import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { AuthService } from '../modules/auth/auth.service.js';
import type { UserPrincipal } from '../modules/auth/auth.schemas.js';
import { ForbiddenError, NotAuthenticatedError, TokenInvalidError } from '../modules/common/errors.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    user: {
      sub: string;
    };
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    userPrincipal: UserPrincipal;
  }

  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

function getErrorCode(error: unknown): string | undefined {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return undefined;
}

/** Erros do @fastify/jwt: `FST_JWT_*` e `FAST_JWT_*` (este último é o prefixo de `MISSING_SIGNATURE`, token sem assinatura). */
function isJwtErrorCode(code: string | undefined): boolean {
  return code !== undefined && (code.startsWith('FST_JWT_') || code.startsWith('FAST_JWT_'));
}

export const authPlugin = fp(async (app) => {
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: '1d',
      algorithm: 'HS512',
    },
  });

  // `app.db.user` delega ao em do RequestContext atual.
  const authService = new AuthService(app.db.user);

  app.decorateRequest('userPrincipal');

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
    } catch (error) {
      // Sem header: "Not authenticated". Token malformado, com assinatura inválida ou expirado: "Token is invalid or expired".
      // Qualquer outro erro não é falha de token e segue para o error handler (500).
      const code = getErrorCode(error);
      if (code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER') {
        throw new NotAuthenticatedError();
      }
      if (isJwtErrorCode(code)) {
        throw new TokenInvalidError();
      }
      throw error;
    }

    // Usuário inativo ou removido, com token válido: "Token is invalid or expired".
    const principal = await authService.loadPrincipal(request.user.sub);
    if (!principal) {
      throw new TokenInvalidError();
    }

    request.userPrincipal = principal;
  });

  app.decorate('requireAdmin', async (request: FastifyRequest, reply: FastifyReply) => {
    await app.authenticate(request, reply);

    if (!request.userPrincipal.is_admin) {
      throw new ForbiddenError();
    }
  });
}, { name: 'auth', dependencies: ['orm'] });
