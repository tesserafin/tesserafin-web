import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { withApi } from './support/server';

/** Packs for one media on a real server: they hold everything of it without anybody putting it in. */

const NAME = `Filled pack ${Date.now()}`;

/** Makes one that is for this media, and opens it. */
async function addPack(page: Page, media: string) {
    await page.locator('[data-content-packs="create"]').click();
    const form = page.locator('[data-content-packs="form"]');
    await form.getByLabel(/^Name/).fill(NAME);
    await form.getByLabel('What it is for').selectOption(media);
    await expect(form.getByLabel('Fill it by itself')).toBeChecked();
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toHaveCount(0);

    await page
        .locator('.rf-media-card')
        .filter({ hasText: NAME })
        .first()
        .click();
}

test.afterEach(async () => {
    await withApi(async ({ api }) => {
        const packs = (await (await api.get('/ContentPacks')).json()) as {
            Id: string;
            Name: string;
        }[];
        for (const { Id, Name } of packs)
            if (Name === NAME) await api.delete(`/ContentPacks/${Id}`);
    });
});

test('a pack for the series fills itself', async ({ page }) => {
    await signIn(page);
    await page.goto('/#/contentpacks');
    await addPack(page, 'Series');
    const series = page
        .locator('.rf-media-card')
        .filter({ hasText: 'Long Series' });
    await expect(series).toContainText('2 seasons · 110 episodes');
    await series.click();

    // Nobody can take out what is in it by its type.
    await page.getByRole('button', { name: 'Content packs' }).click();
    const box = page.getByRole('checkbox', {
        name: `${NAME}: Holds everything of this kind`
    });
    await expect(box).toBeChecked();
    await expect(box).toBeDisabled();
});

test('a pack for music is read by album, by artist or by genre', async ({
    page
}) => {
    await signIn(page);
    await page.goto('/#/contentpacks');
    await addPack(page, 'Music');
    const cards = page.locator('main .rf-media-card');
    await expect(cards).toContainText([
        'First Album',
        'Second Album',
        'Third Album'
    ]);

    await page.getByRole('tab', { name: 'Artists' }).click();
    await expect(cards).toContainText(['Another Band', 'The Probes']);
    await expect(cards).toHaveCount(2);

    await page.getByRole('tab', { name: 'Genres' }).click();
    await expect(cards).toContainText(['Jazz', 'Rock']);
    await cards.first().click();
    await expect(page.getByRole('heading', { name: 'Jazz' })).toBeVisible();
    await expect(cards).toContainText(['First Album', 'Third Album']);
    await expect(cards).toHaveCount(2);

    // The pack opens again as it was read last.
    await page.goto('/#/contentpacks');
    await page.locator('.rf-media-card').filter({ hasText: NAME }).click();
    await expect(cards).toContainText(['Jazz', 'Rock']);
});

test('a pack for photos is a wall of them, and each one is shown alone', async ({
    page
}) => {
    await signIn(page);
    await page.goto('/#/contentpacks');
    await addPack(page, 'Photos');
    const wall = page.getByRole('list', { name: NAME });
    const photos = wall.getByRole('img');
    await expect(photos.first()).toHaveAttribute('alt', 'Summer 01');

    // Each one is there, in the shape of its tile.
    for (const view of ['Mosaic', 'Masonry', 'Rows']) {
        await page.getByRole('tab', { name: view }).click();
        await expect
            .poll(() =>
                photos.evaluateAll(
                    (all) =>
                        all.length >= 12 &&
                        all.every(
                            (img) => (img as HTMLImageElement).naturalWidth > 0
                        )
                )
            )
            .toBe(true);
    }

    await page.getByRole('button', { name: 'Full screen' }).click();
    const whole = page.getByRole('dialog', { name: NAME });
    await whole.getByRole('link', { name: 'Summer 03' }).click();
    const shown = page.locator('.slideshowDialog .swiper-slide-active img');
    await expect
        .poll(() =>
            shown.evaluate((img) => (img as HTMLImageElement).naturalWidth)
        )
        .toBeGreaterThan(0);
    await page.keyboard.press('ArrowRight');
    await page.goBack();
    await page.goBack();
    await expect(whole).toHaveCount(0);
    await expect(wall).toBeVisible();
});
