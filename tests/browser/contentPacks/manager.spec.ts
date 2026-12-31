/** What a manager does with packs: creating, renaming, ordering, opening and deleting them. */
import { expect, test } from '../support/test';
import {
    PAGE,
    cardHrefs,
    cardSubtitles,
    cardTitles,
    deleteCancel,
    deleteConfirm,
    deleteDialog,
    focusedMarker,
    formCancel,
    formDialog,
    formName,
    formSubmit,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { servePacks } from './support/packs';

test.describe('desktop manager', () => {
    test('shows representative artwork, and the placeholder where the server named none', async ({
        page,
        serve
    }) => {
        await servePacks(serve);
        await openList(page);
        await settled(page);

        const cards = page.locator(`${PAGE} [data-rf-slot="media-card"]`);

        // Pack 1: the server named `movie-1`, so the card asked for THAT item's image and no other.
        const src = await cards
            .nth(0)
            .locator('img')
            .first()
            .getAttribute('src');
        expect(src).toContain('/Items/movie-1/Images');

        // Pack 2: `RepresentativeItemId` is null. The card shows its placeholder and asks for
        // nothing — in particular it does not fall back to the pack's first member.
        await expect(cards.nth(1).locator('img')).toHaveCount(0);
        expect(
            await cards.nth(1).evaluate((node) => node.innerHTML)
        ).not.toContain('movie-2');
    });

    test('creates a pack, and refuses a duplicate name with the server 409', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openList(page);
        await settled(page);

        // The duplicate-name failure first, so the successful create afterwards proves the dialog
        // recovered rather than that it was never in an error state.
        const accept = server.refuse('POST /ContentPacks', 409);
        await page.locator(sel('create')).click();
        await formName(page).fill('Weeknights');
        await formSubmit(page).click();

        await expect(formDialog(page).locator(sel('form-error'))).toHaveText(
            'A content pack with that name already exists.'
        );
        // Still open, still holding what was typed: the write failed, nothing was created.
        await expect(formName(page)).toHaveValue('Weeknights');
        expect(await cardTitles(page)).toHaveLength(3);

        accept();
        await formName(page).fill('Sunday mornings');
        await formSubmit(page).click();

        await expect(formDialog(page)).toHaveCount(0);
        await expect
            .poll(() => cardTitles(page))
            .toEqual([
                'Weeknights',
                'Archive',
                'Nothing yet',
                'Sunday mornings'
            ]);

        const creations = server.asked('POST /ContentPacks');
        expect(creations).toHaveLength(2);
        expect(creations[1].body).toEqual({
            Name: 'Sunday mornings',
            Description: null,
            Media: 'Any',
            FillsItself: false
        });
    });

    test('renames from the list without touching order, counts or artwork', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openList(page);
        await settled(page);

        const subtitlesBefore = await cardSubtitles(page);
        const hrefsBefore = await cardHrefs(page);

        await page
            .locator(`${sel('manage-item')} ${sel('rename')}`)
            .first()
            .click();
        await expect(formName(page)).toHaveValue('Weeknights');
        await formName(page).fill('Weeknight picks');
        await formSubmit(page).click();

        await expect(formDialog(page)).toHaveCount(0);
        await expect
            .poll(() => cardTitles(page))
            .toEqual(['Weeknight picks', 'Archive', 'Nothing yet']);

        // Identity, ordering and every server projection are unchanged: the rename moved one field.
        expect(await cardHrefs(page)).toEqual(hrefsBefore);
        expect(await cardSubtitles(page)).toEqual(subtitlesBefore);

        expect(server.asked('POST /ContentPacks/:pack')[0].body).toMatchObject({
            Name: 'Weeknight picks'
        });
    });

    test('reorders through explicit controls, sending every id exactly once', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openList(page);
        await settled(page);

        // First pack's move-up is disabled; last pack's move-down is disabled.
        const up = page.locator(sel('move-up'));
        const down = page.locator(sel('move-down'));
        await expect(up.nth(0)).toBeDisabled();
        await expect(down.nth(2)).toBeDisabled();

        await down.nth(0).click();

        await expect
            .poll(() => cardTitles(page))
            .toEqual(['Archive', 'Weeknights', 'Nothing yet']);

        expect(server.asked('POST /ContentPacks/Order')[0].body).toEqual({
            PackIds: ['pack-archive', 'pack-weeknights', 'pack-empty']
        });

        // Focus follows the pack that moved, not the position it moved into.
        await expect.poll(() => focusedMarker(page)).toBe('move-down');
        const focusedLabel = await page.evaluate(() =>
            document.activeElement?.getAttribute('aria-label')
        );
        expect(focusedLabel).toContain('Weeknights');
    });

    test('opens a mixed-media pack and resolves each family correctly', async ({
        page,
        serve
    }) => {
        await servePacks(serve);
        await openList(page);
        await settled(page);

        await page
            .locator(`${PAGE} [data-rf-slot="media-card"]`)
            .first()
            .click();
        await page.waitForSelector(`${PAGE} ${sel('pack-name')}`, {
            timeout: 45_000
        });
        await settled(page);

        await expect(page.locator(sel('pack-name'))).toHaveText('Weeknights');
        // The count is the server's `VisibleItemCount` (9), NOT the four items on this page.
        await expect(page.locator(sel('pack-count'))).toContainText('9');

        expect(await cardTitles(page)).toEqual([
            'Fixture Movie',
            'Episode 1',
            'Fixture Album',
            'Fixture Book'
        ]);

        // One shape for the whole grid, whatever the kinds of its items.
        const aspects = await page.$$eval(
            `${PAGE} [data-rf-slot="media-card"]`,
            (nodes) =>
                nodes.map(
                    (node) =>
                        [...node.classList].find((name) =>
                            name.startsWith('rf-media-card--')
                        ) ?? ''
                )
        );
        expect(new Set(aspects).size).toBe(1);
        expect(aspects[0]).not.toBe('');

        const hrefs = await cardHrefs(page);
        // Every family resolves to a details destination carrying its own id.
        expect(hrefs[0]).toContain('movie-1');
        expect(hrefs[1]).toContain('episode-1');
        expect(hrefs[2]).toContain('album-1');
        expect(hrefs[3]).toContain('book-1');

        // The episode has no Primary tag of its own, so the adapter inherits the series artwork.
        const episodeImage = await page
            .locator(`${PAGE} [data-rf-slot="media-card"]`)
            .nth(1)
            .locator('img')
            .getAttribute('src');
        expect(episodeImage).toContain('/Items/series-1/Images');
    });

    test('renames from the detail route while the URL and the id stay put', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openPack(page, 'pack-weeknights');
        await settled(page);

        const urlBefore = page.url();
        const itemsBefore = await cardTitles(page);

        await page.locator(sel('detail-rename')).click();
        await expect(formName(page)).toHaveValue('Weeknights');
        await formName(page).fill('Weeknight picks');
        await formSubmit(page).click();

        await expect(formDialog(page)).toHaveCount(0);
        await expect(page.locator(sel('pack-name'))).toHaveText(
            'Weeknight picks'
        );

        expect(page.url()).toBe(urlBefore);
        expect(page.url()).toContain('pack-weeknights');
        // Membership and ordering are untouched: the same items, in the same order.
        expect(await cardTitles(page)).toEqual(itemsBefore);
        // The count came from the response, not from a local edit.
        await expect(page.locator(sel('pack-count'))).toContainText('9');

        const renames = server.asked('POST /ContentPacks/pack-weeknights');
        expect(renames).toHaveLength(1);
        expect(renames[0].body).toMatchObject({ Name: 'Weeknight picks' });

        // And the LIST now shows the new name, from the same response.
        await openList(page);
        await settled(page);
        expect(await cardTitles(page)).toEqual([
            'Weeknight picks',
            'Archive',
            'Nothing yet'
        ]);
    });

    test('deletes from the detail route: full warning, safe return, no stale cache', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openPack(page, 'pack-weeknights');
        await settled(page);

        await page.locator(sel('detail-delete')).click();

        // The whole seven-part scope sentence, naming the pack.
        await expect(
            deleteDialog(page).locator(sel('delete-target'))
        ).toHaveText('Weeknights');
        const scope = await deleteDialog(page)
            .locator(sel('delete-scope'))
            .textContent();
        for (const clause of [
            'the pack',
            'membership links',
            'No media',
            'no file',
            'no metadata',
            'no collection',
            'no library'
        ]) {
            expect(scope?.toLowerCase()).toContain(clause.toLowerCase());
        }

        // A failed delete leaves the viewer where they were, with the truth on screen.
        const accept = server.refuse('DELETE /ContentPacks/:pack', 500);
        await deleteConfirm(page).click();
        await expect(
            deleteDialog(page).locator(sel('delete-error'))
        ).toBeVisible();
        expect(page.url()).toContain('pack-weeknights');
        await expect(page.locator(sel('pack-name'))).toHaveText('Weeknights');

        // The successful one leaves the route, once.
        accept();
        await deleteConfirm(page).click();

        await page.waitForFunction(
            () => window.location.hash === '#/contentpacks',
            undefined,
            { timeout: 45_000 }
        );
        await settled(page);

        // Focus landed on a meaningful destination, and the page said what happened.
        await expect.poll(() => focusedMarker(page)).toBe('mosaic-heading');
        await expect(page.locator(sel('deleted-notice'))).toContainText(
            'Weeknights'
        );

        expect(await cardTitles(page)).toEqual(['Archive', 'Nothing yet']);

        // Revisiting the deleted URL shows the server's answer, never the copy that was on screen.
        server.forget();
        await openPack(page, 'pack-weeknights');
        await settled(page);
        await expect(page.locator(sel('pack-name'))).toHaveCount(0);
        await expect(
            page.locator('[data-rf-slot="state-empty"]')
        ).toBeVisible();
        expect(server.requests).toContain('GET /ContentPacks/pack-weeknights');
    });

    test('the former members are still reachable and still playable', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve);
        await openPack(page, 'pack-weeknights');
        await settled(page);

        await page.locator(sel('detail-delete')).click();
        await deleteConfirm(page).click();
        await page.waitForFunction(
            () => window.location.hash === '#/contentpacks',
            undefined,
            { timeout: 45_000 }
        );

        // The item route the pack used to link to still resolves, and still offers Play.
        await page.goto('/#/details?id=movie-1&serverId=server-1');
        await page.waitForSelector(
            '#itemDetailPage [data-detail-section="nameContainer"] h1',
            { timeout: 45_000 }
        );
        await expect(
            page.locator('#itemDetailPage [data-detail-action="btnPlay"]')
        ).toBeVisible();
    });

    test('a dismissed dialog returns focus to the control that opened it', async ({
        page,
        serve
    }) => {
        await servePacks(serve);
        await openPack(page, 'pack-weeknights');
        await settled(page);

        await page.locator(sel('detail-rename')).click();
        await formCancel(page).click();
        await expect(formDialog(page)).toHaveCount(0);
        await expect.poll(() => focusedMarker(page)).toBe('detail-rename');

        await page.locator(sel('detail-delete')).click();
        await deleteCancel(page).click();
        await expect(deleteDialog(page)).toHaveCount(0);
        await expect.poll(() => focusedMarker(page)).toBe('detail-delete');
    });
});
