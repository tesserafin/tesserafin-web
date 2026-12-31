/** The content packs break no accessibility rule, whatever their state and in either official theme. */
import { expectAccessible } from '../support/axe';
import { MOVIE } from '../support/items';
import { photoPack } from '../support/photos';
import { SERVER_ID } from '../support/server';
import { expect, test } from '../support/test';
import { THEMES, artworkSettled, waitForResolvedTheme } from '../support/theme';
import {
    PAGE,
    deleteDialog,
    formDialog,
    formName,
    formSubmit,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { VIEWER, noPacks, servePacks } from './support/packs';

for (const theme of THEMES)
    test.describe(theme, () => {
        test('the list of packs, in each of its states', async ({
            page,
            serve
        }) => {
            const server = await servePacks(serve, { theme });
            const release = server.hold('GET /ContentPacks');
            await page.goto('/#/contentpacks');
            await expect(
                page.locator(`${PAGE} [data-rf-slot="state-loading"]`)
            ).toBeVisible({ timeout: 45_000 });
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);

            release();
            await settled(page);
            await artworkSettled(page);
            await expectAccessible(page);

            server.refuse('GET /ContentPacks', 500);
            await page.reload();
            await expect(
                page.locator(`${PAGE} [data-rf-slot="state-error"]`)
            ).toBeVisible({ timeout: 45_000 });
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);
        });

        for (const [name, options] of [
            ['no pack', { packs: noPacks() }],
            ['a viewer who may not manage them', { user: VIEWER }]
        ] as const)
            test(`the list of packs, with ${name}`, async ({ page, serve }) => {
                await servePacks(serve, { theme, ...options });
                await openList(page);
                await settled(page);
                await artworkSettled(page);
                await waitForResolvedTheme(page, theme);
                await expectAccessible(page);
            });

        test('photos, in the page and on the whole screen', async ({
            page,
            serve
        }) => {
            await servePacks(serve, {
                theme,
                packs: { packs: [photoPack(30)], memberships: {} }
            });
            await openPack(page, 'pack-photos');
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);

            await page.getByRole('button', { name: 'Full screen' }).click();
            await expect(
                page.getByRole('dialog').getByRole('link').first()
            ).toBeFocused();
            await expectAccessible(page);
        });

        test('a pack, a missing one, and their dialogs', async ({
            page,
            serve
        }) => {
            await servePacks(serve, { theme });
            await openPack(page, 'pack-that-does-not-exist');
            await settled(page);
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);

            await openPack(page, 'pack-weeknights');
            await settled(page);
            await artworkSettled(page);
            await expectAccessible(page);

            for (const [opener, dialog] of [
                ['detail-rename', formDialog(page)],
                ['detail-delete', deleteDialog(page)]
            ] as const) {
                await page.locator(sel(opener)).click();
                await expect(dialog).toBeVisible();
                await expectAccessible(page);
                await page.keyboard.press('Escape');
                await expect(dialog).toHaveCount(0);
            }

            await openList(page);
            await settled(page);
            await page.locator(sel('create')).click();
            await expect(formDialog(page)).toBeVisible();
            await expectAccessible(page);
        });

        test('the packs of an item', async ({ page, serve }) => {
            await servePacks(serve, { theme });
            await page.goto(`/#/details?id=${MOVIE.Id}&serverId=${SERVER_ID}`);
            await page
                .locator('[data-detail-action="btnContentPacks"]')
                .click({ timeout: 45_000 });
            await expect(page.locator(sel('assign-list'))).toBeVisible({
                timeout: 45_000
            });
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);
        });
    });

// What the rules of axe do not cover.

test('a control that moves a pack says which one', async ({ page, serve }) => {
    await servePacks(serve);
    await openList(page);
    await settled(page);
    const names = await page
        .locator(sel('move-up'))
        .evaluateAll((controls) =>
            controls.map((control) => control.getAttribute('aria-label'))
        );
    expect(names).toEqual([
        'Move up: Weeknights',
        'Move up: Archive',
        'Move up: Nothing yet'
    ]);
    // The list tells that it has an order.
    await expect(page.locator(`ol${sel('manage-list')}`)).toHaveCount(1);
});

test('a refused name is announced with its field', async ({ page, serve }) => {
    const server = await servePacks(serve);
    server.refuse('POST /ContentPacks', 409);
    await openList(page);
    await settled(page);
    await page.locator(sel('create')).click();
    await formName(page).fill('Weeknights');
    await formSubmit(page).click();

    const error = page.locator(sel('form-error'));
    await expect(error).toHaveRole('alert');
    await expect(formName(page)).toHaveAttribute(
        'aria-describedby',
        (await error.getAttribute('id')) ?? 'no id'
    );
});
