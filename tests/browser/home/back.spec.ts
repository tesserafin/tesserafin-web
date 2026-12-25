/** Home, an item, and Back to the card it was opened from. */
import type { Page } from '@playwright/test';

import { MOVIE, itemAnswers } from '../support/items';
import { type ServerOptions, list } from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

const SHELF = '[data-rf-slot="media-shelf"]';
const SCROLLER = '.rf-media-shelf__scroller';
const CARD = '[data-rf-slot="media-card"]';
const latestShelf = (page: Page) =>
    page.locator(SHELF).filter({
        has: page.getByRole('heading', { name: 'Recently Added in Movies' })
    });

/** A home with three shelves of films. Changing the films changes what the server says next. */
async function openHome(page: Page, serve: Serve, options: ServerOptions) {
    const films = Array.from({ length: 16 }, (_, index) => ({
        ...MOVIE,
        Id: index === 10 ? MOVIE.Id : `home-${index}`,
        Name: `Home movie ${index}`
    }));
    await serve({
        ...options,
        answers: [
            {
                'GET /Items/Latest': () => films,
                'GET /UserItems/Resume': () => list(films.slice(0, 12)),
                'GET /Shows/NextUp': () => list(films.slice(0, 12))
            },
            viewAnswers(MOVIES),
            itemAnswers(films)
        ]
    });
    await page.goto('/#/home');
    await expect(latestShelf(page).locator(CARD)).toHaveCount(16);
    return films;
}

for (const theme of ['official.classic', 'official.glass']) {
    for (const layout of ['desktop', 'mobile'] as const) {
        test(`${theme} ${layout}: Back restores the opened card and both scroll axes`, async ({
            page,
            serve
        }) => {
            // Low enough for the shelf to be under the first screen.
            if (layout === 'desktop')
                await page.setViewportSize({ width: 1280, height: 600 });
            await openHome(page, serve, { theme, layout });
            const shelf = latestShelf(page);
            await expect(page.locator('html')).toHaveAttribute(
                'data-rf-theme',
                theme
            );
            const card = shelf.locator(`${CARD}[href*="id=movie-1&"]`);
            await card.focus();
            await card.scrollIntoViewIfNeeded();
            // Wait for the real shelf's native scroll-snap to settle before measuring.
            await page.waitForTimeout(350);
            const before = await shelf
                .locator(SCROLLER)
                .evaluate((el) => ({ x: el.scrollLeft, y: window.scrollY }));
            // Classic scrolls its shelf sideways; Glass staggers it and shows every card.
            if (theme === 'official.classic')
                expect(before.x).toBeGreaterThan(300);
            else expect(before.x).toBe(0);
            expect(before.y).toBeGreaterThan(100);
            await page.keyboard.press('Enter');
            await expect(page.locator('#itemDetailPage')).toBeVisible();
            // The browser toolbar owns Back on the Web. The in-app Back button is only
            // rendered by the native wrapper and is not part of this browser fixture.
            await page.goBack();
            await expect(shelf.locator(CARD)).toHaveCount(16);
            await expect(card).toBeFocused();
            await expect
                .poll(() =>
                    shelf
                        .locator(SCROLLER)
                        .evaluate(
                            (el, expected) =>
                                Math.abs(el.scrollLeft - expected),
                            before.x
                        )
                )
                .toBeLessThan(3);
            await expect
                .poll(() =>
                    page.evaluate((y) => Math.abs(window.scrollY - y), before.y)
                )
                .toBeLessThan(3);
        });
    }
}

for (const theme of ['official.classic', 'official.glass']) {
    test(`${theme}: a removed card falls back in the same shelf after fresh data arrives`, async ({
        page,
        serve
    }) => {
        const films = await openHome(page, serve, { theme, layout: 'mobile' });
        const shelf = latestShelf(page);
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            theme
        );
        const card = shelf.locator(`${CARD}[href*="id=movie-1&"]`);
        await card.focus();
        await card.scrollIntoViewIfNeeded();
        await page.keyboard.press('Enter');
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        // Home queries remain fresh for a minute. Advance browser time while AWAY so the
        // real query client refetches on Back; no production query/client is replaced.
        await page.clock.install();
        films.splice(10, 1);
        await page.clock.fastForward(61_000);
        await page.goBack();
        await expect(shelf.locator(CARD)).toHaveCount(15);
        const replacement = shelf.locator(`${CARD}[href*="id=home-11&"]`);
        await expect(replacement).toBeFocused();
        await expect(replacement).toBeInViewport();
        await expect(card).toHaveCount(0);
    });
}

test.describe('mobile touch activation', () => {
    test.use({
        hasTouch: true,
        isMobile: true,
        viewport: { width: 412, height: 839 }
    });
    for (const theme of ['official.classic', 'official.glass']) {
        test(`${theme}: tapping a card also restores it on Back`, async ({
            page,
            serve
        }) => {
            await openHome(page, serve, { theme, layout: 'mobile' });
            const shelf = latestShelf(page);
            await expect(page.locator('html')).toHaveAttribute(
                'data-rf-theme',
                theme
            );
            const card = shelf.locator(`${CARD}[href*="id=movie-1&"]`);
            await card.scrollIntoViewIfNeeded();
            await card.tap();
            await expect(page.locator('#itemDetailPage')).toBeVisible();
            await page.goBack();
            await expect(card).toBeFocused();
            await expect(card).toBeInViewport();
        });
    }
});
