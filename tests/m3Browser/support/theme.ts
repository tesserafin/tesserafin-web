import type { Page } from '@playwright/test';

export const CLASSIC = 'official.classic';
export const FROSTED = 'official.glass';
export const REQUESTED_THEMES = [CLASSIC, FROSTED];

/**
 * Wait for the application to finish resolving the requested theme.
 *
 * `autoThemes` applies the default at module load and applies the user's own theme only once the
 * session is restored and their display preferences have answered.
 */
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
