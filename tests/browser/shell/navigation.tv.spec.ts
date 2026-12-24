/**
 * The application with the keys of a remote: arrows, Enter (OK) and Escape (Back). Outside the TV
 * layout `keyboardNavigation` drops them, so every test checks the layout first.
 */
import type { Page } from '@playwright/test';

import { openItem } from '../details/support/item';
import { MOVIE, itemAnswers } from '../support/items';
import { expect, test } from '../support/test';
import { openHome, serveShell, testArrangement } from './support/navigation';

testArrangement('tv');

const focus = (page: Page) =>
    page.evaluate(() => {
        const active = document.activeElement;
        return {
            inMain: !!active?.closest('main'),
            href: active?.getAttribute('href') ?? null,
            text: active?.textContent?.trim() ?? ''
        };
    });

async function press(page: Page, key: string) {
    const before = await focus(page);
    await page.keyboard.press(key);
    await expect
        .poll(() => focus(page), { message: `${key} did not move the focus` })
        .not.toEqual(before);
    return focus(page);
}

const focusInMain = (page: Page) =>
    expect.poll(async () => (await focus(page)).inMain).toBe(true);

test.describe('with a remote', () => {
    test.beforeEach(async ({ page, serve }) => {
        await serveShell(serve, { layout: 'tv' });
        await openHome(page);
        await expect(page.locator('html')).toHaveClass(/layout-tv/);
        await page.waitForSelector('main a[href="#/library/view-movies"]');
        // Without a key pressed.
        await focusInMain(page);
    });

    test('arrows move through the page and up into the navigation', async ({
        page
    }) => {
        expect((await press(page, 'ArrowDown')).href).toBe(
            '#/library/view-movies'
        );
        expect((await press(page, 'ArrowRight')).text).toBe('Music');
        expect((await press(page, 'ArrowLeft')).text).toBe('Movies');

        // Up through the tabs to the bar, then across to the column.
        await press(page, 'ArrowUp');
        expect((await press(page, 'ArrowUp')).inMain).toBe(false);
        // A closed menu, mounted but hidden, must not take the focus on the way.
        expect(await press(page, 'ArrowRight')).toMatchObject({
            inMain: false,
            href: '#/home'
        });
        expect((await press(page, 'ArrowDown')).href).toBe('#/home?tab=1');
    });

    test('OK opens a destination, focus follows into it, and Back returns', async ({
        page
    }) => {
        await press(page, 'ArrowDown');
        expect((await press(page, 'ArrowRight')).text).toBe('Music');
        await page.keyboard.press('Enter');
        await page.waitForURL(/#\/music\?/);
        await focusInMain(page);

        await page.keyboard.press('Escape');
        await page.waitForURL(/#\/home$/);
        await focusInMain(page);
    });
});

test('a page stays at its top while the focus is on its first screen', async ({
    page,
    serve
}) => {
    const height = 480;
    await page.setViewportSize({ width: 1280, height });
    const overview = 'One more line of a long summary. '.repeat(200);
    await serve({
        layout: 'tv',
        theme: 'official.cinema',
        answers: [itemAnswers([{ ...MOVIE, Overview: overview }])]
    });
    await openItem(page, MOVIE.Id);
    await focusInMain(page);

    const focused = () =>
        page.evaluate(() => {
            const box = document.activeElement!.getBoundingClientRect();
            return {
                scrolled: window.scrollY,
                middle: box.top + box.height / 2,
                bottom: box.bottom
            };
        });
    const first = await focused();
    expect(first.scrolled).toBe(0);
    // It is in the lower half: centred, it would push the title out of sight.
    expect(first.middle).toBeGreaterThan(height / 2);
    expect(first.bottom).toBeLessThanOrEqual(height);

    // Further down, the page follows the focus.
    for (let press = 0; press < 12; press++)
        await page.keyboard.press('ArrowDown');
    await expect
        .poll(async () => (await focused()).scrolled)
        .toBeGreaterThan(0);
    expect((await focused()).bottom).toBeLessThanOrEqual(height);
});
