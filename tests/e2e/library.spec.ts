import { expect, test } from './support/origin-inventory';
import { devices } from '@playwright/test';
import { signIn } from './support/b2';
import {
    librariesOf,
    MOVIE_TITLE,
    moviesLibraryId,
    RESTRICTED_PASSWORD,
    RESTRICTED_USER,
    signInToApi,
    withApi
} from './support/server';

/**
 * The page of a library, `/library/<libraryId>`: `LibraryView.tsx`.
 *
 * The Movies library of the server under test has two items, far under a page of the library, so
 * there is no second page to go to: `utils/pagination.test.ts` covers that.
 */

const OTHER_MOVIE_TITLE = 'Transcode Probe';

test.describe('library', () => {
    let libraryId = '';

    test.beforeAll(async () => {
        libraryId = await moviesLibraryId();
    });

    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('shows the grid with both smoke-test movies', async ({ page }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        await expect(
            page.locator('.rf-library-view').getByRole('heading', { level: 1 })
        ).toBeVisible();

        const grid = page.locator('[data-rf-slot="media-grid"]');
        await expect(grid).toBeVisible();
        await expect(grid.locator('[data-rf-slot="media-card"]')).toHaveCount(
            2
        );
        await expect(page.getByText(MOVIE_TITLE)).toBeVisible();
        await expect(page.getByText(OTHER_MOVIE_TITLE)).toBeVisible();
    });

    test('sort order changes the URL and flips card order (SortName asc/desc)', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        const cardTexts = () =>
            page.locator('[data-rf-slot="media-card"]').allTextContents();

        // Default state (no `sort`/`order` params): SortName ascending, so "Smoke Test Movie"
        // sorts before "Transcode Probe".
        await expect
            .poll(async () => (await cardTexts())[0])
            .toContain(MOVIE_TITLE);
        await expect
            .poll(async () => (await cardTexts())[1])
            .toContain(OTHER_MOVIE_TITLE);

        const orderSelect = page.getByRole('combobox', {
            name: /sort order|ordre de tri/i
        });
        // Select by option *value* (`SortOrder.Descending`'s wire value, not its localized
        // label) - `selectOption({ label })` only matches an exact string, not a `RegExp`, so a
        // label-regex match here would silently fail to select anything at runtime.
        await orderSelect.selectOption('Descending');

        await expect(page).toHaveURL(/order=Descending/);
        await expect
            .poll(async () => (await cardTexts())[0])
            .toContain(OTHER_MOVIE_TITLE);
        await expect
            .poll(async () => (await cardTexts())[1])
            .toContain(MOVIE_TITLE);
    });

    test('the year filter narrows the list, and "All" brings every film back', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}`);
        const cards = page.locator(
            '[data-rf-slot="media-grid"] [data-rf-slot="media-card"]'
        );
        await expect(cards).toHaveCount(2);

        const yearSelect = page.getByRole('combobox', { name: /^year$/i });
        await yearSelect.selectOption('2020');
        await expect(page).toHaveURL(/year=2020/);
        await expect(cards).toHaveText([new RegExp(MOVIE_TITLE)]);

        await yearSelect.selectOption('all');
        await expect(page).not.toHaveURL(/year=/);
        await expect(cards).toHaveCount(2);
    });

    test('density toggle switches the grid to compact and persists across reload', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        const grid = page.locator('[data-rf-slot="media-grid"]');
        await expect(grid).toHaveClass(/rf-media-grid--comfortable/);

        const densityToggle = page.getByRole('button', { name: /density/i });
        await densityToggle.click();
        await expect(densityToggle).toHaveAttribute('aria-pressed', 'true');
        await expect(grid).toHaveClass(/rf-media-grid--compact/);

        // Strip the `?density=` param the toggle just wrote (without navigating - `replaceState`
        // doesn't reload) then force a real browser reload, so the fresh mount has nothing but
        // `localStorage` (`getDensityStorageKey`) to resolve density from - proving persistence
        // isn't just the URL param carrying over.
        await page.evaluate((id: string) => {
            window.history.replaceState(
                null,
                '',
                `${window.location.pathname}${window.location.search}#/library/${id}`
            );
        }, libraryId);
        await page.reload();
        await page.waitForLoadState('networkidle');

        await expect(
            page.getByRole('button', { name: /density/i })
        ).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('[data-rf-slot="media-grid"]')).toHaveClass(
            /rf-media-grid--compact/
        );
    });
});

