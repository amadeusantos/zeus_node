import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

// Carrega .env.test (não versionado; veja .env.test.example). O globalSetup roda
// no processo principal, então as variáveis também vão para process.env.
const env = loadEnv('test', process.cwd(), '');
Object.assign(process.env, env);

export default defineConfig({
  test: {
    env,
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/setup.ts'],
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
