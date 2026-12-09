const { defineConfig } = require('@playwright/test');

const port = process.env.PORT || '3013';
const baseURL = process.env.E2E_BASE_URL || `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.js',
  workers: 1,
  timeout: 90_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node src/server.js',
    url: `${baseURL}/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
