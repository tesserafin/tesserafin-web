import { defineConfig, devices } from '@playwright/test';

import browserSuites from '../playwright.config';

/**
 * The real audio player and OneAmp in Chromium and Firefox: `npm run test:oneamp-browser`. Apart from
 * the other suites because it measures sound as it plays, which a busy machine would disturb.
 */
export default defineConfig({
    ...browserSuites,
    outputDir: '../../../test-results/oneamp',
    timeout: 60_000,
    fullyParallel: false,
    workers: 1,
    // Sound has to start without a click.
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                launchOptions: {
                    args: ['--autoplay-policy=no-user-gesture-required']
                }
            }
        },
        {
            name: 'firefox',
            use: {
                ...devices['Desktop Firefox'],
                launchOptions: {
                    firefoxUserPrefs: {
                        'media.autoplay.default': 0,
                        'media.autoplay.blocking_policy': 0
                    }
                }
            }
        }
    ]
});
