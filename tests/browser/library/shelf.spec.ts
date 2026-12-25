/**
 * The continuous shelf that a recipe with `layout: 'shelf'` puts in a library: films, series and
 * episodes in one row of thousands.
 */
import type { Page } from '@playwright/test';

import { expectAccessible } from '../support/axe';
import { quiet } from '../support/quiet';
import { reply } from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { MOVIES, SHOWS } from '../support/views';
import {
    type Kind,
    LONG,
    cardNamed,
    indexOf,
    longLibrary,
    nameOf,
    openLibrary,
    openedCard,
    pagesAsked
} from '../support/library';

const ROOT = '.rf-library-continuous--shelf';
const SCROLLER = `${ROOT} .rf-media-shelf__scroller`;
const CARD = `${ROOT} a[data-rf-slot="media-card"]`;
const URLS: Record<Kind, string> = {
    Movie: `/#/library/${MOVIES.Id}`,
    Series: `/#/library/${SHOWS.Id}`,
    Episode: `/#/library/${SHOWS.Id}?granularity=episodes`
};
const { total: TOTAL, openedAt: OPENED_AT } = LONG.Movie;

const presentation = {
    page: {
        library: { layout: 'shelf', cardAspect: 'poster', filters: 'inline' }
    }
};

const openShelf = (
    page: Page,
    serve: Serve,
    url = URLS.Movie,
    options: { theme?: string; layout?: 'desktop' | 'mobile' } = {}
) => openLibrary(page, serve, url, { ...options, presentation });

/** Moves the scroller so that this index sits at its left edge. */
const scrollToIndex = (page: Page, index: number, total: number) =>
    page.locator(SCROLLER).evaluate(
        (node, [target, count]) => {
            const pitch = (node.scrollWidth + geometryGap(node)) / count;
            node.scrollTo({ left: target * pitch, behavior: 'instant' });
            function geometryGap(element: Element) {
                return (
                    Number.parseFloat(getComputedStyle(element).columnGap) || 0
                );
            }
        },
        [index, total]
    );

const leftmost = (page: Page) =>
    page.locator(SCROLLER).evaluate((scroller) => {
        const edge = scroller.getBoundingClientRect().left;
        const card = [
            ...scroller.querySelectorAll('a[data-rf-slot="media-card"]')
        ].find((node) => node.getBoundingClientRect().right > edge + 1);
        return {
            text: card?.textContent ?? '',
            left: (card?.getBoundingClientRect().left ?? 0) - edge
        };
    });

