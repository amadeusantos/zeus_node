import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EntityManager } from '@mikro-orm/core';
import type { FastifyInstance } from 'fastify';
import { bearer, buildApp, cleanDatabase, closeTestOrm, createAdminWithToken } from './helpers.js';

let app: FastifyInstance;
let token: string;
// Single app (and single ORM) per file: see CLAUDE.md. The 500 is provoked by making the
// ORM fail on a real route, without touching src/ and without a second app.
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeTestOrm(); });
beforeEach(async () => {
  await cleanDatabase();
  ({ token } = await createAdminWithToken(app));
});
afterEach(() => { vi.restoreAllMocks(); });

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
    vi.spyOn(EntityManager.prototype, 'findAndCount')
      .mockRejectedValue(new Error('secret internal detail: postgres://user:pass@host/db'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await app.inject({ method: 'GET', url: '/roles', headers: bearer(token) });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
    expect(res.body).not.toContain('secret');
    expect(res.body).not.toContain('postgres://');
  });

  it('returns the same 500 for a runtime TypeError', async () => {
    vi.spyOn(EntityManager.prototype, 'findAndCount').mockImplementation(() => {
      (null as unknown as { x: { y: number } }).x.y = 1;
      return undefined as never;
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await app.inject({ method: 'GET', url: '/roles', headers: bearer(token) });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
  });
});
