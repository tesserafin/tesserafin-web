/** How the application starts: in the theme it had the last time, from the first image on. */
import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { waitForResolvedTheme } from '../support/theme';
import { openHome, serveShell } from './support/navigation';

/** The page as the browser paints it before the application runs. */
async function openWithoutScripts(page: Page) {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('about:blank');
    await page.goto('/#/home');
    return page.evaluate(() => {
        const { backgroundColor, colorScheme } = getComputedStyle(
            document.documentElement
        );
        return { background: backgroundColor, scheme: colorScheme };
    });
}

test('a page opens in the last theme shown, before the application runs', async ({
    page,
    serve
}) => {
    await serveShell(serve, { theme: 'official.edition.light' });
    await openHome(page);
    await waitForResolvedTheme(page, 'official.edition');
    expect(await openWithoutScripts(page)).toEqual({
        background: 'rgb(244, 239, 228)',
        scheme: 'light'
    });
});

test('a first visit opens in the default theme', async ({ page, serve }) => {
    await serveShell(serve);
    expect(await openWithoutScripts(page)).toEqual({
        background: 'rgb(5, 14, 34)',
        scheme: 'dark'
    });
});
