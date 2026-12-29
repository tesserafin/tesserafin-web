/** The continuous grid of films: what is mounted, what is asked, and the way back to a film. */
import type { Page } from '@playwright/test';

import { quiet } from '../support/quiet';
import { reply } from '../support/server';
import { expect, test } from '../support/test';
import { MOVIES } from '../support/views';
import {
    LONG,
    cardNamed,
    longLibrary,
    nameOf,
    openLibrary,
    openedCard,
    pagesAsked
} from '../support/library';

const BASE = `/#/library/${MOVIES.Id}`;
const CARD = '.rf-library-continuous a[data-rf-slot="media-card"]';
const { total: TOTAL, openedAt: OPENED_AT } = LONG.Movie;

const name = (index: number) => nameOf('Movie', index);

const scrollToIndex = (page: Page, index: number) =>
    page.evaluate(
        ([target, total]) => {
            const root = document.querySelector<HTMLElement>(
                '.rf-library-continuous'
            )!;
            const top = root.getBoundingClientRect().top + window.scrollY;
            const fraction = target / total;
            window.scrollTo({
                top: top + fraction * root.offsetHeight,
                behavior: 'instant'
            });
        },
        [index, TOTAL]
    );

const visibleNames = (page: Page) =>
    page.locator(CARD).evaluateAll((cards) =>
        cards
            .filter((card) => {
                const box = card.getBoundingClientRect();
                return box.bottom > 0 && box.top < window.innerHeight;
            })
            .map((card) => card.textContent ?? '')
    );

for (const theme of ['official.classic', 'official.glass']) {
    for (const layout of ['desktop', 'mobile'] as const) {
        test(`${theme} ${layout}: browse deep, open a film, Back to the same film`, async ({
            page,
            serve
        }) => {
            const { server } = await openLibrary(
                page,
                serve,
                `${BASE}?sort=ProductionYear&order=Descending`,
                { theme, layout }
            );
            await expect(page.locator('html')).toHaveAttribute(
                'data-rf-theme',
                theme
            );
            await expect(page.locator(CARD).first()).toContainText(name(0));
            await expect(
                page.getByRole('navigation', { name: 'Pagination' })
            ).toHaveCount(0);

            const depths = [0, 2_000, OPENED_AT, TOTAL - 1];
            for (const depth of depths) {
                await scrollToIndex(page, depth);
                await expect
                    .poll(async () => (await visibleNames(page)).length)
                    .toBeGreaterThan(0);
                await quiet(page);
                const seen = await page.locator(CARD).count();
                const allNames = await page
                    .locator(CARD)
                    .evaluateAll((cards) =>
                        cards.map((c) => c.getAttribute('href'))
                    );
                expect(new Set(allNames).size).toBe(allNames.length);
                // A viewport's worth of rows plus overscan, at any depth.
                expect(seen).toBeLessThan(layout === 'mobile' ? 40 : 110);
            }
            // The full download would be 120 requests of 100.
            const asked = pagesAsked(server);
            expect(asked.length).toBeLessThan(20);
            const last = await page.locator(CARD).last().textContent();
            expect(last).toContain(name(TOTAL - 1));
            expect(
                asked.every(
                    ({ start, limit }) => start < TOTAL && limit === 100
                )
            ).toBe(true);
            const geometry = await page.evaluate(() => ({
                width: window.innerWidth,
                document: document.documentElement.scrollWidth
            }));
            expect(geometry.document).toBeLessThanOrEqual(geometry.width);

            // Into the film at a known place, from the keyboard.
            await scrollToIndex(page, OPENED_AT);
            const card = openedCard(page);
            await expect(card).toHaveCount(1);
            await card.focus();
            await card.scrollIntoViewIfNeeded();
            await page.waitForTimeout(100);
            const before = await card.evaluate((node) => ({
                y: window.scrollY,
                top: node.getBoundingClientRect().top
            }));
            const url = page.url();
            await page.keyboard.press('Enter');
            await expect(page.locator('#itemDetailPage')).toBeVisible();
            await page.goBack();
            await expect(card).toBeFocused();
            expect(page.url()).toBe(url);
            await expect
                .poll(() =>
                    card.evaluate(
                        (node, top) =>
                            Math.abs(node.getBoundingClientRect().top - top),
                        before.top
                    )
                )
                .toBeLessThan(3);
            expect(
                await page.evaluate(
                    (y) => Math.abs(window.scrollY - y),
                    before.y
                )
            ).toBeLessThan(3);
        });
    }
}

test('Back from a cold cache requests only the pages at that depth', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, BASE);
    await expect(page.locator(CARD).first()).toContainText(name(0));
    await scrollToIndex(page, OPENED_AT);
    const card = openedCard(page);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('#itemDetailPage')).toBeVisible();
    // Past the pages' lifetime in the cache, as after a long stay on the fiche.
    await page.clock.install();
    await page.clock.fastForward('10:00');
    server.forget();
    await page.goBack();
    await expect(card).toBeFocused();
    // Firefox shows the card before it asks again.
    await expect.poll(() => pagesAsked(server).length).toBeGreaterThan(0);
    await quiet(page);
    const asked = pagesAsked(server);
    expect(asked.length).toBeLessThan(5);
    expect(asked.every(({ start }) => start >= 4_000)).toBe(true);
});

