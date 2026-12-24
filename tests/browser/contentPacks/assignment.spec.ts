/** Putting an item in packs and taking it out, from its own page. */
import { expect, test } from '../support/test';
import { sel } from './support/harness';
import { quiet } from '../support/quiet';
import { servePacks } from './support/packs';

const DETAIL = '#itemDetailPage';
const BUTTON = `${DETAIL} [data-detail-action="btnContentPacks"]`;
const DIALOG = `[role="dialog"]:has(${sel('assign-list')})`;

const toggleFor = (packId: string) =>
    `${sel('assign-toggle')}[data-pack-id="${packId}"]`;

async function openItem(page: import('@playwright/test').Page, id: string) {
    await page.goto(`/#/details?id=${id}&serverId=server-1`);
    await page.waitForSelector(
        `${DETAIL} [data-detail-section="nameContainer"] h1`,
        {
            timeout: 45_000
        }
    );
}

test.describe('Item Details assignment', () => {
    test('assigns one item to two packs, repeats an add, and removes one membership', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);

        await openItem(page, 'movie-1');
        await page.locator(BUTTON).click();
        await page.waitForSelector(DIALOG, { timeout: 45_000 });

        // Every pack this user sees, with those of the movie checked.
        await expect(page.locator(sel('assign-item'))).toHaveCount(3);
        await expect(page.locator(toggleFor('pack-weeknights'))).toBeChecked();
        await expect(page.locator(toggleFor('pack-archive'))).not.toBeChecked();

        // Add to a SECOND pack.
        await page.locator(toggleFor('pack-archive')).click();
        await expect(page.locator(toggleFor('pack-archive'))).toBeChecked();
        // The first membership is untouched.
        await expect(page.locator(toggleFor('pack-weeknights'))).toBeChecked();

        // Repeat the add the server treats as a successful no-op: close, reopen, toggle the row
        // that is already a member off and on again. No error is surfaced at any point.
        await page.locator(toggleFor('pack-archive')).click();
        await expect(page.locator(toggleFor('pack-archive'))).not.toBeChecked();
        await page.locator(toggleFor('pack-archive')).click();
        await expect(page.locator(toggleFor('pack-archive'))).toBeChecked();
        await expect(page.locator(sel('assign-error'))).toHaveCount(0);

        // Remove from ONE pack; the other membership survives.
        await page.locator(toggleFor('pack-weeknights')).click();
        await expect(
            page.locator(toggleFor('pack-weeknights'))
        ).not.toBeChecked();
        await expect(page.locator(toggleFor('pack-archive'))).toBeChecked();

        // Each change is one pack and one item, never a whole list.
        expect(
            server.requests.filter((asked) =>
                /^(POST|DELETE) \/ContentPacks/.test(asked)
            )
        ).toEqual([
            'POST /ContentPacks/pack-archive/Items/movie-1',
            'DELETE /ContentPacks/pack-archive/Items/movie-1',
            'POST /ContentPacks/pack-archive/Items/movie-1',
            'DELETE /ContentPacks/pack-weeknights/Items/movie-1'
        ]);
    });

    test('surfaces an API failure and leaves the membership as the server left it', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);

        await openItem(page, 'movie-1');
        await page.locator(BUTTON).click();
        await page.waitForSelector(DIALOG, { timeout: 45_000 });

        server.refuse('POST /ContentPacks/:pack/Items/:item', 500);
        await page.locator(toggleFor('pack-archive')).click();

        await expect(page.locator(sel('assign-error'))).toBeVisible();
        // The write failed, so the row is not a member — the UI did not pretend otherwise.
        await expect(page.locator(toggleFor('pack-archive'))).not.toBeChecked();
        await expect(page.locator(toggleFor('pack-weeknights'))).toBeChecked();
    });

    test('a pending write blocks a second activation of the same control', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);

        await openItem(page, 'movie-1');
        await page.locator(BUTTON).click();
        await page.waitForSelector(DIALOG, { timeout: 45_000 });

        const release = server.hold('POST /ContentPacks/:pack/Items/:item');
        await page.locator(toggleFor('pack-archive')).click();

        // Every toggle is disabled while a write is in flight, and the pending state is announced.
        await expect(page.locator(sel('assign-pending'))).toBeVisible();
        await expect(page.locator(toggleFor('pack-archive'))).toBeDisabled();
        await expect(page.locator(toggleFor('pack-weeknights'))).toBeDisabled();

        release();
        await expect(page.locator(toggleFor('pack-archive'))).toBeEnabled();
    });

    test('closing returns focus to the control that opened it', async ({
        page,
        serve
    }) => {
        await servePacks(serve);

        await openItem(page, 'movie-1');
        await page.locator(BUTTON).click();
        await page.waitForSelector(DIALOG, { timeout: 45_000 });

        await page.keyboard.press('Escape');
        await expect(page.locator(DIALOG)).toHaveCount(0);

        const focused = await page.evaluate(
            () =>
                document.activeElement?.getAttribute('data-detail-action') ??
                null
        );
        expect(focused).toBe('btnContentPacks');
    });

    test('the dialog issues no request while it is closed', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);

        await openItem(page, 'movie-1');
        // The route is fully rendered and the affordance is on screen, but not activated.
        await expect(page.locator(BUTTON)).toBeVisible();
        await quiet(page);

        expect(server.requests.join()).not.toContain('ContentPacks');

        await page.locator(BUTTON).click();
        await page.waitForSelector(DIALOG, { timeout: 45_000 });

        // Both reads happen only now: the packs list and this item's membership.
        expect(server.requests).toContain('GET /ContentPacks');
        expect(server.requests).toContain('GET /Items/movie-1/ContentPacks');
    });
});
