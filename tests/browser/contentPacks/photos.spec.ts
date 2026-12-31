/** A pack of photos: its walls, in the page and on the whole screen, and a photo alone. */
import type { Page } from '@playwright/test';

import { photoPack } from '../support/photos';
import { expect, test } from '../support/test';
import { openPack } from './support/harness';
import { servePacks } from './support/packs';

const COUNT = 230;
const photos = () => ({ packs: [photoPack(COUNT)], memberships: {} });
const wall = (page: Page) => page.getByRole('list', { name: 'Summer' });
const alone = (page: Page) => page.locator('.slideshowDialog');
const isWholeScreen = (page: Page) =>
    page.evaluate(() => document.fullscreenElement !== null);

test('the walls are told apart, and the last one chosen is found again', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    await expect(wall(page)).toHaveAttribute('data-arrangement', 'mosaic');

    for (const [name, arrangement] of [
        ['Rows', 'rows'],
        ['Masonry', 'masonry']
    ]) {
        await page.getByRole('tab', { name }).click();
        await expect(wall(page)).toHaveAttribute(
            'data-arrangement',
            arrangement
        );
    }

    await page.goto('/#/home');
    await openPack(page, 'pack-photos');
    await expect(wall(page)).toHaveAttribute('data-arrangement', 'masonry');
});

test('all the photos can be reached, and only those near the screen are in the page', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    const last = wall(page).getByRole('link', { name: `Photo ${COUNT}` });

    await expect(async () => {
        await page.mouse.wheel(0, 4000);
        await expect(last).toBeInViewport({ timeout: 200 });
    }).toPass();
    expect(await wall(page).getByRole('listitem').count()).toBeLessThan(120);
    await expect(
        wall(page).getByRole('link', { name: 'Photo 1', exact: true })
    ).toHaveCount(0);
});

test('a photo is shown alone, and the way back goes through the whole screen to the page', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    const button = page.getByRole('button', { name: 'Full screen' });
    await button.click();
    const whole = page.getByRole('dialog', { name: 'Summer' });
    await expect(whole).toBeVisible();
    await expect.poll(() => isWholeScreen(page)).toBe(true);
    await expect(
        whole.getByRole('link', { name: 'Photo 1', exact: true })
    ).toBeFocused();

    // The arrangement can be changed there: going back still leaves the screen.
    await whole.getByRole('tab', { name: 'Rows' }).click();
    await expect(whole.getByRole('list')).toHaveAttribute(
        'data-arrangement',
        'rows'
    );

    await whole.getByRole('link', { name: 'Photo 5', exact: true }).click();
    await expect(
        alone(page).locator('.swiper-slide-active img')
    ).toHaveAttribute('src', /photo-5\//);
    await page.goBack();
    await expect(alone(page)).toHaveCount(0);
    await expect(whole).toBeVisible();
    expect(await isWholeScreen(page)).toBe(true);

    await page.goBack();
    await expect(whole).toHaveCount(0);
    await expect.poll(() => isWholeScreen(page)).toBe(false);
    await expect(page.getByRole('tab', { name: 'Rows' })).toHaveAttribute(
        'aria-selected',
        'true'
    );
    await expect(button).toBeFocused();
});

test('the wall leaves with the whole screen of the browser', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    await page.getByRole('button', { name: 'Full screen' }).click();
    const whole = page.getByRole('dialog', { name: 'Summer' });
    await expect.poll(() => isWholeScreen(page)).toBe(true);

    // What the Escape key of a browser does, which the page is not told.
    await page.evaluate(() => document.exitFullscreen());

    await expect(whole).toHaveCount(0);
    await expect(page).toHaveURL(/#\/contentpacks\/pack-photos$/);
});

test('an address of the whole screen opens it, and closes to the pack', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await page.goto('/#/contentpacks/pack-photos?view=rows&full=1');
    const whole = page.getByRole('dialog', { name: 'Summer' });
    await expect(whole).toBeVisible({ timeout: 45_000 });

    await whole.getByRole('button', { name: 'Close' }).click();
    await expect(whole).toHaveCount(0);
    await expect(page).toHaveURL(/#\/contentpacks\/pack-photos\?view=rows$/);
});

test('a slide show starts at the first photo and goes on by itself', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    await page.getByRole('button', { name: 'Slide show' }).click();
    const shown = alone(page).locator('.swiper-slide-active img');
    await expect(shown).toHaveAttribute('src', /photo-1\//);
    await expect(shown).toHaveAttribute('src', /photo-2\//, {
        timeout: 15_000
    });
});

test('one goes from photo to photo to the last, though they come a page at a time', async ({
    page,
    serve
}) => {
    await servePacks(serve, { packs: photos() });
    await openPack(page, 'pack-photos');
    await wall(page)
        .getByRole('link', { name: 'Photo 1', exact: true })
        .click();
    const shown = alone(page).locator('.swiper-slide-active img');
    await expect(shown).toHaveAttribute('src', /photo-1\//);

    await expect(async () => {
        for (let step = 0; step < 10; step++) {
            await page.keyboard.press('ArrowRight');
        }
        await expect(shown).toHaveAttribute('src', /photo-230\//, {
            timeout: 100
        });
    }).toPass();
});
