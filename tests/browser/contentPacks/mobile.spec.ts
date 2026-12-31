/** The content packs on a phone, whose navigation is a dock and the menu behind it. */
import { photoPack } from '../support/photos';
import { expect, test } from '../support/test';
import {
    PAGE,
    cardTitles,
    formDialog,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { servePacks } from './support/packs';

/** WCAG 2.5.5 asks for 44x44; 40 is the smallest MUI/Material target and the honest floor here. */
const MIN_TARGET = 40;

test.describe('mobile', () => {
    test('reaches Content packs through the menu', async ({ page, serve }) => {
        const server = await servePacks(serve);

        await page.goto('/#/home');
        await page
            .locator('[data-rf-nav="dock"] > button')
            .click({ timeout: 45_000 });
        await page
            .locator('[data-rf-nav="menu"] a[href="#/contentpacks"]')
            .click();

        await page.waitForSelector(`${PAGE} ${sel('mosaic-heading')}`, {
            timeout: 45_000
        });
        await settled(page);
        expect(await cardTitles(page)).toEqual([
            'Weeknights',
            'Archive',
            'Nothing yet'
        ]);
    });

    test('photos have the whole screen, and the back of the phone leaves it', async ({
        page,
        serve
    }) => {
        await servePacks(serve, {
            packs: { packs: [photoPack(30)], memberships: {} }
        });
        await openPack(page, 'pack-photos');
        await page.getByRole('button', { name: 'Full screen' }).tap();
        const whole = page.getByRole('dialog', { name: 'Summer' });
        const size = page.viewportSize();
        await expect
            .poll(() => whole.boundingBox())
            .toEqual({ x: 0, y: 0, ...size });
        const wall = await whole.getByRole('list').boundingBox();
        expect(wall?.width).toBeGreaterThan((size?.width ?? 0) - 10);

        await page.goBack();
        await expect(whole).toHaveCount(0);
        await expect(page).toHaveURL(/#\/contentpacks\/pack-photos$/);
    });

    test('nothing is clipped horizontally on either route', async ({
        page,
        serve
    }) => {
        await servePacks(serve);

        for (const open of [
            () => openList(page),
            () => openPack(page, 'pack-weeknights')
        ]) {
            await open();
            await settled(page);

            const overflow = await page.evaluate(() => {
                const doc = document.documentElement;
                return {
                    scrollWidth: doc.scrollWidth,
                    clientWidth: doc.clientWidth
                };
            });
            // One pixel of slack for sub-pixel layout rounding; anything more is a real overflow.
            expect(overflow.scrollWidth).toBeLessThanOrEqual(
                overflow.clientWidth + 1
            );

            // And every control is inside the viewport, not merely inside a scrollable page.
            const outside = await page.evaluate(() => {
                const width = document.documentElement.clientWidth;
                return [
                    ...document.querySelectorAll('[data-content-packs] button')
                ]
                    .map((node) => {
                        const box = node.getBoundingClientRect();
                        return box.right > width + 1 || box.left < -1
                            ? `${node.getAttribute('data-content-packs')} ${Math.round(box.left)}..${Math.round(box.right)}`
                            : null;
                    })
                    .filter(Boolean);
            });
            expect(outside).toEqual([]);
        }
    });

    test('every management control is a usable touch target', async ({
        page,
        serve
    }) => {
        await servePacks(serve);
        await openList(page);
        await settled(page);

        const small = await page.evaluate((minimum) => {
            return [...document.querySelectorAll('[data-content-packs] button')]
                .filter((node) => {
                    const box = node.getBoundingClientRect();
                    return box.width > 0 && box.height > 0;
                })
                .map((node) => {
                    const box = node.getBoundingClientRect();
                    return {
                        control: node.getAttribute('data-content-packs'),
                        width: Math.round(box.width),
                        height: Math.round(box.height)
                    };
                })
                .filter(
                    (entry) => entry.width < minimum || entry.height < minimum
                );
        }, MIN_TARGET);

        expect(small).toEqual([]);
    });

    test('the manager dialogs are operable at this width', async ({
        page,
        serve
    }) => {
        await servePacks(serve);
        await openPack(page, 'pack-weeknights');
        await settled(page);

        await page.locator(sel('detail-rename')).click();
        await expect(formDialog(page)).toHaveCount(1);

        // The dialog fits: no part of it is off-screen, so the submit button is reachable.
        const box = await formDialog(page).boundingBox();
        const viewport = page.viewportSize();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1);

        await formDialog(page)
            .locator('input[name="contentPackName"]')
            .fill('Renamed on mobile');
        await formDialog(page).locator('button[type="submit"]').click();
        await expect(formDialog(page)).toHaveCount(0);
        await expect(page.locator(sel('pack-name'))).toHaveText(
            'Renamed on mobile'
        );
    });

    test('reduced motion is honoured without breaking the surface', async ({
        page,
        serve
    }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await servePacks(serve);
        await openList(page);
        await settled(page);

        // The page still renders everything; it simply does not animate into place.
        expect(await cardTitles(page)).toHaveLength(3);
        await expect(page.locator(sel('mosaic-heading'))).toBeVisible();

        const animated = await page.evaluate(() => {
            return [...document.querySelectorAll('#contentPacksPage *')]
                .map((node) => {
                    const style = getComputedStyle(node);
                    const duration = Number.parseFloat(
                        style.animationDuration || '0'
                    );
                    return duration > 0.05 ? style.animationName : null;
                })
                .filter(Boolean);
        });
        expect(animated).toEqual([]);
    });
});