/** How a user gets to a library, and what each kind of address leads to. */
test.describe('library activation', () => {
    let libraryId = '';

    test.beforeAll(async () => {
        libraryId = await moviesLibraryId();
    });

    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    /**
     * The activation itself, exercised the way a user meets it: a real click on a real library card
     * on `/home`. This is the assertion that `getRouteUrl()`'s repoint actually reached the UI —
     * asserting the builder in a unit test proves the string, this proves the journey.
     */
    test('home → library by a real click on a library card', async ({
        page
    }) => {
        const myMedia = page.getByRole('tabpanel');
        await expect(myMedia.getByText(/mes médias|my media/i)).toBeVisible({
            timeout: 15_000
        });

        // Scoped to the card: the app bar links to the same address.
        await page
            .locator(
                `[data-rf-slot="media-card"][href="#/library/${libraryId}"]`
            )
            .click();

        await expect(page).toHaveURL(new RegExp(`#/library/${libraryId}`));
        await expect(
            page.locator('.rf-library-view').getByRole('heading', { level: 1 })
        ).toBeVisible();
        await expect(page.locator('[data-rf-slot="media-grid"]')).toBeVisible();
    });

    /** A shared link lands directly on the destination, with its content, not on Browse. */
    test('deep link straight to a destination renders that destination', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}/genres`);
        await page.waitForLoadState('networkidle');

        await expect(page).toHaveURL(/\/genres$/);
        await expect(
            page.getByRole('tab', { name: /genres/i })
        ).toHaveAttribute('aria-selected', 'true');
    });

    /** Reload must reproduce the destination, which is the point of it being a route segment. */
    test('reload keeps the destination', async ({ page }) => {
        await page.goto(`/#/library/${libraryId}/collections`);
        await page.waitForLoadState('networkidle');

        await page.reload();
        await page.waitForLoadState('networkidle');

        await expect(page).toHaveURL(/\/collections$/);
        await expect(
            page.getByRole('tab', { name: /collections/i })
        ).toHaveAttribute('aria-selected', 'true');
    });

    /**
     * Back/forward across destinations. This is what the design bought by making the destination a
     * route segment rather than local state, and it is only true because switching destination
     * *pushes* a history entry while the URL canonicalizations *replace* — get either wrong and the
     * back button skips a destination or lands on a URL that immediately redirects again.
     */
    test('back and forward walk the destinations in order', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        await page.getByRole('tab', { name: /genres/i }).click();
        await expect(page).toHaveURL(/\/genres$/);

        await page.getByRole('tab', { name: /collections/i }).click();
        await expect(page).toHaveURL(/\/collections$/);

        await page.goBack();
        await expect(page).toHaveURL(/\/genres$/);

        await page.goBack();
        await expect(page).toHaveURL(new RegExp(`#/library/${libraryId}$`));

        await page.goForward();
        await expect(page).toHaveURL(/\/genres$/);
    });

    /**
     * The legacy URL keeps working — and lands *once*. `waitForURL` then a settle check is what
     * distinguishes "redirected" from "redirecting forever": if the two directions overlapped, the
     * URL would keep changing and the second read would differ from the first.
     */
    test('a legacy #/movies URL redirects to the canonical route without bouncing', async ({
        page
    }) => {
        await page.goto(
            `/#/movies?topParentId=${libraryId}&collectionType=movies`
        );
        await page.waitForURL(new RegExp(`#/library/${libraryId}`), {
            timeout: 15_000
        });

        const settled = page.url();
        await page.waitForTimeout(1500);
        expect(page.url()).toBe(settled);
        expect(page.url()).not.toContain('#/movies');

        await expect(page.locator('[data-rf-slot="media-grid"]')).toBeVisible();
    });

    /** A legacy tab whose fate is a destination lands on that destination, not on Browse. */
    test('a legacy tab URL lands on the destination its content moved to', async ({
        page
    }) => {
        await page.goto(`/#/movies?topParentId=${libraryId}&tab=4`);
        await page.waitForURL(/\/genres/, { timeout: 15_000 });

        await expect(
            page.getByRole('tab', { name: /genres/i })
        ).toHaveAttribute('aria-selected', 'true');
    });

    /** A legacy Favorites tab URL becomes Browse carrying the filter — the param must survive. */
    test('a legacy favorites URL arrives with its filter applied', async ({
        page
    }) => {
        await page.goto(`/#/movies?topParentId=${libraryId}&tab=2`);
        await page.waitForURL(/favorite=1/, { timeout: 15_000 });

        expect(page.url()).toContain(`#/library/${libraryId}`);
    });

    /**
     * `/browse` and unknown segments both canonicalize to the short URL, and must do so once. The
     * settle check is the no-loop assertion for the *inbound* direction, the mirror of the legacy
     * test above.
     */
    test('the /browse segment and unknown segments canonicalize once', async ({
        page
    }) => {
        for (const segment of ['browse', 'not-a-destination']) {
            await page.goto(`/#/library/${libraryId}/${segment}`);
            await page.waitForURL(new RegExp(`#/library/${libraryId}(\\?|$)`), {
                timeout: 15_000
            });

            const settled = page.url();
            await page.waitForTimeout(1000);
            expect(page.url()).toBe(settled);
        }
    });

    /** Canonicalizing must not silently discard the query the shared link carried. */
    test('canonicalizing /browse preserves the query string', async ({
        page
    }) => {
        await page.goto(
            `/#/library/${libraryId}/browse?sort=DateCreated&order=Descending`
        );
        await page.waitForURL(new RegExp(`#/library/${libraryId}\\?`), {
            timeout: 15_000
        });

        expect(page.url()).toContain('sort=DateCreated');
        expect(page.url()).toContain('order=Descending');
        expect(page.url()).not.toContain('/browse');
    });

    /**
     * A stale bookmark to a library that no longer exists. No retry is offered: it cannot succeed.
     * An id of zeros would not do here, the server answers it with the user's root folder.
     */
    test('a library id that does not exist shows the not-found state, not a retry loop', async ({
        page
    }) => {
        await page.goto('/#/library/ffffffffffffffffffffffffffffffff');
        await page.waitForLoadState('networkidle');

        await expect(page.locator('[data-rf-slot="state-empty"]')).toBeVisible({
            timeout: 15_000
        });

        // No retry affordance, and no bounce away from the URL that was asked for.
        await expect(
            page.getByRole('button', { name: /retry|réessayer/i })
        ).toHaveCount(0);
        expect(page.url()).toContain(
            '#/library/ffffffffffffffffffffffffffffffff'
        );
    });

    /**
     * The other direction: an item the server knows and this page does not show, here the root
     * folder that an id of zeros names, leaves for the mixed content page and stays there.
     */
    test('a library this route cannot render leaves for its own page and stays left', async ({
        page
    }) => {
        await page.goto('/#/library/00000000000000000000000000000000');
        await page.waitForURL((url) => !url.hash.startsWith('#/library/'), {
            timeout: 15_000
        });

        expect(page.url()).toContain('#/mixed');

        const settled = page.url();
        await page.waitForTimeout(1500);
        expect(page.url()).toBe(settled);
        expect(page.url()).not.toContain('#/library/');
    });
});

