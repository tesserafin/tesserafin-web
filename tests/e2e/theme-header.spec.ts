import { expect, test } from '@playwright/test';
import { signIn } from './support/b2';

test('header positions, scroll materials and search share the active shell', async ({
    page
}) => {
    await page.setViewportSize({ width: 1400, height: 800 });
    await signIn(page);
    for (const anchor of ['fixed', 'sticky', 'static']) {
        await page.evaluate((position) => {
            localStorage.setItem(
                'tesserafin.themeStudio.appliedPresentation',
                JSON.stringify({
                    header: {
                        anchor: position,
                        search: 'field',
                        shape: 'floating',
                        material: { rest: 'transparent', scrolled: 'surface' }
                    }
                })
            );
        }, anchor);
        await page.reload();
        await expect(
            page.getByText('Codec Probes', { exact: true }).last()
        ).toBeVisible({ timeout: 15000 });
        const bar = page.locator('[data-rf-header-anchor="' + anchor + '"]');
        await expect(bar).toBeVisible({ timeout: 15000 });
        await expect(bar).toHaveCSS('position', anchor);
        await expect(bar.locator('input[type=search]')).toBeVisible();
        const main = page.locator('main').first();
        await main.evaluate((el) => {
            el.style.minHeight = '250vh';
        });
        await expect
            .poll(() =>
                page.evaluate(() => {
                    window.scrollTo(0, 600);
                    return window.scrollY;
                })
            )
            .toBeGreaterThan(300);
        await expect(bar).toHaveAttribute('data-rf-header-material', 'surface');
        await expect
            .poll(async () => (await bar.boundingBox())!.y)
            .toBeLessThan(anchor === 'static' ? -50 : 40);
        if (anchor !== 'static')
            expect((await bar.boundingBox())!.y).toBeGreaterThanOrEqual(0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(bar).toHaveAttribute(
            'data-rf-header-material',
            'transparent'
        );
        await main.evaluate((el) => {
            el.style.cssText =
                'height:100vh;overflow:auto;flex:none;width:100%';
            const spacer = document.createElement('div');
            spacer.style.height = '300vh';
            el.append(spacer);
            el.scrollTop = 100;
        });
        await expect(bar).toHaveAttribute('data-rf-header-material', 'surface');
        await main.evaluate((el) => {
            el.scrollTop = 0;
        });
        await expect(bar).toHaveAttribute(
            'data-rf-header-material',
            'transparent'
        );
    }
    const field = page.locator('.rf-header-search input');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(field).toHaveCount(0);
    await expect(
        page.locator('[data-rf-header-anchor] a[href*="/search"]')
    ).toBeVisible();
    await page.setViewportSize({ width: 1400, height: 800 });
    await field.fill('  Été & cinéma + 1  ');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?/);
    expect(
        new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('query')
    ).toBe('Été & cinéma + 1');
    await expect(field).toHaveCount(0);
});

test('Cinéma and Édition are selectable, persist, and render their own palette', async ({
    page
}, testInfo) => {
    test.setTimeout(120000);
    const auth = page.waitForResponse(
        (response) =>
            response
                .url()
                .toLowerCase()
                .includes('/users/authenticatebyname') && response.ok()
    );
    await signIn(page);
    const { User } = await (await auth).json();
    for (const [id, color, anchor] of [
        ['official.cinema', '#d4a24c', 'fixed'],
        ['official.edition', '#ffc46b', 'sticky']
    ]) {
        await page.goto(
            '/web/index.html#/mypreferencesdisplay?userId=' + User.Id
        );
        await page.locator('#mui-component-select-theme').click();
        await page.locator('[role="option"][data-value="' + id + '"]').click();
        await page.locator('main button[type="submit"]').click();
        await expect(page.locator('html')).toHaveAttribute('data-rf-theme', id);
        await page.goto('/web/index.html#/home');
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-rf-theme', id);
        await expect
            .poll(() =>
                page.evaluate(() =>
                    getComputedStyle(document.documentElement)
                        .getPropertyValue('--rf-color-primary')
                        .trim()
                )
            )
            .toBe(color);
        await expect(
            page.locator(
                '[data-rf-header-anchor="' + anchor + '"] input[type=search]'
            )
        ).toBeVisible();
        await expect(
            page.locator('main .rf-section-title').first()
        ).toBeVisible({ timeout: 15000 });
        if (id === 'official.cinema') {
            await expect(page.locator('.rf-home-hero__image')).toBeVisible({
                timeout: 15000
            });
        }
        for (const width of [1440, 1024, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await expect(page.locator('.rf-header-search')).toHaveCount(
                width < 900 ? 0 : 1
            );
            await expect
                .poll(() =>
                    page.evaluate(() => document.documentElement.scrollWidth)
                )
                .toBeLessThanOrEqual(width);
            if (id === 'official.edition' && width >= 1024) {
                const rail = page.locator('.rf-app-sidenav');
                await expect(rail).toBeVisible();
                await expect
                    .poll(() =>
                        rail.evaluate((el) =>
                            Math.round(el.getBoundingClientRect().bottom)
                        )
                    )
                    .toBe(900);
            }
            await page.screenshot({
                path: testInfo.outputPath(id + '-' + width + '.png')
            });
        }
        await page.setViewportSize({ width: 1440, height: 900 });
    }
});
