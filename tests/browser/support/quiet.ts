import type { Page } from '@playwright/test';

/**
 * Waits until the page has asked the server for nothing during 300 ms, however many requests it makes,
 * and is no longer under the splash.
 */
export async function quiet(page: Page): Promise<void> {
    await page.waitForSelector('[data-rf-slot="splash"]', {
        state: 'detached'
    });
    let last = Date.now();
    const note = () => {
        last = Date.now();
    };
    page.on('request', note);
    page.on('requestfinished', note);
    while (Date.now() - last < 300) await page.waitForTimeout(50);
    page.off('request', note);
    page.off('requestfinished', note);
}
