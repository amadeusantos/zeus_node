import 'reflect-metadata';
import { bootstrap } from './app.js';
import { env } from './config/env.js';

const start = async () => {
  try {
    const app = await bootstrap();

    await app.listen({ port: env.APP_PORT, host: '0.0.0.0' });
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

start();
