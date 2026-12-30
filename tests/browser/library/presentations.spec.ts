/**
 * The continuous library beyond a grid of films: series, episodes and the list of films, and what
 * moving around a mounted one can do.
 */
import type { Page } from '@playwright/test';

import { expectAccessible } from '../support/axe';
import { quiet } from '../support/quiet';
import { VIEWER, reply } from '../support/server';
import { expect, test } from '../support/test';
import { MOVIES, SHOWS } from '../support/views';
import {
    type Kind,
    LONG,
    cardNamed,
    indexOf,
    nameOf,
    openLibrary,
    openedCard,
    pagesAsked
} from '../support/library';

const ROOT = '.rf-library-continuous';
const CARD = `${ROOT} a[data-rf-slot="media-card"]`;
const FILMS = `/#/library/${MOVIES.Id}`;
const SERIES = `/#/library/${SHOWS.Id}`;
const { total: TOTAL, openedAt: OPENED_AT } = LONG.Movie;

const scrollToIndex = (page: Page, index: number, total: number) =>
    page.evaluate(
        ([target, count]) => {
            const root = document.querySelector<HTMLElement>(
                '.rf-library-continuous'
            )!;
            const top = root.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: top + (target / count) * root.offsetHeight,
                behavior: 'instant'
            });
        },
        [index, total]
    );

const firstVisibleName = (page: Page) =>
    page.locator(CARD).evaluateAll((cards) => {
        const card = cards.find((c) => c.getBoundingClientRect().bottom > 80);
        return card?.textContent ?? '';
    });

const PRESENTATIONS: {
    title: string;
    kind: Kind;
    url: string;
    limitMounted: { desktop: number; mobile: number };
}[] = [
    {
        title: 'Series grid',
        kind: 'Series',
        url: SERIES,
        limitMounted: { desktop: 110, mobile: 40 }
    },
    {
        title: 'Episodes grid',
        kind: 'Episode',
        url: `${SERIES}?granularity=episodes`,
        limitMounted: { desktop: 110, mobile: 40 }
    },
    {
        title: 'Films list',
        kind: 'Movie',
        url: `${FILMS}?view=list`,
        limitMounted: { desktop: 40, mobile: 40 }
    }
];

