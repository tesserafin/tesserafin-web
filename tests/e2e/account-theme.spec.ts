import type { Page } from '@playwright/test';
import { expect, test } from '../support/test';
import { signIn } from './support/b2';

const CARDS = '.rf-theme-card';

/** Opens the gallery and chooses there, like a person: a choice is kept as soon as it is made. */
async function choose(page: Page, name: string | RegExp) {
    await page.goto('/web/index.html#/appearance');
    const card = page.locator(CARDS, { hasText: name });
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await page.waitForLoadState('networkidle');
}

const onlyHere = async (page: Page, on: boolean) => {
    await page.goto('/web/index.html#/appearance');
    await page
        .getByRole('switch', { name: 'Only on this device' })
        .setChecked(on);
};

const check = async (page: Page, id: string | RegExp, mode = 'dark') => {
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-rf-theme', id);
    await expect(root).toHaveAttribute('data-rf-mode', mode);
};

/** What the account got from the Studio. */
const PUBLISHED = /^own\./;

test('a second device follows the account until it has a theme of its own', async ({
    page,
    browser,
    baseURL
}) => {
    await signIn(page);
    await choose(page, 'Cinéma');
    const other = await browser.newPage({ baseURL });
    try {
        await signIn(other);
        await check(other, 'official.cinema');
        await onlyHere(other, true);
        await choose(other, 'Édition');
        await check(other, 'official.edition');
        await page.reload();
        await check(page, 'official.cinema');
        await choose(page, 'Glass');
        // Its other mode is the same theme, lit another way.
        await page.getByRole('radio', { name: 'Light', exact: true }).check();
        await check(page, 'official.glass', 'light');
        await other.reload();
        await check(other, 'official.edition');
        await onlyHere(other, false);
        await check(other, 'official.glass', 'light');
        await other.reload();
        await check(other, 'official.glass', 'light');
        await page.goto('/web/index.html#/themestudio');
        await page
            .getByRole('button', { name: 'Copy Tesserafin Classic' })
            .click();
        await page
            .locator(
                '#studio-part-essentials [data-token-path="color.dark.primary"]'
            )
            .fill('#65dac5');
        await page.getByRole('button', { name: 'Pick component' }).click();
        await page
            .frameLocator('[data-testid="theme-studio-preview"]')
            .locator('.MuiAppBar-root')
            .click({ position: { x: 4, y: 4 } });
        await expect(
            page.locator('[data-studio-settings=header]')
        ).toBeFocused();
        await page
            .locator('select[name="presentation-header-anchor"]')
            .selectOption('static');
        await page.getByRole('tab', { name: 'File', exact: true }).click();
        await page
            .getByRole('button', { name: 'Publish to my account' })
            .click();
        await expect(page.getByText('Account theme saved.')).toBeVisible();
        await other.goto('/web/index.html#/home');
        await other.reload();
        await check(other, PUBLISHED);
        await expect(
            other.locator('header[data-rf-header-anchor="static"]')
        ).toBeVisible();
        const palette = () =>
            other.evaluate(() => {
                const style = getComputedStyle(document.documentElement);
                return ['--rf-color-primary', '--mui-palette-primary-main'].map(
                    (name) => style.getPropertyValue(name).trim()
                );
            });
        await expect.poll(palette).toEqual(['#65dac5', '#65dac5']);
        await onlyHere(other, true);
        await choose(other, 'Édition');
        await check(other, 'official.edition');
        await expect.poll(palette).toEqual(['#ffc46b', '#ffc46b']);
        await onlyHere(other, false);
        await check(other, PUBLISHED);
        // An official theme puts it aside, and does not lose it.
        await choose(other, 'Cinéma');
        await page.goto('/web/index.html#/home');
        await page.reload();
        await check(page, 'official.cinema');
        await choose(page, 'Your theme');
        await check(page, PUBLISHED);
    } finally {
        await other.close();
        await choose(page, 'Classic');
    }
});
