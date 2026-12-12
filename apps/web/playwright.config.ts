import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const chromePath = '/usr/bin/google-chrome';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    headless: true,
    launchOptions: {
      ...(fs.existsSync(chromePath) ? { executablePath: chromePath } : {}),
      args: ['--no-proxy-server']
    }
  },
  webServer: {
    command: 'npx next start -H 127.0.0.1 -p 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000
  }
});