for (const presentation of PRESENTATIONS) {
    const { kind, title, url, limitMounted } = presentation;
    const { total, openedAt } = LONG[kind];
    for (const theme of ['official.classic', 'official.glass']) {
        for (const layout of ['desktop', 'mobile'] as const) {
            test(`${title}, ${theme} ${layout}: deep, bounded, Tab at a boundary, Back to the item`, async ({
                page,
                serve
            }) => {
                const { server } = await openLibrary(page, serve, url, {
                    theme,
                    layout
                });
                await expect(page.locator('html')).toHaveAttribute(
                    'data-rf-theme',
                    theme
                );
                await expect(page.locator(CARD).first()).toContainText(
                    nameOf(kind, 0)
                );
                await expect(
                    page.getByRole('navigation', { name: 'Pagination' })
                ).toHaveCount(0);

                for (const depth of [
                    0,
                    Math.floor(total / 3),
                    openedAt,
                    total - 1
                ]) {
                    await scrollToIndex(page, depth, total);
                    await quiet(page);
                    await expect(page.locator(CARD).first()).toBeAttached();
                    const hrefs = await page
                        .locator(CARD)
                        .evaluateAll((cards) =>
                            cards.map((c) => c.getAttribute('href'))
                        );
                    expect(new Set(hrefs).size).toBe(hrefs.length);
                    expect(hrefs.length).toBeGreaterThan(0);
                    expect(hrefs.length).toBeLessThan(limitMounted[layout]);
                    const root = page.locator(ROOT);
                    await expect(root).toHaveAttribute(
                        'data-rf-repeated-rows',
                        '0'
                    );
                    await expect(root).toHaveAttribute(
                        'data-rf-short-pages',
                        '0'
                    );
                }
                const asked = pagesAsked(server);
                expect(asked.length).toBeLessThan(30);
                expect(
                    asked.every(
                        (asks) => asks.kind === kind && asks.start < total
                    )
                ).toBe(true);
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <=
                            window.innerWidth
                    )
                ).toBe(true);

                // Tab across a page boundary.
                await scrollToIndex(page, 98, total);
                const before = cardNamed(page, nameOf(kind, 99));
                await expect(before).toHaveCount(1);
                await before.focus();
                await page.keyboard.press('Tab');
                await expect(page.locator(':focus')).toContainText(
                    nameOf(kind, 100)
                );

                // Into the item from the keyboard, and back to it.
                await scrollToIndex(page, openedAt, total);
                const card = openedCard(page, kind);
                await expect(card).toHaveCount(1);
                await card.focus();
                await card.scrollIntoViewIfNeeded();
                await page.waitForTimeout(100);
                const top = await card.evaluate(
                    (node) => node.getBoundingClientRect().top
                );
                const place = page.url();
                await page.keyboard.press('Enter');
                await expect(page.locator('#itemDetailPage')).toBeVisible();
                await page.goBack();
                await expect(card).toBeFocused();
                expect(page.url()).toBe(place);
                await expect
                    .poll(() =>
                        card.evaluate(
                            (node, y) =>
                                Math.abs(node.getBoundingClientRect().top - y),
                            top
                        )
                    )
                    .toBeLessThan(3);
            });
        }
    }

    test(`${title}: an error keeps the results and the retry works from the keyboard`, async ({
        page,
        serve
    }) => {
        const { server } = await openLibrary(page, serve, url);
        await expect(page.locator(CARD).first()).toContainText(nameOf(kind, 0));
        const repair = server.answer({
            'GET /Items': ({ query }) =>
                query('startIndex') === '100' ? reply(500) : undefined
        });
        await scrollToIndex(page, 96, total);
        const action = page.getByRole('button', {
            name: 'Load more',
            exact: true
        });
        await expect(action).toBeVisible({ timeout: 15_000 });
        await expect(cardNamed(page, nameOf(kind, 99))).toHaveCount(1);
        // Announced once, by the status line: never a live region per failed page.
        await expect(page.locator(`${ROOT} [role="alert"]`)).toHaveCount(0);
        await expect(page.getByRole('status')).toContainText(/\S/);
        repair();
        await action.focus();
        await page.keyboard.press('Enter');
        await expect(page.locator(':focus')).toContainText(nameOf(kind, 100));
        await expect(action).toHaveCount(0);
    });
}

test('a grid states each position and the total; a density change keeps the same film in view', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, 5_000, TOTAL);
    await expect
        .poll(async () => indexOf(await firstVisibleName(page)))
        .toBeGreaterThan(4_900);
    const facts = await page
        .getByRole('list', { name: 'Movies' })
        .getByRole('listitem')
        .evaluateAll((nodes) =>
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
            .locator(
                `${ROOT} [data-rf-slot="media-grid"] > :not([role="listitem"])`
            )
            .evaluateAll((nodes) =>
                nodes.every(
                    (node) => node.getAttribute('aria-hidden') === 'true'
                )
            )
    ).toBe(true);

    await expectAccessible(page, { within: ROOT });

    await quiet(page);
    const before = indexOf(await firstVisibleName(page));
    const columns = () =>
        page
            .locator(`${ROOT} [data-rf-slot="media-grid"]`)
            .evaluate(
                (node) =>
                    getComputedStyle(node).gridTemplateColumns.split(' ').length
            );
    const wide = await columns();
    // Not `click()`: Playwright would scroll the page up to the control first.
    await page
        .getByRole('button', { name: /density|compact|comfortable/i })
        .first()
        .evaluate((button: HTMLElement) => button.click());
    await expect.poll(columns).not.toBe(wide);
    await quiet(page);
    const after = indexOf(await firstVisibleName(page));
    // The row holding that film stays first; a new column count may place it a row's width away.
    expect(Math.abs(after - before)).toBeLessThanOrEqual(
        Math.max(wide, await columns())
    );
});

