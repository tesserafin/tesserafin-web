/**
 * The Item Details page of the production build, in Chromium. `tests/itemDetails` says what the
 * page shows and asks for each kind of item; this checks what only a browser can: delivery, layout,
 * keyboard, links and accessibility. It needs no server: `support/fixtureApi.ts` answers in its
 * place.
 *
 *     npm run build:production && npm run test:item-details-browser
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { AXE_VERSION, formatViolations, scanPage } from '../e2e/support/axe';
import { SERVER_ID, installFixtureApi } from './support/fixtureApi';

const REPO_ROOT = resolve(__dirname, '..', '..');
const DIST = join(REPO_ROOT, 'dist');

const PAGE = '#itemDetailPage';

/** The actions a movie offers its viewer, in the order of the action bar. */
const MOVIE_ACTIONS = [
    'btnPlay',
    'btnPlaystate',
    'btnUserRating',
    'btnWatchlist',
    'btnMoreCommands'
];

async function renderedSections(page: Page): Promise<string[]> {
    return page.$$eval(`${PAGE} [data-detail-section]`, (nodes) =>
        nodes.map((node) => node.getAttribute('data-detail-section') ?? '')
    );
}

async function renderedActions(page: Page): Promise<string[]> {
    return page.$$eval(`${PAGE} [data-detail-action]`, (nodes) =>
        nodes.map((node) => node.getAttribute('data-detail-action') ?? '')
    );
}

const selectOptions = (page: Page, name: string) =>
    page.locator(`${PAGE} [data-detail-select="${name}"] option`);

async function openDetails(page: Page, id: string) {
    await page.goto(`/#/details?id=${id}&serverId=${SERVER_ID}`);
    await page.waitForSelector(
        `${PAGE} [data-detail-section="nameContainer"] h1`,
        {
            timeout: 30_000
        }
    );
    // The route fans out into independent section queries; wait for it to stop changing rather
    // than for a fixed number of them.
    await page.waitForTimeout(1500);
}

