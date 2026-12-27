import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { bearer, buildApp, cleanDatabase, closeTestOrm, createUserWithToken } from './helpers.js';

let app: FastifyInstance;
const logError = vi.fn();

// Single app (and single ORM) per file: see CLAUDE.md.
beforeAll(async () => {
  app = await buildApp({
    beforeReady: (a) => {
      a.addHook('onRequest', async (request) => {
        request.log.error = logError as unknown as typeof request.log.error;
      });
    },
  });
});
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => { await cleanDatabase(); logError.mockClear(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('unexpected failure while authenticating', () => {
  it('returns 500 and logs the error when loading the principal fails', async () => {
    const { token } = await createUserWithToken(app);
    vi.spyOn(AuthService.prototype, 'loadPrincipal').mockRejectedValue(new Error('database unavailable'));

    const res = await app.inject({ method: 'GET', url: '/users', headers: bearer(token) });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]?.[0]).toMatchObject({ message: 'database unavailable' });
  });

  it('still returns 401 Token is invalid or expired for a token signed with another secret', async () => {
    const forged = app.jwt.sign({ sub: 'x' }, { key: 'another-secret-another-secret-another' });
    const res = await app.inject({ method: 'GET', url: '/users', headers: bearer(forged) });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });

  it('still returns 401 Token is invalid or expired for an expired token', async () => {
    const expired = app.jwt.sign({ sub: 'x' }, { expiresIn: '-10s' });
    const res = await app.inject({ method: 'GET', url: '/users', headers: bearer(expired) });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ message: 'Token is invalid or expired' });
  });
});
