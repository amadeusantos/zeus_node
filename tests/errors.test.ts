import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { setupApp } from '../src/app.js';
import { bearer, cleanDatabase, closeTestOrm, createAdminWithToken } from './helpers.js';

let app: FastifyInstance;
let token: string;
beforeAll(async () => {
  app = await setupApp();
  // Test-only routes, registered before ready() so they go through the real error handler.
  app.get('/__test/boom', async () => {
    throw new Error('secret internal detail: connection string postgres://user:pass@host/db');
  });
  app.get('/__test/boom-typeerror', async () => {
    (null as unknown as { x: { y: number } }).x.y = 1;
  });
  await app.ready();
});
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  ({ token } = await createAdminWithToken(app));
});

describe('generic error format', () => {
  it('returns 422 with details { type, message, issues } for an invalid payload', async () => {
    const res = await app.inject({
      method: 'POST', url: '/roles', headers: bearer(token), payload: { name: 123 },
    });

    expect(res.statusCode).toBe(422);
    const body = res.json();
    expect(Object.keys(body)).toEqual(['details']);
    expect(Object.keys(body.details).sort()).toEqual(['issues', 'message', 'type']);
    expect(typeof body.details.type).toBe('string');
    expect(typeof body.details.message).toBe('string');
    expect(Array.isArray(body.details.issues)).toBe(true);
    expect(body.details.issues.length).toBeGreaterThan(0);
  });

  it('returns 500 { message: "Internal server error." } for an unexpected error, without internal details', async () => {
    const res = await app.inject({ method: 'GET', url: '/__test/boom' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
    expect(res.body).not.toContain('secret');
    expect(res.body).not.toContain('postgres://');
  });

  it('returns the same 500 for a runtime TypeError', async () => {
    const res = await app.inject({ method: 'GET', url: '/__test/boom-typeerror' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
  });
});
