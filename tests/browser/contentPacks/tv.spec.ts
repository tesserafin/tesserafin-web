/** The content packs with the keys of a remote. */
import { ALBUM, ARTIST } from '../support/items';
import { photoPack } from '../support/photos';
import { expect, test } from '../support/test';
import {
    PAGE,
    cardTitles,
    deleteDialog,
    focusedMarker,
    formDialog,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { servePacks } from './support/packs';

const focusedAttribute = (
    page: import('@playwright/test').Page,
    name: string
) =>
    page.evaluate(
        (attribute) => document.activeElement?.getAttribute(attribute) ?? null,
        name
    );

test.describe('TV / remote', () => {
    test('arrows move the focus between the controls of the manager', async ({
        page,
        serve
    }) => {
        await servePacks(serve, { layout: 'tv' });
        await openList(page);
        await settled(page);

        await page.locator(sel('create')).focus();
        for (const key of ['ArrowDown', 'ArrowUp']) {
            const before = (await focusedMarker(page)) ?? '';
            await page.keyboard.press(key);
            await expect.poll(() => focusedMarker(page)).not.toBe(before);
            expect(await focusedMarker(page)).not.toBe('body');
        }
    });

    test('Enter on a card opens the pack, and back returns to the list', async ({
        page,
        serve
    }) => {
        await servePacks(serve, { layout: 'tv' });
        await openList(page);
        await settled(page);

        const card = page
            .locator(`${PAGE} [data-rf-slot="media-card"]`)
            .first();
        await card.focus();
        expect(await focusedAttribute(page, 'data-rf-slot')).toBe('media-card');

        await page.keyboard.press('Enter');
        await page.waitForSelector(`${PAGE} ${sel('pack-name')}`, {
            timeout: 45_000
        });
        await expect(page.locator(sel('pack-name'))).toHaveText('Weeknights');

        // The remote's back button. In TV layout `Escape` is routed to `inputManager`'s `back`
        // command, which is the same path a real remote takes.
        await page.keyboard.press('Escape');
        await page.waitForFunction(
            () => window.location.hash === '#/contentpacks',
            undefined,
            { timeout: 45_000 }
        );
        // The address changes first: the pack's own page stays up until the list replaces it.
        await expect(page.locator(sel('pack-name'))).toHaveCount(0);
        await settled(page);
        expect(await cardTitles(page)).toHaveLength(3);
    });

    test('music is read by artist from the remote, and again after a return', async ({
        page,
        serve
    }) => {
        await servePacks(serve, {
            layout: 'tv',
            packs: {
                packs: [
                    {
                        Id: 'pack-music',
                        Name: 'Music',
                        Media: 'Music',
                        VisibleItemCount: 1,
                        items: [ALBUM],
                        artists: [ARTIST]
                    }
                ],
                memberships: {}
            }
        });
        await openPack(page, 'pack-music');
        await expect.poll(() => cardTitles(page)).toEqual([ALBUM.Name]);

        await page.getByRole('tab', { name: 'Albums' }).focus();
        await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('tab', { name: 'Artists' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect.poll(() => cardTitles(page)).toEqual([ARTIST.Name]);

        await openList(page);
        await openPack(page, 'pack-music');
        await expect.poll(() => cardTitles(page)).toEqual([ARTIST.Name]);
    });

    test('photos are gone through with the arrows, on the whole screen', async ({
        page,
        serve
    }) => {
        await servePacks(serve, {
            layout: 'tv',
            packs: { packs: [photoPack(230)], memberships: {} }
        });
        await openPack(page, 'pack-photos');
        await page.getByRole('button', { name: 'Full screen' }).focus();
        await page.keyboard.press('Enter');
        const whole = page.getByRole('dialog', { name: 'Summer' });
        const focused = whole.locator('.rf-photo-wall a:focus');
        await expect(focused).toHaveAttribute('data-index', '0');

        // Down to photos that were not there at first, each one in sight.
        const place = async () =>
            Number(await focused.getAttribute('data-index'));
        for (let before = 0; before < 100; before = await place()) {
            await page.keyboard.press('ArrowDown');
            await expect.poll(place).toBeGreaterThan(before);
            await expect(focused).toBeInViewport({ ratio: 0.9 });
        }

        const chosen = await focused.getAttribute('data-index');
        await page.keyboard.press('Enter');
        await expect(page.locator('.slideshowDialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('.slideshowDialog')).toHaveCount(0);
        await expect(focused).toHaveAttribute('data-index', chosen ?? '');

        await page.keyboard.press('Escape');
        await expect(whole).toHaveCount(0);
        await expect(
            page.getByRole('button', { name: 'Full screen' })
        ).toBeFocused();
    });

    test('reorder works from the remote, and is not drag-only', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve, { layout: 'tv' });
        await openList(page);
        await settled(page);

        // No drag handle exists anywhere in this surface. That is the design: move-up/move-down
        // buttons work with a pointer, a keyboard AND a remote; drag-and-drop works with one.
        await expect(page.locator('[draggable="true"]')).toHaveCount(0);

        await page.locator(sel('move-down')).first().focus();
        await page.keyboard.press('Enter');

        await expect
            .poll(() => cardTitles(page))
            .toEqual(['Archive', 'Weeknights', 'Nothing yet']);
        await expect.poll(() => focusedMarker(page)).toBe('move-down');
        expect(await focusedAttribute(page, 'aria-label')).toContain(
            'Weeknights'
        );

        await page.keyboard.press('Enter');
        await expect
            .poll(() => cardTitles(page))
            .toEqual(['Archive', 'Nothing yet', 'Weeknights']);
        // Its move-down is disabled at the end of the list, so focus lands on the control that can
        // undo the move rather than on the document body.
        await expect.poll(() => focusedMarker(page)).toBe('move-up');
        expect(server.asked('POST /ContentPacks/Order')).toHaveLength(2);
    });

    test('the manager dialogs open, operate and close from the remote', async ({
        page,
        serve
    }) => {
        await servePacks(serve, { layout: 'tv' });
        await openPack(page, 'pack-weeknights');
        await settled(page);

        await page.locator(sel('detail-delete')).focus();
        await page.keyboard.press('Enter');
        await expect(deleteDialog(page)).toHaveCount(1);

        await page.keyboard.press('Escape');
        await expect(deleteDialog(page)).toHaveCount(0);
        await expect.poll(() => focusedMarker(page)).toBe('detail-delete');
        // Escape cancelled the dialog; it did not also navigate away from the route.
        expect(page.url()).toContain('pack-weeknights');

        await page.locator(sel('detail-rename')).focus();
        await page.keyboard.press('Enter');
        await expect(formDialog(page)).toHaveCount(1);
        await page.keyboard.press('Control+a');
        await page.keyboard.type('Renamed by remote');
        await page.keyboard.press('Enter');
        await expect(formDialog(page)).toHaveCount(0);
        await expect(page.locator(sel('pack-name'))).toHaveText(
            'Renamed by remote'
        );
    });

    test('focus is visible at TV distance on every control', async ({
        page,
        serve
    }) => {
        await servePacks(serve, { layout: 'tv' });
        await openList(page);
        await settled(page);

        for (const marker of ['create', 'move-down', 'rename', 'delete']) {
            await page.locator(sel(marker)).first().focus();
            const visible = await page.evaluate(() => {
                const node = document.activeElement as HTMLElement | null;
                if (!node) return false;
                const style = getComputedStyle(node);
                const hasOutline =
                    style.outlineStyle !== 'none' &&
                    Number.parseFloat(style.outlineWidth) > 0;
                const hasShadow =
                    style.boxShadow !== 'none' && style.boxShadow !== '';
                return hasOutline || hasShadow;
            });
            expect(visible, `${marker} focus must be visible`).toBe(true);
        }
    });
});