for (const kind of Object.keys(LONG) as Kind[]) {
    const { total, openedAt } = LONG[kind];
    for (const theme of ['official.classic', 'official.glass']) {
        for (const layout of ['desktop', 'mobile'] as const) {
            test(`${kind} ${theme} ${layout}: bounded at depth, and Back returns to the opened card`, async ({
                page,
                serve
            }) => {
                const { server } = await openShelf(page, serve, URLS[kind], {
                    theme,
                    layout
                });
                await expect(page.locator(CARD).first()).toContainText(
                    nameOf(kind, 0)
                );
                await expect(
                    page.getByRole('navigation', { name: 'Pagination' })
                ).toHaveCount(0);

                // The virtual width stands for every card, exactly.
                const size = await page.locator(SCROLLER).evaluate((node) => {
                    const card = node.querySelector<HTMLElement>(
                        'a[data-rf-slot="media-card"]'
                    )!;
                    return {
                        scrollWidth: node.scrollWidth,
                        card: card.getBoundingClientRect().width,
                        gap:
                            Number.parseFloat(
                                getComputedStyle(node).columnGap
                            ) || 0
                    };
                });
                expect(size.card).toBeGreaterThan(0);
                expect(
                    Math.abs(
                        size.scrollWidth -
                            (total * (size.card + size.gap) - size.gap)
                    )
                ).toBeLessThan(2);

                for (const depth of [
                    0,
                    Math.floor(total / 6),
                    openedAt,
                    total - 1
                ]) {
                    await scrollToIndex(page, depth, total);
                    await expect
                        .poll(async () => {
                            const { text } = await leftmost(page);
                            return Math.abs(indexOf(text) - depth);
                        })
                        .toBeLessThan(layout === 'mobile' ? 3 : 7);
                    await quiet(page);
                    const mounted = await page.locator(CARD).count();
                    expect(mounted).toBeLessThan(layout === 'mobile' ? 14 : 24);
                    // Nothing outside the visible neighbourhood fetched pages it did not touch.
                    expect(pagesAsked(server).length).toBeLessThan(14);
                }
                expect(await page.locator(CARD).last().textContent()).toContain(
                    nameOf(kind, total - 1)
                );
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <=
                            window.innerWidth
                    )
                ).toBe(true);

                // Open from the keyboard, at a depth and a horizontal offset that are not round.
                await scrollToIndex(page, openedAt, total);
                const card = openedCard(page, kind);
                await expect(card).toHaveCount(1);
                await page
                    .locator(SCROLLER)
                    .evaluate((node) =>
                        node.scrollBy({ left: -37, behavior: 'instant' })
                    );
                await card.evaluate((link: HTMLElement) =>
                    link.focus({ preventScroll: true })
                );
                // Short enough that the page itself scrolls, or a vertical restore would prove nothing.
                await page.setViewportSize({
                    width: layout === 'mobile' ? 390 : 1440,
                    height: 500
                });
                await page.evaluate(() =>
                    window.scrollTo({ top: 40, behavior: 'instant' })
                );
                await page.waitForTimeout(100);
                const before = await card.evaluate((node) => {
                    const scroller = node.closest('.rf-media-shelf__scroller')!;
                    return {
                        scrollLeft: scroller.scrollLeft,
                        left: node.getBoundingClientRect().left,
                        y: window.scrollY
                    };
                });
                expect(before.y).toBeGreaterThan(0);
                const opener = page.url();
                await page.keyboard.press('Enter');
                await expect(page.locator('#itemDetailPage')).toBeVisible();
                await page.goBack();
                await expect(card).toBeFocused();
                expect(page.url()).toBe(opener);
                await expect
                    .poll(() =>
                        card.evaluate((node, was) => {
                            const scroller = node.closest(
                                '.rf-media-shelf__scroller'
                            )!;
                            return Math.max(
                                Math.abs(scroller.scrollLeft - was.scrollLeft),
                                Math.abs(
                                    node.getBoundingClientRect().left - was.left
                                ),
                                Math.abs(window.scrollY - was.y)
                            );
                        }, before)
                    )
                    .toBeLessThan(3);
            });
        }
    }
}

test('Tab and Shift+Tab cross page boundaries without a trap', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    await scrollToIndex(page, 96, TOTAL);
    const last = cardNamed(page, nameOf('Movie', 99));
    await expect(last).toHaveCount(1);
    await last.focus();
    for (const index of [100, 101, 102]) {
        await page.keyboard.press('Tab');
        await expect(page.locator(':focus')).toContainText(
            nameOf('Movie', index)
        );
    }
    for (const index of [101, 100, 99, 98]) {
        await page.keyboard.press('Shift+Tab');
        await expect(page.locator(':focus')).toContainText(
            nameOf('Movie', index)
        );
    }

    // After scrolling away, the next key brings the focused card back, then acts on its neighbour.
    await scrollToIndex(page, 6_000, TOTAL);
    await quiet(page);
    // A modifier alone does nothing to focus, so it does not move the view either.
    await page.keyboard.press('Shift');
    await page.waitForTimeout(100);
    expect(indexOf((await leftmost(page)).text)).toBeGreaterThan(5_900);
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toContainText(nameOf('Movie', 99));

    // The keyboard can leave the shelf: focus reaches something outside the list.
    await scrollToIndex(page, 0, TOTAL);
    const first = cardNamed(page, nameOf('Movie', 0));
    await expect(first).toHaveCount(1);
    await first.focus();
    await page.keyboard.press('Shift+Tab');
    expect(
        await page.evaluate(
            (scroller) => !document.activeElement?.closest(scroller),
            SCROLLER
        )
    ).toBe(true);
});

test("arrow keys stay the browser's: the shelf scrolls and focus stays on its card", async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    const first = cardNamed(page, nameOf('Movie', 0));
    await expect(first).toBeVisible();
    await first.focus();
    const before = await page
        .locator(SCROLLER)
        .evaluate((node) => node.scrollLeft);
    await page.keyboard.press('ArrowRight');
    await expect
        .poll(() => page.locator(SCROLLER).evaluate((node) => node.scrollLeft))
        .toBeGreaterThan(before);
    await expect(first).toBeFocused();
});

