import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { waitAuthenticatedOk } from './support/calls';
import { moviesLibraryId } from './support/server';

/**
 * The library tabs that `#/movies` and `#/tv` still show themselves (Studios, Playlists), against a real
 * server: every item query reaches it authenticated and succeeds.
 */

/**
 * Lands on `hash` by a full reload, so that the only requests that follow are the target page's:
 * the home page the sign-in lands on also queries Live TV and items.
 */
async function openRoute(page: Page, hash: string) {
    // A changed query string makes this a real document load (a hash-only goto never reloads);
    // the stored credentials keep the session.
    await page.goto(`/?load=${Date.now()}${hash}`, {
        waitUntil: 'domcontentloaded'
    });
}

test.describe('legacy library tabs', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('Movies Studios tab: the studio grid loads', async ({ page }) => {
        const id = await moviesLibraryId();
        const studios = waitAuthenticatedOk(page, /\/Studios$/i);
        await openRoute(page, `#/movies?topParentId=${id}&tab=5`);
        await studios;
        await expect(page).toHaveURL(/#\/movies\?/);
    });

    test('Movies Playlists tab: the playlist query loads', async ({ page }) => {
        const id = await moviesLibraryId();
        const playlists = page
            .waitForResponse(
                (res) =>
                    /\/Items$/i.test(new URL(res.url()).pathname) &&
                    /Playlist/i.test(
                        new URL(res.url()).searchParams.get(
                            'includeItemTypes'
                        ) ?? ''
                    ),
                { timeout: 20_000 }
            )
            .then(async (response) => {
                expect(
                    await response.request().headerValue('authorization')
                ).toMatch(/^MediaBrowser .*Token="[^"]+"/);
                expect(response.status()).toBeLessThan(300);
            });
        await openRoute(page, `#/movies?topParentId=${id}&tab=6`);
        await playlists;
        await expect(page).toHaveURL(/#\/movies\?/);
    });
});
