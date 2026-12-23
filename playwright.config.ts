import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4188/enru2jp/',
    channel: process.env.BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined),
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4188 --strictPort',
    url: 'http://127.0.0.1:4188/enru2jp/',
  },
})