test.describe('Item Details, in a real browser', () => {
    test('a movie renders the recorded composition, actions and selectors', async ({
        page,
        baseURL
    }) => {
        const ledger = await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        expect(await renderedSections(page)).toEqual([
            'nameContainer',
            'itemMiscInfo-primary',
            'mainDetailButtons',
            'trackSelections',
            'tagline',
            'overview',
            'itemTags',
            'itemDetailsGroup',
            'castCollapsible'
        ]);

        expect(await renderedActions(page)).toEqual(MOVIE_ACTIONS);

        // Multi-version / multi-track case: every selector the contract records is populated.
        expect(
            await selectOptions(page, 'selectSource').allTextContents()
        ).toEqual(['Version A', 'Version B']);
        expect(
            await selectOptions(page, 'selectAudio').allTextContents()
        ).toEqual(['English AAC', 'French AC3']);
        const subtitles = await selectOptions(
            page,
            'selectSubtitles'
        ).allTextContents();
        expect(subtitles).toHaveLength(3);
        expect(subtitles.slice(1).sort()).toEqual([
            'English SRT',
            'French PGS'
        ]);

        expect(ledger.undeclared, 'undeclared API requests').toEqual([]);
        expect(ledger.requests.join('\n')).toContain('/Items/movie-1');
    });

    test('the code of the page arrives when an item is opened, without the theme schema', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);

        const chunks: string[] = [];
        page.on('request', (request) => {
            const path = new URL(request.url()).pathname;
            if (/^\/details\..*\.(chunk\.js|css)$/.test(path))
                chunks.push(path);
        });

        await page.goto('/#/home');
        await page.waitForTimeout(2500);
        expect(chunks).toEqual([]);

        await openDetails(page, 'movie-1');
        expect(chunks).not.toEqual([]);
        for (const chunk of chunks) {
            const source = readFileSync(join(DIST, chunk), 'utf8');
            expect(source).not.toContain('additionalProperties');
            expect(source).not.toContain('contractVersion');
        }
    });

    test('the principal controls are focusable and keyboard-reachable', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        for (const selector of [
            '[data-detail-action="btnPlay"]',
            '[data-detail-action="btnPlaystate"] button',
            '[data-detail-action="btnUserRating"] button',
            '[data-detail-action="btnMoreCommands"]',
            '[data-detail-select="selectSource"]',
            '[data-detail-select="selectAudio"]',
            '[data-detail-select="selectSubtitles"]'
        ]) {
            const control = page.locator(`${PAGE} ${selector}`).first();
            await control.focus();
            await expect(
                control,
                `${selector} could not take focus`
            ).toBeFocused();
        }
    });

    test('every action control has an accessible name', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        const unnamed = await page.$$eval(
            `${PAGE} [data-detail-action]`,
            (nodes) =>
                nodes
                    .map((node) => {
                        const button =
                            node.tagName === 'BUTTON'
                                ? node
                                : node.querySelector('button');
                        const name =
                            button?.getAttribute('aria-label') ??
                            button?.getAttribute('title') ??
                            button?.textContent?.trim() ??
                            '';
                        return name
                            ? null
                            : (node.getAttribute('data-detail-action') ?? '?');
                    })
                    .filter(Boolean)
        );
        expect(unnamed, 'action controls with no accessible name').toEqual([]);
    });

    for (const [control, request] of [
        ['btnPlaystate', 'PlayedItems/movie-1'],
        ['btnUserRating', 'FavoriteItems/movie-1']
    ]) {
        test(`${control} works with the keyboard alone`, async ({
            page,
            baseURL
        }) => {
            const ledger = await installFixtureApi(
                page,
                baseURL as string,
                DIST
            );
            await openDetails(page, 'movie-1');

            const button = page.locator(
                `${PAGE} [data-detail-action="${control}"] button`
            );
            await button.focus();
            await page.keyboard.press('Enter');
            await expect
                .poll(() => ledger.requests.join('\n'))
                .toContain(request);
            expect(ledger.undeclared).toEqual([]);
        });
    }

    test('the play control is a real playback entry point', async ({
        page,
        baseURL
    }) => {
        const ledger = await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        const before = ledger.requests.length;
        await page
            .locator(`${PAGE} [data-detail-action="btnPlay"]`)
            .first()
            .click();
        await page.waitForTimeout(2000);

        // What is asserted is that pressing play reaches the playback stack for THIS item — not
        // that a video element decoded anything, which a fixture cannot honestly provide.
        const issued = ledger.requests.slice(before);
        expect(
            issued.some((request) => request.includes('movie-1')),
            `play issued nothing for the item: ${issued.join(', ')}`
        ).toBe(true);
    });

    test('selecting an alternate version keeps the page on the same item', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        await page
            .locator(`${PAGE} [data-detail-select="selectSource"]`)
            .selectOption('movie-1-alt');
        await page.waitForTimeout(500);

        expect(
            await page
                .locator(`${PAGE} [data-detail-select="selectSource"]`)
                .inputValue()
        ).toBe('movie-1-alt');
        // The audio and subtitle selectors follow the selected source and stay populated.
        expect(
            await selectOptions(page, 'selectAudio').allTextContents()
        ).toEqual(['English AAC', 'French AC3']);
        await expect(
            page.locator(`${PAGE} [data-detail-section="nameContainer"] h1`)
        ).toHaveText('Fixture Movie');
    });

    test('a season renders its episodes in server order', async ({
        page,
        baseURL
    }) => {
        const ledger = await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'season-1');

        expect(await renderedSections(page)).toContain(
            'listChildrenCollapsible'
        );

        const names = await page
            .locator(
                `${PAGE} [data-detail-section="listChildrenCollapsible"] .rf-media-card__title`
            )
            .allTextContents();
        expect(names).toEqual(['Episode 1', 'Episode 2', 'Episode 3']);
        expect(ledger.undeclared).toEqual([]);
    });

    test('a series shows seasons and never an episode list', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'series-1');

        const names = await page
            .locator(
                `${PAGE} [data-detail-section="listChildrenCollapsible"] .rf-media-card__title`
            )
            .allTextContents();
        expect(names).toEqual(['Season 1']);
    });

    test('an episode is reachable from its season', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'season-1');

        await page
            .locator(
                `${PAGE} [data-detail-section="listChildrenCollapsible"] a`
            )
            .first()
            .click();
        await page.waitForTimeout(2000);

        expect(page.url()).toContain('id=episode-1');
    });

    test('an episode leads back to its season, and a season to its series', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'episode-1');

        const name = page.locator(
            `${PAGE} [data-detail-section="nameContainer"]`
        );
        await name.getByRole('link', { name: 'Season 1' }).click();
        await expect(name.locator('h1')).toHaveText('Season 1');
        await name.getByRole('link', { name: 'Fixture Series' }).click();
        await expect(name.locator('h1')).toHaveText('Fixture Series');
    });

    test('a malformed URL leaves a bounded error and no spinner', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await page.goto('/#/details?nonsense=1');
        await page.waitForSelector('[data-rf-slot="state-error"]', {
            timeout: 30_000
        });
        await page.waitForTimeout(1000);

        await expect(
            page.locator('[data-rf-slot="state-loading"]')
        ).toHaveCount(0);
        await expect(
            page.locator('[data-rf-slot="state-error"]')
        ).toBeVisible();
    });

    test('navigating away unmounts the route', async ({ page, baseURL }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');
        expect(await page.locator(PAGE).count()).toBe(1);

        await page.goto('/#/home');
        await page.waitForTimeout(2000);

        await expect(page.locator(PAGE)).toHaveCount(0);
        await expect(page.locator('[data-detail-section]')).toHaveCount(0);
    });
});

