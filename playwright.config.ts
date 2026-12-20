import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173/pastepad/'
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  webServer: { command: 'pnpm run preview --host 127.0.0.1 --port 4173 --strictPort', url: baseURL },
  projects: [{ name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'chromium', use: { browserName: 'chromium' } }],
})
