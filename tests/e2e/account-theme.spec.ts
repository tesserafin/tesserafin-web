import type { Page } from '@playwright/test';
import { expect, test } from '../support/test';
import { signIn } from './support/b2';

test('a second device follows the account until it chooses a local theme', async ({
    page,
    browser,
    baseURL
}) => {
    const auth = page.waitForResponse(
        (r) => /users\/authenticatebyname/i.test(r.url()) && r.ok()
    );
    await signIn(page);
    const { User } = await (await auth).json();
    const set = async (target: Page, field: string, id: string) => {
        await target.goto(
            '/web/index.html#/mypreferencesdisplay?userId=' + User.Id
        );
        await target.locator('#mui-component-select-' + field).click();
        await target
            .locator('[role="option"][data-value="' + id + '"]')
            .click();
        const saved = target.waitForResponse(
            (r) =>
                r.request().method() === 'POST' &&
                /\/Configuration/i.test(r.url())
        );
        await target.locator('main button[type="submit"]').click();
        expect((await saved).ok()).toBe(true);
        await target.waitForLoadState('networkidle');
    };
    const check = (target: Page, id: string) =>
        expect(target.locator('html')).toHaveAttribute('data-rf-theme', id);
    await set(page, 'theme', 'official.cinema');
    const other = await browser.newPage({ baseURL });
    try {
        await signIn(other);
        await check(other, 'official.cinema');
        await set(other, 'localTheme', 'official.edition');
        await check(other, 'official.edition');
        await page.reload();
        await check(page, 'official.cinema');
        await set(page, 'theme', 'official.glass');
        await other.reload();
        await check(other, 'official.edition');
        await set(other, 'localTheme', 'account');
        await check(other, 'official.glass');
        await page.goto('/web/index.html#/themestudio');
        await page
            .getByRole('button', { name: 'Copy Tesserafin Classic' })
            .click();
        await page
            .locator('[data-token-path="color.dark.primary"]')
            .fill('#65dac5');
        await page.getByRole('button', { name: 'Pick component' }).click();
        await page.locator('[data-rf-preview-header=rest]').click();
        await expect(
            page.locator('[data-studio-settings=header]')
        ).toBeFocused();
        await page
            .locator(
                '[aria-labelledby~="presentation-header-anchor"][role="combobox"]'
            )
            .click();
        await page.locator('[role="option"][data-value="static"]').click();
        await page
            .getByRole('button', { name: 'Publish to my account' })
            .click();
        await expect(page.getByText('Account theme saved.')).toBeVisible();
        await other.goto('/web/index.html#/home');
        await other.reload();
        await expect(other.locator('html')).toHaveAttribute(
            'data-rf-account-theme',
            /.+/
        );
        await expect(
            other.locator('header[data-rf-header-anchor="static"]')
        ).toBeVisible();
        const palette = () =>
            other.evaluate(() => {
                const style = getComputedStyle(document.documentElement);
                return [
                    '--rf-color-primary',
                    '--jf-palette-primary-main',
                    '--jf-palette-primary-mainChannel'
                ].map((name) => style.getPropertyValue(name).trim());
            });
        await expect
            .poll(palette)
            .toEqual(['#65dac5', '#65dac5', '101 218 197']);
        await set(other, 'localTheme', 'official.edition');
        await expect(other.locator('html')).not.toHaveAttribute(
            'data-rf-account-theme',
            /.+/
        );
        await expect
            .poll(async () => (await palette()).slice(0, 2))
            .toEqual(['#ffc46b', '#ffc46b']);
        await set(other, 'localTheme', 'account');
        await expect(other.locator('html')).toHaveAttribute(
            'data-rf-account-theme',
            /.+/
        );
    } finally {
        await other.close();
        await set(page, 'theme', 'official.classic');
    }
});