test('?page=N reached while the grid is mounted moves the view, then leaves the URL', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await page.evaluate(() => {
        window.location.hash = '#/library/view-movies?page=40';
    });
    await expect(cardNamed(page, nameOf('Movie', 3_900))).toBeInViewport();
    await expect.poll(() => page.url()).not.toContain('page=');
    await expect(cardNamed(page, nameOf('Movie', 3_900))).toBeInViewport();

    // The same page again, from elsewhere: a new request, not one already handled.
    await scrollToIndex(page, 0, TOTAL);
    await expect(cardNamed(page, nameOf('Movie', 0))).toBeInViewport();
    await page.evaluate(() => {
        window.location.hash = '#/library/view-movies?page=40';
    });
    await expect(cardNamed(page, nameOf('Movie', 3_900))).toBeInViewport();
    await expect.poll(() => page.url()).not.toContain('page=');

    // Past the end: the nearest item, and no loading loop.
    await page.evaluate(() => {
        window.location.hash = '#/library/view-movies?page=99999';
    });
    await expect(cardNamed(page, nameOf('Movie', TOTAL - 1))).toBeInViewport();
    await expect.poll(() => page.url()).not.toContain('page=');
});

test('a ?page=N past the end opens the last items from the top, where nothing else moves the page', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await page.evaluate(() => {
        window.location.hash = '#/library/view-movies?page=99999';
    });
    await expect(cardNamed(page, nameOf('Movie', TOTAL - 1))).toBeInViewport();
});

test('switching list and grid at depth keeps the same item in view', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, 6_000, TOTAL);
    await expect.poll(() => firstVisibleName(page)).toContain('Movie 0');
    await quiet(page);
    const before = indexOf(await firstVisibleName(page));
    // In place, as a remote or a shortcut would: a pointer would first have to scroll up to it.
    await page
        .getByRole('button', { name: 'List', exact: true })
        .evaluate((button: HTMLElement) => button.click());
    await expect.poll(() => page.url()).toContain('view=list');
    await quiet(page);
    const inList = indexOf(await firstVisibleName(page));
    expect(Math.abs(inList - before)).toBeLessThan(12);
});

test('resizing between desktop and mobile at depth keeps the same item in view', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, 6_000, TOTAL);
    await quiet(page);
    const before = indexOf(await firstVisibleName(page));
    expect(before).toBeGreaterThan(5_000);

    await page.setViewportSize({ width: 390, height: 844 });
    await quiet(page);
    const narrow = indexOf(await firstVisibleName(page));
    expect(Math.abs(narrow - before)).toBeLessThan(12);

    await page.setViewportSize({ width: 1440, height: 900 });
    await quiet(page);
    const wide = indexOf(await firstVisibleName(page));
    expect(Math.abs(wide - before)).toBeLessThan(24);
});

test('a changed page size still returns to the opened item', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();

    await page.evaluate((user) => {
        localStorage.setItem(`${user}-libraryPageSize`, '37');
    }, VIEWER.id);
    await page.goBack();
    await expect(card).toBeFocused();
    await expect(page.locator(ROOT)).toHaveAttribute(
        'data-rf-short-pages',
        '0'
    );
});

test('a page size set before the visit is what every page asks for, at any boundary', async ({
    page,
    serve
}) => {
    await page.addInitScript((user) => {
        localStorage.setItem(`${user}-libraryPageSize`, '37');
    }, VIEWER.id);
    const { server } = await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, 370, TOTAL);
    const after = cardNamed(page, nameOf('Movie', 370));
    await expect(after).toHaveCount(1);
    expect(
        pagesAsked(server).every(
            ({ limit, start }) => limit === 37 && start % 37 === 0
        )
    ).toBe(true);
    await expect(page.locator(ROOT)).toHaveAttribute(
        'data-rf-repeated-rows',
        '0'
    );
});

