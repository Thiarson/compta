import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';

import { API_ORIGIN, API_PORT, MAIL_PORT, MAIL_URL, WEB_URL } from './support/env';
import { startMailServer } from './support/mail-server';

// Read from compose.yaml so the tests run the version we ship, including after Dependabot bumps.
function composeImage(name: string) {
  const compose = readFileSync(new URL('../../../../compose.yaml', import.meta.url), 'utf8');
  const image = compose.match(new RegExp(`^\\s*image:\\s*(${name}:\\S+)`, 'm'))?.[1];
  if (!image) throw new Error(`No ${name} image found in compose.yaml`);
  return image;
}

async function waitForApi(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${API_ORIGIN}/healthz`)).ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The API did not become ready at ${API_ORIGIN} within ${timeoutMs}ms`);
}

// Starts everything the browser tests talk to: a throwaway Postgres and Redis (the email queue),
// the real API, and a fake Resend. The web app itself is started by `webServer` in playwright.config.ts.
export default async function globalSetup() {
  const [database, redis] = await Promise.all([
    new PostgreSqlContainer('postgres:17-alpine').start(),
    new RedisContainer(composeImage('redis')).start(),
  ]);
  const databaseUrl = database.getConnectionUri();

  execFileSync('pnpm', ['--filter', '@compta/db', 'db:migrate'], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const stopMailServer = await startMailServer(MAIL_PORT);

  const api = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: fileURLToPath(new URL('../../../api', import.meta.url)),
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: String(API_PORT),
      APP_URL: WEB_URL,
      ALLOWED_ORIGINS: WEB_URL,
      DATABASE_URL: databaseUrl,
      REDIS_URL: redis.getConnectionUrl(),
      JWT_ACCESS_TOKEN_SECRET: 'e2e-access-secret-at-least-32-chars!!!',
      JWT_REFRESH_TOKEN_SECRET: 'e2e-refresh-secret-at-least-32-chars!!',
      EMAIL_FROM: 'e2e@compta.dev',
      EMAIL_API_KEY: 're_e2e_dummy',
      RESEND_BASE_URL: MAIL_URL,
      // the whole suite shares one IP; auth routes keep their real limits
      RATE_LIMIT_MAX: '1000',
    },
  });

  await waitForApi();

  return async () => {
    api.kill('SIGTERM');
    await stopMailServer();
    await Promise.all([database.stop(), redis.stop()]);
  };
}
