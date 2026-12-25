/** Opening a page and coming back: the pages move, the shell around them does not. */
import type { Page } from '@playwright/test';

import { MOVIE, itemAnswers } from '../support/items';
import { list } from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

interface Change {
    /** Which way the page change went. */
    direction: string | null;
    /** The animations that ran, by layer; the pages have generated names. */
    animations: string[];
    /** Where the window was scrolled to in the first frame of the new page. */
    scrollY: number;
    /** By how much the pages on the move are wider than the window. */
    overflow: number;
}

/** Notes what each page change animates, as the browser runs it. */
const watchChanges = () => {
    const changes: Change[] = [];
    Object.assign(window, { changes });
    const start = Document.prototype.startViewTransition;
    Document.prototype.startViewTransition = function (update) {
        const transition = start.call(this, update);
        void transition.ready.then(() => {
            // The browser may list the one animation of a layer twice.
            const byLayer = new Map<string, string>();
            for (const animation of document.getAnimations()) {
                const { animationName: name } = animation as CSSAnimation;
                const { pseudoElement } = animation.effect as KeyframeEffect;
                if (name?.startsWith('rf-page'))
                    byLayer.set(`${pseudoElement} ${name}`, name);
            }
            changes.push({
                direction:
                    document.documentElement.getAttribute('data-rf-navigation'),
                animations: [...byLayer.values()].sort(),
                scrollY: window.scrollY,
                overflow:
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth
            });
        });
        return transition;
    };
};

const changesOf = (page: Page) =>
    page.evaluate(() => (window as unknown as { changes: Change[] }).changes);

async function openHome(page: Page, serve: Serve) {
    const films = Array.from({ length: 16 }, (_, index) => ({
        ...MOVIE,
        Id: index === 10 ? MOVIE.Id : `home-${index}`
    }));
    await page.addInitScript(watchChanges);
    await serve({
        answers: [
            {
                'GET /Items/Latest': () => films,
                'GET /UserItems/Resume': () => list(films),
                'GET /Shows/NextUp': () => list(films)
            },
            viewAnswers(MOVIES),
            itemAnswers()
        ]
    });
    await page.goto('/#/home');
    await page.locator('[data-rf-slot="media-card"]').nth(40).waitFor();
    // At rest: a slow browser may still be showing how Home itself arrived.
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    document
                        .getAnimations()
                        .filter(({ effect }) =>
                            (
                                effect as KeyframeEffect
                            ).pseudoElement?.startsWith('::view-transition')
                        ).length
            )
        )
        .toBe(0);
}

test('a page change animates the two pages, each way', async ({
    page,
    serve
}) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openHome(page, serve);
    const card = page.locator(`a[href*="id=${MOVIE.Id}&"]`).last();
    await card.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(100);
    const before = (await changesOf(page)).length;

    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await expect
        .poll(async () => (await changesOf(page))[before])
        .toEqual({
            direction: 'forward',
            animations: ['rf-page-arrive', 'rf-page-leave'],
            scrollY: 0,
            overflow: 0
        });

    await page.goBack();
    await expect(page).toHaveURL(/#\/home$/);
    await expect
        .poll(async () => (await changesOf(page)).at(-1))
        .toEqual({
            direction: 'back',
            animations: ['rf-page-arrive', 'rf-page-leave'],
            scrollY: y,
            overflow: 0
        });
});

for (const motion of ['fade', 'rise', 'zoom', 'dip', 'turn', 'toss']) {
    test(`a theme changes pages its own way: ${motion}`, async ({
        page,
        serve
    }) => {
        await page.setViewportSize({ width: 1280, height: 600 });
        await openHome(page, serve);
        await page.evaluate((value) => {
            document.documentElement.dataset.rfMotionPage = value;
        }, motion);
        const before = (await changesOf(page)).length;
        await page.locator(`a[href*="id=${MOVIE.Id}&"]`).last().click();
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await expect
            .poll(async () => (await changesOf(page))[before])
            .toEqual({
                direction: 'forward',
                animations: [
                    motion === 'turn' ? 'rf-page-uncover' : 'rf-page-arrive',
                    'rf-page-leave'
                ].sort(),
                scrollY: 0,
                overflow: 0
            });
    });
}

/** The layers of the artwork in the last page change; the browser names its own animations. */
const artworkOf = (page: Page) =>
    page.evaluate(() => {
        const layers = document
            .getAnimations()
            .map(({ effect }) => (effect as KeyframeEffect).pseudoElement)
            .filter((layer) => layer?.includes('(rf-artwork)'));
        return [...new Set(layers)].sort();
    });

test('the artwork one opens goes along, and comes back to its card', async ({
    page,
    serve
}) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openHome(page, serve);
    // Long enough to look at.
    await page.addStyleTag({
        content: ':root { --rf-motion-duration-normal: 1500ms !important; }'
    });
    const both = [
        '::view-transition-group(rf-artwork)',
        '::view-transition-new(rf-artwork)',
        '::view-transition-old(rf-artwork)'
    ];
    const card = page.locator(`a[href*="id=${MOVIE.Id}&"]`).last();
    await card.scrollIntoViewIfNeeded();
    // What one stays on is asked for before it is opened.
    const asked = page.waitForResponse((response) =>
        response.url().includes(`/Items/${MOVIE.Id}`)
    );
    await card.hover();
    await asked;
    await page.waitForTimeout(500);
    await card.click();
    await expect.poll(() => artworkOf(page)).toEqual(both);
    await expect.poll(() => artworkOf(page), { timeout: 8000 }).toEqual([]);

    await page.goBack();
    await expect.poll(() => artworkOf(page)).toEqual(both);
});

test('nothing moves for a viewer who asked for less motion', async ({
    page,
    serve
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page, serve);
    await page.locator(`a[href*="id=${MOVIE.Id}&"]`).last().click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    for (const { animations } of await changesOf(page))
        expect(animations).toEqual([]);
});

test('the choice made on this device is above that of the system', async ({
    page,
    serve
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() =>
        localStorage.setItem('tesserafin.motion', 'full')
    );
    await openHome(page, serve);
    await expect(page.locator('html')).not.toHaveAttribute(
        'data-rf-reduced-motion'
    );
    await page.evaluate(() =>
        localStorage.setItem('tesserafin.motion', 'less')
    );
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute(
        'data-rf-reduced-motion'
    );
});