test('Tab crosses a page boundary and stays on the focused film after scrolling away', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, BASE);
    await expect(page.locator(CARD).first()).toContainText(name(0));
    await scrollToIndex(page, 96);
    const boundary = cardNamed(page, name(99));
    await expect(boundary).toHaveCount(1);
    await boundary.focus();
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toContainText(name(100));

    // Scrolled far away: the focused film stays mounted, and only it plus the window are.
    await scrollToIndex(page, 8_000);
    await expect
        .poll(async () => (await visibleNames(page)).join())
        .toContain('Movie 08');
    await expect(page.locator(':focus')).toContainText(name(100));
    expect(await page.locator(CARD).count()).toBeLessThan(120);

    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toContainText(name(101));
    const box = await page.locator(':focus').boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeLessThan(900);
});

test('a filter changed during a request drops the late answer and starts from the top', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, BASE);
    await scrollToIndex(page, 6_000);
    await expect
        .poll(async () => (await visibleNames(page)).join())
        .toContain('Movie 06');

    let release!: () => void;
    const released = new Promise<void>((done) => {
        release = done;
    });
    server.answer({
        'GET /Items': ({ query }) => (query('genres') ? undefined : released)
    });
    await scrollToIndex(page, 9_000);
    await expect
        .poll(() => pagesAsked(server).some(({ start }) => start >= 8_800))
        .toBe(true);
    await page.goto(`${BASE}?genre=Drama`);
    const first = page.locator(CARD).first();
    await expect(first).toContainText(nameOf('Drama', 0));
    release();
    await quiet(page);
    await expect(first).toContainText(nameOf('Drama', 0));
    await expect(cardNamed(page, 'Movie')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(400);
});

test('scrolling away aborts a page nobody is waiting for', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, BASE);
    const aborted: string[] = [];
    page.on('requestfailed', (request) => aborted.push(request.url()));
    const release = server.hold('GET /Items');
    await scrollToIndex(page, 5_050);
    await expect
        .poll(() => pagesAsked(server).some(({ start }) => start === 5_000))
        .toBe(true);
    await scrollToIndex(page, 0);
    await expect.poll(() => aborted.join()).toContain('startIndex=5000');
    release();
});

test('a failed page keeps the results visible and its action retries', async ({
    page,
    serve
}) => {
    const { server } = await openLibrary(page, serve, BASE, {
        theme: 'official.glass'
    });
    const repair = server.answer({
        'GET /Items': ({ query }) =>
            query('startIndex') === '400' ? reply(500) : undefined
    });
    await scrollToIndex(page, 398);
    const action = page.getByRole('button', { name: 'Load more', exact: true });
    await expect(action).toBeVisible({ timeout: 15_000 });
    await expect(cardNamed(page, name(399))).toHaveCount(1);
    // Three attempts, and no more.
    const attempts = () =>
        pagesAsked(server).filter(({ start }) => start === 400).length;
    await expect.poll(attempts, { timeout: 15_000 }).toBe(3);
    await page.waitForTimeout(500);
    expect(attempts()).toBe(3);

    repair();
    await action.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(':focus')).toContainText(name(400));
    await expect(action).toHaveCount(0);
});

test('a row recurring across a page boundary is shown once and moves nothing after it', async ({
    page,
    serve
}) => {
    const { library } = await openLibrary(page, serve, BASE);
    library.repeatAt = 200;
    await scrollToIndex(page, 200);
    await expect(cardNamed(page, name(201))).toHaveCount(1);
    await expect(cardNamed(page, name(199))).toHaveCount(1);
    await expect(cardNamed(page, name(200))).toHaveCount(0);
});

test('old ?page= links open at that page and the URL forgets it', async ({
    page,
    serve
}) => {
    await openLibrary(page, serve, `${BASE}?page=5&density=compact`);
    await expect(cardNamed(page, name(400))).toBeInViewport();
    await expect.poll(() => page.url()).not.toContain('page=');
    expect(page.url()).toContain('density=compact');

    // A hash-only goto would not reload; a shared link is a fresh page.
    await page.goto('about:blank');
    await page.goto(`${BASE}?page=9999`);
    await expect(cardNamed(page, name(TOTAL - 1))).toBeInViewport();
    await expect.poll(() => page.url()).not.toContain('page=');
});

test('Random is not presented as a stable order', async ({ page, serve }) => {
    await serve({ answers: longLibrary().answers });
    await page.goto(`${BASE}?sort=Random`);
    await expect(
        page.getByRole('navigation', { name: 'Pagination' })
    ).toBeVisible();
    await expect(page.locator('.rf-library-continuous')).toHaveCount(0);
    await expect(page.locator('.rf-library-view__order-note')).toContainText(
        'Random order'
    );
});
