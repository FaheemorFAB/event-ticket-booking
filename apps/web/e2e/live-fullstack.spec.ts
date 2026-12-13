import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const testDbUrl = process.env.TEST_DATABASE_URL;
const apiDir = path.resolve(process.cwd(), '../api');

function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = net.connect({ host: '127.0.0.1', port }, () => {
      sock.end();
      resolve(true);
    });
    sock.on('error', () => resolve(false));
  });
}

async function waitForHealthyApi(url: string, timeoutMs = 20_000): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry until Express server accepts connections
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for real API at ${url}/api/health`);
}

test.describe('Full-Stack Browser E2E (Real Express API + PostgreSQL 16)', () => {
  let apiProc: ChildProcess | null = null;
  let managedApiEnv: NodeJS.ProcessEnv | null = null;

  test.beforeAll(async () => {
    test.skip(!testDbUrl, 'Set TEST_DATABASE_URL to run full-stack live Postgres E2E');

    const alreadyListening = await isPortOpen(4000);
    if (alreadyListening) {
      throw new Error('Port 4000 is already occupied before launching real full-stack API test');
    }

    managedApiEnv = {
      ...process.env,
      NODE_ENV: 'test',
      PORT: '4000',
      CORS_ORIGIN: 'http://127.0.0.1:3100,http://localhost:3100',
      DATABASE_URL: testDbUrl!,
      DATABASE_SSL: 'false',
      JWT_SECRET: 'e2e-real-postgres-jwt-secret-min-32-chars',
      SUPABASE_URL: '',
      SUPABASE_ANON_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      SUPABASE_JWT_SECRET: ''
    };

    execFileSync('npx', ['tsx', 'src/db/migrate.ts'], {
      cwd: apiDir,
      env: managedApiEnv,
      stdio: 'pipe'
    });
    execFileSync('npx', ['tsx', 'src/db/seed.ts'], {
      cwd: apiDir,
      env: managedApiEnv,
      stdio: 'pipe'
    });

    apiProc = spawn('node', ['dist/server.js'], {
      cwd: apiDir,
      env: managedApiEnv,
      stdio: 'pipe'
    });

    await waitForHealthyApi('http://127.0.0.1:4000');
  });

  test.afterAll(async () => {
    if (apiProc) {
      apiProc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 400));
    }
  });

  test('registers a patron, loads real Postgres events, books tickets, and cancels restoring real seats', async ({
    page
  }) => {
    test.skip(!testDbUrl, 'Requires TEST_DATABASE_URL');

    const uniqueEmail = `e2e-real-${Date.now()}@stagepass.local`;

    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('Live E2E Patron');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    // Real Postgres seeded event rendered via real GET /api/events
    await expect(
      page.getByRole('heading', { level: 1, name: /Midnight Neon Symphony/i })
    ).toBeVisible({ timeout: 15_000 });

    const heroCard = page.locator('article', { hasText: 'Midnight Neon Symphony' }).first();
    const initialSeatText = (await heroCard.getByText(/\d+\s+seats left/i).textContent()) ?? '';
    const initialSeats = Number(initialSeatText.match(/(\d+)/)?.[1] ?? 0);
    expect(initialSeats).toBeGreaterThanOrEqual(2);

    // Book 2 tickets via real POST /api/events/:id/book -> Postgres FOR UPDATE transaction
    await page.getByRole('button', { name: /book midnight neon symphony/i }).first().click();
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await page.getByRole('button', { name: /confirm booking/i }).click();

    await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('$150.00').first()).toBeVisible();

    await page.getByRole('link', { name: /view my bookings/i }).click();
    await expect(page).toHaveURL(/\/bookings/);
    await expect(page.getByText('Midnight Neon Symphony').first()).toBeVisible();

    // Cancel booking via real POST /api/bookings/:id/cancel -> restores seats in Postgres
    await page.getByRole('button', { name: /cancel booking/i }).first().click();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();

    await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();

    // Return to discovery and verify Postgres restored original seat count
    await page.getByRole('link', { name: /browse events/i }).click();
    const refreshedCard = page.locator('article', { hasText: 'Midnight Neon Symphony' }).first();
    await expect(refreshedCard.getByText(new RegExp(`${initialSeats}\\s+seats left`, 'i'))).toBeVisible();
  });
});