test('switching Series to Episodes during a request drops the late answer', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, SERIES);
    const first = page.locator(CARD).first();
    await expect(first).toContainText(nameOf('Series', 0));
    let release!: () => void;
    const released = new Promise<void>((done) => {
        release = done;
    });
    server.answer({
        'GET /Items': ({ query }) =>
            query('includeItemTypes') === 'Series' ? released : undefined
    });
    await scrollToIndex(page, 1_500, LONG.Series.total);
    await expect
        .poll(() => pagesAsked(server).some(({ start }) => start >= 1_000))
        .toBe(true);
    await page.getByLabel('Show', { exact: true }).selectOption('episodes');
    await expect(first).toContainText(nameOf('Episode', 0));
    release();
    await quiet(page);
    await expect(first).toContainText(nameOf('Episode', 0));
    await expect(cardNamed(page, 'Series ')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(800);
});

test('the opened item removed while away: nearest item focused and announced, no loop', async ({
    page,
    serve
}) => {
    const { library, server } = await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.clock.install();
    await page.clock.fastForward('10:00');
    library.removed = 'Movie';
    library.totals.Movie = TOTAL - 1;
    server.forget();
    await page.goBack();
    await expect(page.locator(':focus')).toContainText(
        nameOf('Movie', OPENED_AT + 1)
    );
    await expect(page.getByRole('status')).toContainText('no longer here');
    await expect(card).toHaveCount(0);
    await quiet(page);
    const asked = pagesAsked(server).length;
    expect(asked).toBeLessThan(6);
    await page.waitForTimeout(500);
    expect(pagesAsked(server)).toHaveLength(asked);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('status')).toBeEmpty();
});

test('the library gone from the viewer while away: refusal shown, no loop, no old context', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, FILMS);
    await scrollToIndex(page, OPENED_AT, TOTAL);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    await page.clock.install();
    await page.clock.fastForward('10:00');
    server.refuse('GET /Items', 403);
    server.forget();
    await page.goBack();
    await expect(page.locator(CARD)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator(ROOT)).toHaveCount(0);
    await expect(page.getByText('no longer here')).toHaveCount(0);
    // Three attempts at each page, and no more. The page of the opened item is always asked for; its
    // neighbour is too when the return could still draw what it had.
    const attempts = () => {
        const asked = pagesAsked(server).map((one) => JSON.stringify(one));
        return [...new Set(asked)].map(
            (start) => asked.filter((other) => other === start).length
        );
    };
    await expect
        .poll(() => {
            const counts = attempts();
            return counts.length > 0 && counts.every((count) => count === 3);
        })
        .toBe(true);
    await page.waitForTimeout(800);
    expect(attempts().every((count) => count === 3)).toBe(true);
    expect(attempts().length).toBeLessThanOrEqual(2);
});

// Each page tells how many items there are. The one that still has the former number may be the only one
// left in the window when the other has told the new number.
for (const late of [undefined, 5_100, 5_200]) {
    test(`a target past a shrunken end settles on the last item, no loop (late page: ${late ?? 'none'})`, async ({
        page,
        serve
    }) => {
        const { library, server } = await openLibrary(page, serve, FILMS);
        await scrollToIndex(page, OPENED_AT, TOTAL);
        const card = openedCard(page);
        await expect(card).toHaveCount(1);
        await card.click();
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await page.clock.install();
        await page.clock.fastForward('10:00');
        library.totals.Movie = 500;
        server.answer({
            'GET /Items': async ({ query }) => {
                if (Number(query('startIndex')) === late) {
                    await new Promise((done) => setTimeout(done, 300));
                }
                return undefined;
            }
        });
        server.forget();
        await page.goBack();
        await expect(page.locator(':focus')).toContainText(
            nameOf('Movie', 499)
        );
        await expect(page.getByRole('status')).toContainText('no longer here');
        await quiet(page);
        const asked = pagesAsked(server).length;
        await page.waitForTimeout(500);
        expect(pagesAsked(server)).toHaveLength(asked);
    });
}

test('a long scroll leaves a bounded number of pages in the query cache', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, FILMS);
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
    // 12 idle pages, plus what the viewport observes, plus the first request's page.
    expect(peak).toBeLessThanOrEqual(20);
});
