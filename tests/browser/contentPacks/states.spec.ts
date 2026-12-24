/** What the content packs show while they load, when there are none, and when something fails. */
import { expect, test } from '../support/test';
import {
    PAGE,
    cardTitles,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { quiet } from '../support/quiet';
import { noPacks, servePacks } from './support/packs';

test.describe('the list', () => {
    test('shows a loading state until the server answers', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        const release = server.hold('GET /ContentPacks');

        await openList(page);
        await expect(
            page.locator(`${PAGE} [data-rf-slot="state-loading"]`)
        ).toBeVisible();
        await expect(
            page.locator(`${PAGE} [data-rf-slot="media-card"]`)
        ).toHaveCount(0);

        release();
        await settled(page);
        expect(await cardTitles(page)).toHaveLength(3);
    });

    test('says so when there are no packs, and still offers the manager a way to make one', async ({
        page,
        serve
    }) => {
        await servePacks(serve, { packs: noPacks() });

        await openList(page);
        await settled(page);

        await expect(
            page.locator('[data-rf-slot="state-empty"]')
        ).toBeVisible();
        await expect(
            page.locator(`${PAGE} [data-rf-slot="media-card"]`)
        ).toHaveCount(0);
        // The manager's create control is still there: an empty list is where it matters most.
        await expect(page.locator(sel('create'))).toBeVisible();
        // The heading is present in this state too.
        await expect(page.locator(sel('mosaic-heading'))).toBeVisible();
    });

    test('offers a retry after a failure, and recovers', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        const repair = server.refuse('GET /ContentPacks', 500);

        await openList(page);
        await settled(page);

        const error = page.locator('[data-rf-slot="state-error"]');
        await expect(error).toBeVisible();

        repair();
        await error.locator('button').click();

        await expect.poll(() => cardTitles(page)).toHaveLength(3);
        await expect(error).toHaveCount(0);
    });
});

test.describe('one pack', () => {
    test('an empty pack says so without suggesting anything is hidden', async ({
        page,
        serve
    }) => {
        await servePacks(serve);

        await openPack(page, 'pack-empty');
        await settled(page);

        await expect(page.locator(sel('pack-name'))).toHaveText('Nothing yet');
        await expect(page.locator(sel('pack-count'))).toContainText('0');
        await expect(
            page.locator('[data-rf-slot="state-empty"]')
        ).toBeVisible();
    });

    test('offers a retry after an items failure, and recovers', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        const repair = server.refuse('GET /ContentPacks/:pack/Items', 500);

        await openPack(page, 'pack-weeknights');
        await settled(page);

        // The pack itself loaded, so the heading is real and only the items region failed.
        await expect(page.locator(sel('pack-name'))).toHaveText('Weeknights');
        const error = page.locator('[data-rf-slot="state-error"]');
        await expect(error).toBeVisible();

        repair();
        await error.locator('button').click();
        await expect.poll(() => cardTitles(page)).toHaveLength(4);
    });

    test('a 404 says the pack is unavailable and offers no retry', async ({
        page,
        serve
    }) => {
        await servePacks(serve);

        await openPack(page, 'pack-that-does-not-exist');
        await settled(page);

        await expect(
            page.locator('[data-rf-slot="state-empty"]')
        ).toBeVisible();
        // No retry: a retry cannot change the answer, and offering one would imply it might.
        await expect(page.locator('[data-rf-slot="state-error"]')).toHaveCount(
            0
        );
        await expect(page.locator(sel('pack-name'))).toHaveCount(0);
    });

    test('a card whose item has no artwork shows the placeholder', async ({
        page,
        serve
    }) => {
        await servePacks(serve);

        await openPack(page, 'pack-archive');
        await settled(page);

        const card = page
            .locator(`${PAGE} [data-rf-slot="media-card"]`)
            .first();
        await expect(card).toBeVisible();
        await expect(card.locator('.rf-media-card__placeholder')).toHaveCount(
            1
        );
        await expect(card.locator('img')).toHaveCount(0);
    });

    test('a rename that fails leaves the dialog open and the heading unchanged', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);

        await openPack(page, 'pack-weeknights');
        await settled(page);

        server.refuse('POST /ContentPacks/:pack', 500);
        await page.locator(sel('detail-rename')).click();
        await page
            .locator('[role="dialog"] input[name="contentPackName"]')
            .fill('Something else');
        await page
            .locator('[role="dialog"] form button[type="submit"]')
            .click();

        await expect(page.locator(sel('form-error'))).toBeVisible();
        await expect(page.locator(sel('pack-name'))).toHaveText('Weeknights');
        expect(page.url()).toContain('pack-weeknights');
    });

    test('navigating rapidly between two packs never shows the wrong one', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        // The first pack's answer arrives after the second one's.
        const release = server.hold('GET /ContentPacks/pack-weeknights');

        await page.goto('/#/contentpacks/pack-weeknights');
        await page.waitForSelector(PAGE, { timeout: 45_000 });
        await page.goto('/#/contentpacks/pack-archive');
        await page.waitForSelector(`${PAGE} ${sel('pack-name')}`, {
            timeout: 45_000
        });

        await expect(page.locator(sel('pack-name'))).toHaveText('Archive');
        await expect(page.locator(sel('pack-count'))).toContainText('1');

        release();
        await quiet(page);
        await expect(page.locator(sel('pack-name'))).toHaveText('Archive');
        await expect(page.locator(sel('pack-count'))).toContainText('1');
        expect(await cardTitles(page)).toEqual([
            'Fixture Movie Without Artwork'
        ]);
    });
});