const { defaultBrowserType: _phoneBrowser, ...PHONE } = devices['Pixel 5'];

/*
 * The app bar exposes *two* buttons whose accessible name contains "menu" — "Open Menu" (the
 * hamburger) and "User Menu" — so a `/menu/i` name match resolves to two elements and `.first()`
 * only happens to pick the right one. Anchored to the hamburger explicitly.
 */
const OPEN_MENU = /^(open menu|ouvrir le menu)$/i;

/**
 * The same route on a phone viewport. Two things are only true on mobile: the drawer is the way out
 * of a library, and four destinations have to fit 360px without becoming a horizontal carousel —
 * the counted reason design §5 stops at four rather than porting seven tabs.
 */
test.describe('library activation (mobile)', () => {
    /*
     * `devices['Pixel 5']` also carries `defaultBrowserType`, which Playwright refuses inside a
     * `describe` because switching browser forces a new worker — and this config runs a single
     * worker on purpose (see `playwright.config.ts`). Only the viewport/user-agent/touch half is
     * applied; the browser stays the config's chromium, which is what Pixel 5 would have selected
     * anyway.
     */
    test.use(PHONE);

    let libraryId = '';

    test.beforeAll(async () => {
        libraryId = await moviesLibraryId();
    });

    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    /**
     * `AppLayout` shows the menu button when `isDrawerAvailable` knows the route: on a destination it did
     * not know, a phone user would have no way to another library.
     */
    test('the drawer opens from a destination and navigates away', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}/genres`);
        await page.waitForLoadState('networkidle');

        const menuButton = page.getByRole('button', { name: OPEN_MENU });
        await expect(menuButton).toBeVisible({ timeout: 15_000 });
        await menuButton.click();

        const drawer = page.getByRole('presentation').last();
        await expect(drawer.getByText(/home|accueil/i).first()).toBeVisible();

        await drawer
            .getByText(/home|accueil/i)
            .first()
            .click();
        await expect(page).toHaveURL(/#\/home/);
    });

    /** The drawer's own library link must use the repointed URL, like every other entry point. */
    test('the drawer links a movies library to the canonical route', async ({
        page
    }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        await page.getByRole('button', { name: OPEN_MENU }).click();

        // The drawer's `ListItemLink` renders the anchor *as* the MuiListItemButton, so the class
        // and the href are on the same element.
        await expect(
            page.locator(
                `a.MuiListItemButton-root[href*="library/${libraryId}"]`
            )
        ).toBeVisible({ timeout: 15_000 });
    });

    /** Four destinations, one row, no horizontal page scroll at 360px. */
    test('the four destinations fit the phone viewport', async ({ page }) => {
        await page.goto(`/#/library/${libraryId}`);
        await page.waitForLoadState('networkidle');

        await expect(page.locator('[data-rf-slot="tabs"]')).toBeVisible({
            timeout: 15_000
        });
        await expect(page.locator('[data-rf-slot="tab"]')).toHaveCount(4);

        const overflows = await page.evaluate(
            () =>
                document.documentElement.scrollWidth >
                document.documentElement.clientWidth
        );
        expect(overflows).toBe(false);
    });
});

