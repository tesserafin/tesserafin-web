import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against a real Tesserafin server serving a production build of this
 * repo (`npm run build:production` + server `--webdir <repo>/dist`) - see
 * docs/tesserafin/design-tesserafin-shell-and-routing.md §2.6/§5. There is deliberately
 * no `webServer` block: starting a Tesserafin server (dotnet + ffmpeg + media
 * library) is out of scope for the test runner. Point TESSERAFIN_E2E_BASE_URL at a
 * running instance; credentials come from TESSERAFIN_E2E_USER / TESSERAFIN_E2E_PASSWORD.
 */
export default defineConfig({
    testDir: './tests/e2e',
    timeout: 60_000,
    fullyParallel: false,
    /**
     * ONE worker, and it must stay that way.
     *
     * `fullyParallel: false` only serializes tests WITHIN a file — Playwright still runs separate
     * FILES concurrently, one per worker. That is unsafe here, because every spec in this directory
     * drives the SAME single server, whose configuration is persistent, global state: a spec that
     * changes it would silently decide what a concurrently running one observes.
     */
    workers: 1,
    retries: 0,
    reporter: [['list']],
    use: {
        baseURL: process.env.TESSERAFIN_E2E_BASE_URL ?? 'http://localhost:8096',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] }
        }
    ]
});