// The page only: `b2-axe.spec.ts` scans the header, the drawer and the backdrop around it.
test.describe('Item Details, accessibility', () => {
    for (const [label, id] of [
        ['movie', 'movie-1'],
        ['series', 'series-1'],
        ['season', 'season-1']
    ] as const) {
        test(`axe finds no violation on ${label}`, async ({
            page,
            baseURL
        }) => {
            await installFixtureApi(page, baseURL as string, DIST);
            await openDetails(page, id);

            const result = await scanPage(page, [PAGE]);
            // eslint-disable-next-line no-console
            console.log(
                `axe ${AXE_VERSION} on the migrated /details route (${label})\n${formatViolations(result)}`
            );

            expect(
                result.violations.length,
                `accessibility violations on ${label}:\n${formatViolations(result)}`
            ).toBe(0);
        });
    }

    test('the heading hierarchy starts at h1 and never skips a level', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        const levels = await page.$$eval(
            `${PAGE} h1, ${PAGE} h2, ${PAGE} h3, ${PAGE} h4, ${PAGE} h5, ${PAGE} h6`,
            (nodes) => nodes.map((node) => Number(node.tagName.slice(1)))
        );

        expect(levels[0], 'the page does not start at h1').toBe(1);
        for (let i = 1; i < levels.length; i++) {
            expect(
                levels[i] - levels[i - 1],
                `heading level jumped from h${levels[i - 1]} to h${levels[i]}`
            ).toBeLessThanOrEqual(1);
        }
    });
});

test.describe('Item Details, narrow mobile', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('renders the same composition without horizontal overflow', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        expect(await renderedSections(page)).toContain('mainDetailButtons');
        expect(await renderedActions(page)).toContain('btnPlay');

        const overflow = await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth
        );
        expect(overflow, 'the page scrolls horizontally').toBeLessThanOrEqual(
            1
        );

        const result = await scanPage(page, [PAGE]);
        expect(
            result.violations.length,
            `accessibility violations on mobile:\n${formatViolations(result)}`
        ).toBe(0);
    });
});

test.describe('Item Details, TV viewport', () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test('the action bar is reachable by keyboard alone', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        await page.locator('body').click({ position: { x: 1, y: 1 } });

        const reached = new Set<string>();
        for (let i = 0; i < 60; i++) {
            await page.keyboard.press('Tab');
            const name = await page.evaluate(() => {
                const active = document.activeElement;
                if (!active) return null;
                const owner = active.closest('[data-detail-action]');
                return owner?.getAttribute('data-detail-action') ?? null;
            });
            if (name) reached.add(name);
            if (reached.size >= MOVIE_ACTIONS.length) break;
        }

        for (const action of MOVIE_ACTIONS) {
            expect(
                reached.has(action),
                `${action} was not reachable by Tab; reached: ${[...reached].join(', ')}`
            ).toBe(true);
        }
    });
});

test.describe('Item Details, reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('renders the whole composition with motion suppressed', async ({
        page,
        baseURL
    }) => {
        await installFixtureApi(page, baseURL as string, DIST);
        await openDetails(page, 'movie-1');

        expect(await renderedSections(page)).toEqual([
            'nameContainer',
            'itemMiscInfo-primary',
            'mainDetailButtons',
            'trackSelections',
            'tagline',
            'overview',
            'itemTags',
            'itemDetailsGroup',
            'castCollapsible'
        ]);

        const result = await scanPage(page, [PAGE]);
        expect(
            result.violations.length,
            `accessibility violations under reduced motion:\n${formatViolations(result)}`
        ).toBe(0);
    });
});
