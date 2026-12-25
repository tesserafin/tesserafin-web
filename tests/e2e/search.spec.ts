import { expect, test } from '../support/test';
import { type Page } from '@playwright/test';
import { navSearch, signIn } from './support/b2';
import {
    itemIdByTitle,
    MOVIE_TITLE,
    RESTRICTED_PASSWORD,
    RESTRICTED_USER,
    withApi
} from './support/server';

/**
 * A user finds an item: from the Search control of the shell to the page of the item searched for. Its id
 * comes from the API, so that "a page opened" is not enough.
 */

/** Seeded into the "Codec Probes" library, which the restricted user is NOT granted. */
const WITHHELD_TITLE = 'Remux Probe';
/** Matches nothing in either library. */
const NO_MATCH = 'zzzznosuchtitlezzzz';

/**
 * Opens Search THROUGH THE REAL UI — the app bar control, not a hand-written hash. That is
 * the point of the coverage: a user must be able to reach Search, not merely be able to be
 * put there.
 */
async function openSearch(page: Page) {
    const searchControl = navSearch(page);
    await expect(
        searchControl,
        'the app bar must offer a Search control'
    ).toBeVisible({ timeout: 25_000 });
    await searchControl.click();
    await page.waitForURL('**/#/search**', { timeout: 15_000 });
    return page.locator('.rf-search__field input:visible').first();
}

test.describe('search', () => {
    test('a seeded title is findable, and its card opens that exact item', async ({
        page
    }) => {
        const expectedId = await withApi((session) =>
            itemIdByTitle(session, MOVIE_TITLE)
        );
        await signIn(page);
        const field = await openSearch(page);
        await expect(
            field,
            'the search field must be present and focusable'
        ).toBeVisible({ timeout: 15_000 });

        await field.fill(MOVIE_TITLE);

        // The query is debounced by 500 ms and then issued. Wait on the product's own
        // result state, never on a fixed delay.
        const card = page
            .locator(
                `.rf-search__results:not(:has(#rf-search-Suggestions)) a[href*="${expectedId}"]:not([tabindex="-1"])`
            )
            .first();
        await expect(
            card,
            'the seeded movie must appear in the search results'
        ).toBeVisible({ timeout: 25_000 });

        // OPEN THE CARD BY KEYBOARD ACTIVATION: focus the card's one tab stop (its title
        // link, or the card itself on TV; the artwork link is out of the tab order), press Enter. A pointer
        // click on the artwork's centre would land on the hover overlay's Play button and
        // start playback instead of opening the item, which is not what this test claims.
        await card.focus();
        await card.press('Enter');

        // IDENTITY, not "a detail page appeared". Both the route and the rendered
        // heading must name the item the server resolved the title to.
        await page.waitForURL(`**/#/details?id=${expectedId}**`, {
            timeout: 25_000
        });
        await expect(
            page.getByRole('heading', { level: 1 }),
            'the opened detail page must be the item that was searched for'
        ).toContainText(MOVIE_TITLE, { timeout: 25_000 });
    });

    test('every search call carries the session token and succeeds', async ({
        page
    }) => {
        await signIn(page);
        const field = await openSearch(page);
        await expect(field).toBeVisible({ timeout: 15_000 });

        // Every query the search page issues for a term, through the generated SDK.
        const searchCalls: Promise<void>[] = [];
        page.on('response', (response) => {
            const url = new URL(response.url());
            if (
                url.searchParams.get('searchTerm') !== MOVIE_TITLE ||
                !/\/(Items|Artists|Persons|Studios|LiveTv\/Programs)$/i.test(
                    url.pathname
                )
            ) {
                return;
            }
            searchCalls.push(
                response
                    .request()
                    .headerValue('authorization')
                    .then((auth) => {
                        expect(
                            auth,
                            `${url.pathname} must carry the session token`
                        ).toMatch(/^MediaBrowser .*Token="[^"]+"/);
                        expect(
                            response.status(),
                            `${url.pathname} must succeed`
                        ).toBeLessThan(300);
                    })
            );
        });
        const image = page.waitForResponse(
            (res) =>
                /\/Items\/[^/]+\/Images\/\w+$/i.test(
                    new URL(res.url()).pathname
                ),
            { timeout: 25_000 }
        );

        await field.fill(MOVIE_TITLE);
        await expect(
            page
                .locator(
                    '.rf-search__results:not(:has(#rf-search-Suggestions)) a[href*="details"]'
                )
                .first()
        ).toBeVisible({ timeout: 25_000 });

        await expect
            .poll(() => searchCalls.length, {
                message: 'the search page must query the server for the term'
            })
            .toBeGreaterThan(0);
        await Promise.all(searchCalls);

        const imageResponse = await image;
        expect(imageResponse.status(), 'result artwork must load').toBe(200);
        expect(
            new URL(imageResponse.url()).searchParams.has('api_key'),
            'an image URL never carries the access token'
        ).toBe(false);
    });

    test('a query that matches nothing reports no results rather than an empty screen', async ({
        page
    }) => {
        await signIn(page);
        const field = await openSearch(page);
        await field.fill(NO_MATCH);

        await expect(
            page.locator('[data-rf-slot="state-empty"]'),
            'a search with no matches must say so'
        ).toBeVisible({ timeout: 25_000 });
        await expect(
            page.locator(
                '.rf-search__results:not(:has(#rf-search-Suggestions)) a[href*="#/details"]'
            ),
            'a search with no matches must not still be showing result cards'
        ).toHaveCount(0);
    });

    test('search does not surface an item from a library the user was not granted', async ({
        page
    }) => {
        // The rig grants the restricted user Movies only; "Remux Probe" lives in the
        // withheld "Codec Probes" library. Admin resolves its id, then the restricted user
        // searches for it and must not be offered it.
        const withheldId = await withApi((session) =>
            itemIdByTitle(session, WITHHELD_TITLE)
        );

        await signIn(page, RESTRICTED_USER, RESTRICTED_PASSWORD);
        const field = await openSearch(page);
        await field.fill(WITHHELD_TITLE);

        // Wait on a settled state before asserting an absence: the "no results" message is
        // the product's own end state for this query, so this is not a bare sleep.
        await expect(
            page.locator('[data-rf-slot="state-empty"]'),
            'the restricted user must be told there is nothing to show'
        ).toBeVisible({ timeout: 25_000 });
        await expect(
            page.locator(
                `.rf-search__results:not(:has(#rf-search-Suggestions)) a[href*="${withheldId}"]`
            ),
            'search must not surface an item from a library the user was not granted'
        ).toHaveCount(0);
    });
});
