/** A library opens again on the view that was chosen in it. */
import type { Page } from '@playwright/test';

import { type Server, list } from '../support/server';
import { expect, test } from '../support/test';
import { MUSIC, viewAnswers } from '../support/views';

const MENU = '[aria-controls="library-view-menu"]';

const openMusic = async (page: Page) => {
    await page.goto(
        `/#/music?topParentId=${MUSIC.Id}&collectionType=${MUSIC.CollectionType}`
    );
    await expect(page.locator(MENU)).toBeVisible({ timeout: 45_000 });
};

/** What the server was last asked to keep for the user. */
const kept = (server: Server) =>
    server.asked('POST /DisplayPreferences/usersettings').at(-1)?.body as
        | { CustomPrefs: Record<string, string> }
        | undefined;

test('music opens again by artist once that was chosen, on every device', async ({
    page,
    serve
}) => {
    const server = await serve({
        answers: [
            viewAnswers(MUSIC),
            {
                'GET /Artists': list([]),
                'GET /Genres': list([]),
                'GET /DisplayPreferences/usersettings': () =>
                    kept(server) ?? { CustomPrefs: {} }
            }
        ]
    });
    await openMusic(page);
    await expect(page.locator(MENU)).toHaveText(/Albums/);
    await page.locator(MENU).click();
    await page.getByRole('menuitem', { name: 'Artists', exact: true }).click();
    await expect(page.locator(MENU)).toHaveText(/^Artists/);
    await expect
        .poll(() => kept(server)?.CustomPrefs[`landing-${MUSIC.Id}`])
        .toBe('artists');

    // Another device knows what the server kept, and nothing else.
    await page.goto('/#/home');
    await page.evaluate((key) => {
        for (const name of Object.keys(localStorage))
            if (name.endsWith(key)) localStorage.removeItem(name);
    }, `landing-${MUSIC.Id}`);
    await page.reload();
    await openMusic(page);
    await expect(page.locator(MENU)).toHaveText(/^Artists/);
});
