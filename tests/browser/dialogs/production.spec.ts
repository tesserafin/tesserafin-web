/** A menu of the production build gives the focus back to its button, however it is closed. */
import { MOVIE, itemAnswers } from '../support/items';
import { SERVER_ID } from '../support/server';
import { expect, test } from '../support/test';
import { THEMES, waitForResolvedTheme } from '../support/theme';

for (const theme of THEMES)
    for (const layout of ['desktop', 'mobile', 'tv'] as const)
        test(`${theme} ${layout}: Escape and browser Back give the focus back to More`, async ({
            page,
            serve
        }) => {
            await serve({ theme, layout, answers: [itemAnswers()] });
            await page.goto(`/#/details?id=${MOVIE.Id}&serverId=${SERVER_ID}`);
            await waitForResolvedTheme(page, theme);
            const more = page.locator('[data-detail-action="btnMoreCommands"]');
            const menu = page.locator('.dialog.actionSheet.opened');

            for (const close of [
                () => page.keyboard.press('Escape'),
                () => page.goBack()
            ]) {
                await more.press('Enter');
                await expect(menu).toBeVisible();
                const rows = menu.getByRole('menuitem');
                await expect(rows.first()).toBeFocused();
                await page.keyboard.press('ArrowDown');
                await expect(rows.nth(1)).toBeFocused();
                await close();
                await expect(menu).toHaveCount(0);
                await expect(more).toBeFocused();
                await expect(page.locator('#itemDetailPage')).toBeVisible();
            }
        });
