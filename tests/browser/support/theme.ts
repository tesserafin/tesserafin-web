import type { Page } from '@playwright/test';

export const CLASSIC = 'official.classic';
export const FROSTED = 'official.glass';
export const THEMES = [CLASSIC, FROSTED];

/** Wait for the user's own theme: the default one is there until their preferences are read. */
export async function waitForResolvedTheme(
    page: Page,
    theme: string
): Promise<void> {
    await page.waitForFunction(
        (expected: string) =>
            document.documentElement.getAttribute('data-rf-theme') === expected,
        theme,
        { timeout: 45_000 }
    );
}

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
