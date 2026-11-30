import { defineConfig } from '@playwright/test'

const local = 'http://127.0.0.1:4178'
const baseURL = process.env.PORTFOLIO_URL || local

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    locale: 'pt-BR',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: process.env.PORTFOLIO_URL
    ? undefined
    : [
        {
          command: 'python -m http.server 4178 --bind 127.0.0.1',
          url: local,
          reuseExistingServer: !process.env.CI,
        },
        {
          command: 'python integrations/loja/local.py',
          url: 'http://127.0.0.1:4179/portfolio/loja-lab/health',
          reuseExistingServer: !process.env.CI,
        },
      ],
})