/**
 * The tabs that `utils/legacyLibraryRedirect.ts` leaves on their own pages: Studios, whose address names
 * no studio to filter by, and Playlists, which cross the libraries. `legacyLibraryRedirect.test.ts` covers
 * the same two for series.
 *
 * Nothing announces that no redirect comes: the address is read, and read again a moment later.
 */
test.describe('library legacy holdouts (Studios/Playlists)', () => {
    let libraryId = '';

    test.beforeAll(async () => {
        libraryId = await moviesLibraryId();
    });

    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    for (const [tab, name] of [
        ['5', 'Studios'],
        ['6', 'Playlists']
    ] as const) {
        test(`a legacy ${name} URL (tab=${tab}) stays on the legacy page — no redirect to /library`, async ({
            page
        }) => {
            await page.goto(`/#/movies?topParentId=${libraryId}&tab=${tab}`);
            await page.waitForLoadState('networkidle');

            const settled = page.url();
            await page.waitForTimeout(1500);
            expect(page.url()).toBe(settled);
            expect(page.url()).toContain('#/movies');
            expect(page.url()).toContain(`tab=${tab}`);
            expect(page.url()).not.toContain('#/library/');
        });
    }
});

/**
 * A library the user may not open. The server hides that it exists: the first call of the page,
 * `GET /Items/{itemId}`, answers 404 as for a library that is gone, and the page says the same.
 */
test.describe('library access restriction (restricted user)', () => {
    let withheldId = '';

    test.beforeAll(async () => {
        const withheld = (await withApi(librariesOf)).find(
            ({ CollectionType }) => CollectionType === 'homevideos'
        );
        expect(
            withheld,
            'the server under test must have a home videos library'
        ).toBeTruthy();
        withheldId = withheld!.Id;

        const restricted = await signInToApi(
            RESTRICTED_USER,
            RESTRICTED_PASSWORD
        );
        const granted = await librariesOf(restricted);
        await restricted.api.dispose();
        expect(granted.map(({ CollectionType }) => CollectionType)).toEqual([
            'movies'
        ]);
    });

    test.beforeEach(async ({ page }) => {
        await signIn(page, RESTRICTED_USER, RESTRICTED_PASSWORD);
    });

    test("the withheld library is absent from the restricted user's home", async ({
        page
    }) => {
        await page.goto('/#/home');
        // Home is ready when the granted library's card is VISIBLE — a bare text match is not
        // enough, because the (closed) nav drawer also contains a hidden "Movies" entry.
        await expect(
            page.getByText('Movies').filter({ visible: true }).first()
        ).toBeVisible({ timeout: 20_000 });
        // The withheld library appears NOWHERE — not even hidden markup mentions it, because
        // /UserViews (which feeds home and the drawer alike) already excluded it server-side.
        await expect(page.getByText('Codec Probes')).toHaveCount(0);
    });

    test("directly addressing the withheld library shows the not-found state — the server's real privacy-preserving 404, no retry, no bounce", async ({
        page
    }) => {
        await page.goto(`/#/library/${withheldId}`);

        // The not-found EmptyState, selected by the REAL 404 the server answers on the info
        // fetch: existence is masked, so a withheld library is indistinguishable from a deleted
        // one. Asserting an "Access denied" screen here would test a state the product cannot
        // reach on this journey — see the describe header.
        const state = page.locator('[data-rf-slot="state-empty"]');
        await expect(state).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('Library not found')).toBeVisible();

        // Not retryable — retrying cannot succeed whether the library is gone or withheld.
        await expect(
            page.getByRole('button', { name: /retry|réessayer/i })
        ).toHaveCount(0);

        // And no bounce: the URL asked for is the URL kept (same settle proof as the
        // not-found case above).
        const settled = page.url();
        await page.waitForTimeout(1500);
        expect(page.url()).toBe(settled);
        expect(page.url()).toContain(`#/library/${withheldId}`);
    });
});
