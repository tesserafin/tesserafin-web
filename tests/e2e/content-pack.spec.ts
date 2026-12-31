import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { withApi } from './support/server';

/** A pack for one media on a real server: it holds every series without anybody putting one in it. */

const NAME = `Every series ${Date.now()}`;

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
    await page.locator('[data-content-packs="create"]').click();
    const form = page.locator('[data-content-packs="form"]');
    await form.getByLabel(/^Name/).fill(NAME);
    await form.getByLabel('What it is for').selectOption('Series');
    await expect(form.getByLabel('Fill it by itself')).toBeChecked();
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toHaveCount(0);

    await page
        .locator('.rf-media-card')
        .filter({ hasText: NAME })
        .first()
        .click();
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