test('a failed page keeps the results, is announced once, and its retry works from the keyboard', async ({
    page,
    serve
}) => {
    const { server } = await openShelf(page, serve);
    const repair = server.answer({
        'GET /Items': ({ query }) =>
            query('startIndex') === '100' ? reply(500) : undefined
    });
    await scrollToIndex(page, 96, TOTAL);
    const action = page.getByRole('button', {
        name: 'Load more',
        exact: true
    });
    await expect(action).toBeVisible({ timeout: 15_000 });
    await expect(cardNamed(page, nameOf('Movie', 99))).toHaveCount(1);
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText(/\S/);

    // Tab from the last card reaches the action; a scroll deep into the failed page keeps one too.
    await cardNamed(page, nameOf('Movie', 99)).focus();
    await page.keyboard.press('Tab');
    await expect(action).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(':focus')).toContainText(nameOf('Movie', 99));
    await scrollToIndex(page, 150, TOTAL);
    await expect(action.first()).toBeVisible({ timeout: 15_000 });

    repair();
    await action.first().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(':focus')).toContainText(/Movie 001\d\d/);
    await expect(page.getByRole('status')).toHaveText('');
});

test('the opened item gone: the item now in its place takes the focus, and the message says so', async ({
    page,
    serve
}) => {
    const { library } = await openShelf(page, serve);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.clock.install();
    await page.clock.fastForward('10:00');
    library.removed = 'Movie';
    await page.goBack();
    await expect(page.locator(':focus')).toContainText(
        nameOf('Movie', OPENED_AT + 1)
    );
    await expect(page.getByRole('status')).toContainText(/\S/);
});

test('refused on return: the refusal replaces everything and the return ends', async ({
    page,
    serve
}) => {
    const { server } = await openShelf(page, serve);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.clock.install();
    await page.clock.fastForward('10:00');
    server.refuse('GET /Items', 403);
    await page.goBack();
    await expect(page.getByText('Access denied')).toBeVisible({
        timeout: 15_000
    });
    await expect(page.locator(CARD)).toHaveCount(0);
});

test('a resize and a density change keep the same card in view', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    await scrollToIndex(page, 5_000, TOTAL);
    await expect
        .poll(async () => indexOf((await leftmost(page)).text))
        .toBe(5_000);

    await page.setViewportSize({ width: 800, height: 700 });
    await expect
        .poll(async () => indexOf((await leftmost(page)).text))
        .toBe(5_000);

    const wide = await page
        .locator(CARD)
        .first()
        .evaluate((n: HTMLElement) => n.offsetWidth);
    await page
        .getByRole('button', { name: /compact|comfortable|density/i })
        .first()
        .click();
    await expect
        .poll(() =>
            page
                .locator(CARD)
                .first()
                .evaluate((n: HTMLElement) => n.offsetWidth)
        )
        .not.toBe(wide);
    await expect
        .poll(async () => indexOf((await leftmost(page)).text))
        .toBe(5_000);
    const gap = await page.locator(SCROLLER).evaluate((node, total) => {
        const card = node.querySelector<HTMLElement>(
            'a[data-rf-slot="media-card"]'
        )!;
        const pitch =
            card.offsetWidth +
            (Number.parseFloat(getComputedStyle(node).columnGap) || 0);
        return Math.abs(
            node.scrollWidth - (total * pitch - (pitch - card.offsetWidth))
        );
    }, TOTAL);
    expect(gap).toBeLessThan(2);
});

test('a resize keeps focus on its card, and a new filter starts the shelf at its beginning', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    await scrollToIndex(page, 4_000, TOTAL);
    const card = cardNamed(page, nameOf('Movie', 4_001));
    await expect(card).toHaveCount(1);
    await card.focus();
    await page.setViewportSize({ width: 620, height: 800 });
    await quiet(page);
    await expect(card).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(card).toBeFocused();

    await page.getByRole('button', { name: 'Favorites' }).click();
    await expect(page.locator(SCROLLER)).toHaveJSProperty('scrollLeft', 0);
});

test('a Series library whose stored view is the list still gets the continuous shelf', async ({
    page,
    serve
}) => {
    await openShelf(page, serve, `${URLS.Series}?view=list`);
    await expect(page.locator(CARD).first()).toContainText(nameOf('Series', 0));
    await expect(
        page.getByRole('navigation', { name: 'Pagination' })
    ).toHaveCount(0);
});

