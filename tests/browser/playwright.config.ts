import { join } from 'node:path';

import { defineConfig, devices } from '@playwright/test';

/**
 * The browser suites that need no Tesserafin server: `npm run build:production`, then
 * `npm run test:browser`. `serve.mjs` serves everything from one origin; `support/server.ts` answers
 * where a page needs the API.
 */
const PORT = Number(process.env.BROWSER_SUITE_PORT || 4320);
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
    outputDir: '../../test-results/browser',
    timeout: 120_000,
    fullyParallel: true,
    workers: 4,
    retries: 0,
    reporter: [['list']],
    use: {
        baseURL: BASE_URL,
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
        locale: 'en-US',
        timezoneId: 'UTC'
    },
    webServer: {
        command: `node ${join(__dirname, 'serve.mjs')}`,
        url: BASE_URL,
        reuseExistingServer: false,
        env: { BROWSER_SUITE_PORT: String(PORT) }
    },
    projects: [
        {
            name: 'desktop',
            testIgnore: [/\b(mobile|tv)\.spec\.ts$/, 'oneamp/**'],
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 1440, height: 900 }
            }
        },
        {
            name: 'firefox',
            testMatch: [
                'playback/codecs.spec.ts',
                'journeys/**',
                'readers/books.spec.ts',
                'readers/pages.spec.ts'
            ],
            use: devices['Desktop Firefox']
        },
        {
            name: 'webkit',
            testMatch: [
                'journeys/**',
                'readers/books.spec.ts',
                'readers/pages.spec.ts'
            ],
            // It has no graphics chip on the machines of CI, and draws slowly there.
            expect: { timeout: 30_000 },
            use: devices['Desktop Safari']
        },
        {
            name: 'mobile',
            testMatch: /\bmobile\.spec\.ts$/,
            use: devices['Pixel 7']
        },
        {
            name: 'tv',
            testMatch: /\btv\.spec\.ts$/,
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 1920, height: 1080 }
            }
        }
    ]
});
