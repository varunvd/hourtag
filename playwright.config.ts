import { defineConfig } from '@playwright/test';

// End-to-end smoke test: the real extension (test build in dist-e2e/) on local fixture pages.
// Never touches live shops. Build first with `npm run build:e2e` and `npm run site:build`.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  webServer: [
    {
      command: 'node tests/e2e/serve.mjs',
      url: 'http://127.0.0.1:4173/generic/product.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // The landing page; build it first with `npm run site:build`.
      command:
        'npx vite preview --config site/vite.config.ts --host 127.0.0.1 --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174/',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