test('right to left: same card, same offset, on a scroller that runs negative', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    await page.addStyleTag({
        content: '.rf-library-view__results { direction: rtl; }'
    });
    await page.locator(SCROLLER).evaluate((node, fraction) => {
        node.scrollTo({
            left: -node.scrollWidth * fraction,
            behavior: 'instant'
        });
    }, OPENED_AT / TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.focus();
    await page.waitForTimeout(100);
    const before = await card.evaluate(
        (node) => node.getBoundingClientRect().left
    );
    expect(
        await page.locator(SCROLLER).evaluate((node) => node.scrollLeft)
    ).toBeLessThan(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.goBack();
    await expect(card).toBeFocused();
    await expect
        .poll(() =>
            card.evaluate(
                (node, was) =>
                    Math.abs(node.getBoundingClientRect().left - was),
                before
            )
        )
        .toBeLessThan(3);
});

test("an old ?page=N link opens at that page's first card, then leaves the URL", async ({
    page,
    serve
}) => {
    const { server } = await openShelf(page, serve, `${URLS.Movie}?page=4`);
    await expect
        .poll(async () => indexOf((await leftmost(page)).text))
        .toBe(300);
    await expect.poll(() => page.url()).not.toContain('page=');
    expect(pagesAsked(server).every(({ start }) => start >= 100)).toBe(true);
});

test('Random stays paged under a shelf', async ({ page, serve }) => {
    await serve({ presentation, answers: longLibrary().answers });
    await page.goto(`${URLS.Movie}?sort=Random`);
    await expect(
        page.getByRole('navigation', { name: 'Pagination' })
    ).toBeVisible();
    await expect(page.locator(ROOT)).toHaveCount(0);
    await expect(page.locator('[data-rf-slot="media-shelf"]')).toHaveCount(1);
});

test('the shelf is a list that states each position and the total, and its spacers are not in the tree', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    await scrollToIndex(page, 5_000, TOTAL);
    await expect
        .poll(async () => indexOf((await leftmost(page)).text))
        .toBe(5_000);

    const list = page.getByRole('list', { name: 'Movies' });
    await expect(list).toHaveCount(1);
    const items = list.getByRole('listitem');
    const facts = await items.evaluateAll((nodes) =>
        nodes.map((node) => ({
            at: Number(node.getAttribute('aria-posinset')),
            of: Number(node.getAttribute('aria-setsize')),
            text: node.textContent ?? ''
        }))
    );
    expect(facts.length).toBeGreaterThan(0);
    for (const fact of facts) {
        expect(fact.of).toBe(TOTAL);
        expect(fact.text).toContain(nameOf('Movie', fact.at - 1));
    }
    expect(
        await page
            .locator(`${SCROLLER} > :not([role="listitem"])`)
            .evaluateAll((nodes) =>
                nodes.every(
                    (node) => node.getAttribute('aria-hidden') === 'true'
                )
            )
    ).toBe(true);

    await expectAccessible(page, { within: ROOT });
});

