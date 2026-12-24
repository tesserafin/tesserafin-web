import type { Page } from '@playwright/test';

export const CLASSIC = 'official.classic';
export const FROSTED = 'official.glass';

/** Wait until every image on the page has loaded, or failed into its placeholder. */
export async function artworkSettled(page: Page): Promise<void> {
    await page.waitForFunction(
        () =>
            [...document.querySelectorAll('img')].every(
                (img) => img.complete || img.naturalWidth > 0
            ),
        undefined,
        { timeout: 30_000 }
    );
}
