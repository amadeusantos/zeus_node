import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, closeTestOrm } from './helpers.js';

let app: FastifyInstance;
const logError = vi.fn();

// Single app (and single ORM) per file: see CLAUDE.md.
beforeAll(async () => {
  app = await buildApp({
    beforeReady: (a) => {
      a.addHook('onRequest', async (request) => {
        request.log.error = logError as unknown as typeof request.log.error;
      });
      a.get('/__test/boom', async () => {
        throw new Error('unexpected failure');
      });
    },
  });
});
afterAll(async () => { await app.close(); await closeTestOrm(); });

describe('500 logging', () => {
  it('logs unexpected errors with the Fastify request logger, not console.error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await app.inject({ method: 'GET', url: '/__test/boom' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ message: 'Internal server error.' });
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]?.[0]).toMatchObject({ message: 'unexpected failure' });
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