test.describe('touch, emulated', () => {
    test.use({ hasTouch: true, isMobile: true });

    /** Raw touch points: `Input.synthesizeScrollGesture` moved not even a plain scroller here. */
    const swipe = async (page: Page, by: number) => {
        const session = await page.context().newCDPSession(page);
        const box = (await page.locator(SCROLLER).boundingBox())!;
        const y = box.y + box.height / 2;
        const from = box.x + box.width - 20;
        const point = (x: number) => ({ touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            ...point(from)
        });
        for (let moved = 15; moved <= by; moved += 15) {
            await session.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                ...point(from - moved)
            });
            await page.waitForTimeout(16);
        }
        await session.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: []
        });
        await session.detach();
    };

    test('a swipe moves the shelf, mounts its neighbours and leaves the card where the finger did', async ({
        page,
        serve
    }) => {
        const { server } = await openShelf(page, serve, URLS.Movie, {
            theme: 'official.glass',
            layout: 'mobile'
        });
        const position = () =>
            page.locator(SCROLLER).evaluate((node) => node.scrollLeft);

        // Past a page boundary, by repeated swipes, as a thumb does.
        await scrollToIndex(page, 95, TOTAL);
        for (let swipes = 0; swipes < 5; swipes++) await swipe(page, 300);
        await expect.poll(position).toBeGreaterThan(26_500);
        await expect
            .poll(() => pagesAsked(server).some(({ start }) => start >= 100))
            .toBe(true);
        await expect
            .poll(async () => indexOf((await leftmost(page)).text))
            .toBeGreaterThan(95);
        expect(await page.locator(CARD).count()).toBeLessThan(14);

        // Without snapping, it stays exactly where the gesture ended.
        // The fling decays first; then nothing pulls it onto a card's edge.
        let rest = -1;
        await expect
            .poll(async () => {
                const was = rest;
                rest = await position();
                return rest === was;
            })
            .toBe(true);
        await page.waitForTimeout(600);
        expect(await position()).toBe(rest);

        // A tap opens the card, and Back returns to it and that offset.
        const card = page.locator(CARD).filter({ hasText: /Movie/ }).nth(3);
        const href = await card.getAttribute('href');
        await page.locator(`${CARD}[href="${href}"]`).scrollIntoViewIfNeeded();
        // Read with the click: to reach the card, the tap itself can move the shelf.
        const opened = page
            .locator(SCROLLER)
            .evaluate(
                (node) =>
                    new Promise<number>((resolve) =>
                        node.addEventListener(
                            'click',
                            () => resolve(node.scrollLeft),
                            { capture: true, once: true }
                        )
                    )
            );
        await page.locator(`${CARD}[href="${href}"]`).tap();
        const settled = await opened;
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await page.goBack();
        const returned = page.locator(`${CARD}[href="${href}"]`);
        await expect(returned).toHaveCount(1);
        await expect
            .poll(async () => Math.abs((await position()) - settled))
            .toBeLessThan(3);
    });

    test('a swipe during a return hands the shelf back to the finger', async ({
        page,
        serve
    }) => {
        await openShelf(page, serve, URLS.Movie, { layout: 'mobile' });
        await scrollToIndex(page, OPENED_AT, TOTAL);
        const card = openedCard(page);
        await expect(card).toHaveCount(1);
        await card.tap();
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await page.goBack();
        await expect(card).toHaveCount(1);
        const before = await page
            .locator(SCROLLER)
            .evaluate((n) => n.scrollLeft);
        await swipe(page, 300);
        await expect
            .poll(() => page.locator(SCROLLER).evaluate((n) => n.scrollLeft))
            .toBeGreaterThan(before + 200);
    });
});

test('Back from a cold cache requests only the pages at that depth', async ({
    page,
    serve
}) => {
    const { server } = await openShelf(page, serve);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.clock.install();
    await page.clock.fastForward('10:00');
    server.forget();
    await page.goBack();
    await expect(card).toBeFocused();
    // What was kept is shown at once, and asked for again behind it.
    await expect.poll(() => pagesAsked(server).length).toBeGreaterThan(0);
    const asked = pagesAsked(server);
    expect(asked.length).toBeLessThan(5);
    expect(asked.every(({ start }) => start >= 5_000)).toBe(true);
});

test('a long walk along the shelf leaves a bounded number of pages in the cache', async ({
    page,
    serve
}) => {
    await openShelf(page, serve);
    let peak = 0;
    for (let index = 0; index < TOTAL; index += 400) {
        await scrollToIndex(page, index, TOTAL);
        await page.waitForTimeout(120);
        peak = Math.max(
            peak,
            Number(
                await page.locator(ROOT).getAttribute('data-rf-cached-pages')
            )
        );
    }
    // 12 idle pages, plus what the window observes, plus the first request's page.
    expect(peak).toBeLessThanOrEqual(20);
});

for (const change of ['narrower', 'denser'] as const) {
    test(`Back after a ${change} shelf: same card, in view, focused`, async ({
        page,
        serve
    }) => {
        await openShelf(page, serve);
        await scrollToIndex(page, 5_203, TOTAL);
        const card = openedCard(page);
        await expect(card).toHaveCount(1);
        await quiet(page);
        // Far from the start edge, so that the saved offset cannot fit a phone.
        expect(
            await card.evaluate((node) => node.getBoundingClientRect().left)
        ).toBeGreaterThan(900);
        await card.evaluate((link: HTMLElement) =>
            link.focus({ preventScroll: true })
        );
        await page.keyboard.press('Enter');
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        if (change === 'narrower') {
            await page.setViewportSize({ width: 390, height: 844 });
        } else {
            await page.evaluate(
                (key) => localStorage.setItem(key, JSON.stringify('compact')),
                `library-density-${MOVIES.Id}`
            );
        }
        await page.goBack();
        await expect(card).toBeFocused();
        await expect
            .poll(() =>
                card.evaluate((node) => {
                    const box = node.getBoundingClientRect();
                    return box.left >= 0 && box.right <= window.innerWidth;
                })
            )
            .toBe(true);
    });
}
