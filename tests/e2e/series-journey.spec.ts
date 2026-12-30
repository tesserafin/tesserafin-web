import { expect, test } from '../support/test';
import type { Browser, Page } from '@playwright/test';
import { navSearch, searchResultCard, signIn } from './support/b2';
import { type ApiSession, signInToApi, withApi } from './support/server';

/**
 * A series on a real server: it goes on over the end of a season, on another device, in the language
 * that was chosen, and past the first page of its queue. The rules are in docs/playback-progress.md of
 * the server; the series are those of its ci/serve-e2e.sh. "Long Series" has 105 episodes and then 5,
 * of which the fourth is in English only. "Vanishing Series" has 5, which are deleted here.
 */

const SERIES = 'Long Series';
const VANISHING_SERIES = 'Vanishing Series';
const PASSWORD = 'journey-password';
const TICKS_PER_SECOND = 10_000_000;

interface Episode {
    Id: string;
    ParentIndexNumber: number;
    IndexNumber: number;
    UserData: { Played: boolean; PlaybackPositionTicks: number };
}

const codeOf = ({ ParentIndexNumber, IndexNumber }: Episode) =>
    `S${String(ParentIndexNumber).padStart(2, '0')}E${String(IndexNumber).padStart(2, '0')}`;

/** A viewer who has watched nothing yet, and what the server knows of them. */
class Viewer {
    private constructor(
        readonly name: string,
        readonly session: ApiSession,
        private readonly seriesId: string
    ) {}

    static async create(series = SERIES): Promise<Viewer> {
        const name = `journey-${Date.now()}`;
        await withApi(async ({ api }) => {
            const made = await api.post('/Users/New', {
                data: { Name: name, Password: PASSWORD }
            });
            expect(made.ok(), 'POST /Users/New').toBe(true);
        });
        const session = await signInToApi(name, PASSWORD);
        const found = await session.api.get('/Items', {
            params: {
                userId: session.userId,
                recursive: 'true',
                includeItemTypes: 'Series',
                searchTerm: series
            }
        });
        const { Items } = (await found.json()) as { Items: { Id: string }[] };
        expect(Items, `the server must have "${series}"`).toHaveLength(1);
        return new Viewer(name, session, Items[0].Id);
    }

    async remove() {
        await this.session.api.dispose();
        await withApi(({ api }) => api.delete(`/Users/${this.session.userId}`));
    }

    /** Every episode this viewer may see, by its code. */
    async episodes(): Promise<Map<string, Episode>> {
        const answer = await this.session.api.get(
            `/Shows/${this.seriesId}/Episodes`,
            { params: { userId: this.session.userId, enableUserData: 'true' } }
        );
        expect(answer.status(), 'GET /Shows/{id}/Episodes').toBe(200);
        const { Items } = (await answer.json()) as { Items: Episode[] };
        return new Map(Items.map((episode) => [codeOf(episode), episode]));
    }

    async hasWatched(itemId: string) {
        const answer = await this.session.api.post(
            `/UserPlayedItems/${itemId}`,
            { params: { userId: this.session.userId } }
        );
        expect(answer.ok(), 'POST /UserPlayedItems').toBe(true);
    }

    hasWatchedAll = () => this.hasWatched(this.seriesId);

    async stoppedAt(itemId: string, seconds: number) {
        const answer = await this.session.api.post(
            `/UserItems/${itemId}/UserData`,
            {
                params: { userId: this.session.userId },
                data: { PlaybackPositionTicks: seconds * TICKS_PER_SECOND }
            }
        );
        expect(answer.ok(), 'POST /UserItems/{id}/UserData').toBe(true);
    }

    /** What the server says that this viewer watches now on one device. */
    async isWatching(device: string): Promise<string | null> {
        const answer = await this.session.api.get('/Sessions');
        const sessions = (await answer.json()) as {
            UserId: string;
            DeviceId: string;
            NowPlayingItem?: Episode;
        }[];
        const playing = sessions.find(
            ({ UserId, DeviceId, NowPlayingItem }) =>
                UserId === this.session.userId &&
                DeviceId === device &&
                NowPlayingItem
        );
        return playing ? codeOf(playing.NowPlayingItem!) : null;
    }
}

/** Opens the page of the series on a device where nobody signed in yet. */
async function openSeries(
    browser: Browser,
    name: string,
    password: string,
    series = SERIES
) {
    const context = await browser.newContext({ locale: 'en-US' });
    const page = await context.newPage();
    await signIn(page, name, password);
    await navSearch(page).click();
    await page.locator('.rf-search__field input:visible').first().fill(series);
    const card = searchResultCard(page);
    await expect(card).toBeVisible({ timeout: 25_000 });
    await card.focus();
    await card.press('Enter');
    await page.waitForURL('**/#/details?id=**');
    return page;
}

/** What Play does on the page of the series, which says it. */
const playButton = (page: Page, name: string | RegExp) =>
    page
        .locator('[data-detail-section="mainDetailButtons"]')
        .getByRole('button', { name });

async function expectPlaying(viewer: Viewer, page: Page, code: string) {
    const device = await page.evaluate(() =>
        localStorage.getItem('_tesserafinDeviceId')
    );
    expect(device, 'the browser has a device id').toBeTruthy();
    await expect
        .poll(() => viewer.isWatching(device!), {
            timeout: 30_000,
            message: `${code} must play`
        })
        .toBe(code);
    await page.waitForFunction(() => {
        const video = document.querySelector('video');
        return !!video && !video.paused && video.readyState >= 3;
    });
}

const seek = (page: Page, seconds: number) =>
    page.evaluate((to) => {
        const video = document.querySelector('video')!;
        video.currentTime = to < 0 ? video.duration + to : to;
    }, seconds);

/** Lets the episode end by itself. */
const watchTheEnd = (page: Page) => seek(page, -1.5);

const audioButton = (page: Page) => page.locator('[data-track-menu="audio"]');

async function audioMenu(page: Page) {
    await page.mouse.move(400, 300);
    await audioButton(page).click();
    return page.getByRole('menu');
}

async function expectFrench(page: Page) {
    const menu = await audioMenu(page);
    await expect(
        menu.getByRole('menuitemradio', { name: /French/ })
    ).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
}

async function chooseFrench(page: Page) {
    const menu = await audioMenu(page);
    await menu.getByRole('menuitemradio', { name: /French/ }).click();
}

test.describe('a series on a real server', () => {
    test.setTimeout(180_000);
    let viewer: Viewer;

    test.beforeEach(async () => {
        viewer = await Viewer.create();
    });

    test.afterEach(() => viewer.remove());

    test('goes on over the end of a season and on another device, in the chosen language', async ({
        browser
    }) => {
        const before = await viewer.episodes();
        expect(before.size).toBe(110);
        await viewer.hasWatched(before.get('S01E103')!.Id);
        await viewer.stoppedAt(before.get('S01E104')!.Id, 10);

        const first = await openSeries(browser, viewer.name, PASSWORD);
        await playButton(first, 'Resume S01E104 · 0:10').click();
        await expectPlaying(viewer, first, 'S01E104');
        expect(
            await first.evaluate(
                () => document.querySelector('video')!.currentTime
            )
        ).toBeGreaterThanOrEqual(9.9);

        await chooseFrench(first);
        await expectPlaying(viewer, first, 'S01E104');
        await expectFrench(first);

        await watchTheEnd(first);
        await expectPlaying(viewer, first, 'S01E105');
        await expectFrench(first);

        // The season ends here, and the next one holds its languages in the other order.
        await watchTheEnd(first);
        await expectPlaying(viewer, first, 'S02E01');
        await expectFrench(first);
        await seek(first, 8);
        await first.waitForTimeout(500);
        await first.goBack();
        await expect(
            playButton(first, /^Resume S02E01 · 0:(08|09|10)$/)
        ).toBeVisible({ timeout: 25_000 });
        await first.context().close();

        const watched = await viewer.episodes();
        for (const code of ['S01E104', 'S01E105']) {
            expect(watched.get(code)!.UserData.Played, code).toBe(true);
        }

        const second = await openSeries(browser, viewer.name, PASSWORD);
        await playButton(second, /^Resume S02E01 · 0:/).click();
        await expectPlaying(viewer, second, 'S02E01');
        await expectFrench(second);
        await second.context().close();

        // Nobody else is concerned
        const other = await Viewer.create();
        try {
            const theirs = await openSeries(browser, other.name, PASSWORD);
            await expect(playButton(theirs, 'Play S01E01')).toBeVisible({
                timeout: 25_000
            });
            await theirs.context().close();
        } finally {
            await other.remove();
        }
    });

    test('follows the queue past its first page and a failure, to the last episode', async ({
        browser
    }) => {
        const episodes = await viewer.episodes();
        await viewer.hasWatched(episodes.get('S01E79')!.Id);
        const codes = [...episodes.keys()];
        const expected = codes.slice(codes.indexOf('S01E80'));
        expect(expected).toHaveLength(31);

        const page = await openSeries(browser, viewer.name, PASSWORD);
        const pages: number[] = [];
        let refusals = 1;
        await page.route(/\/Shows\/[^/]+\/Episodes/i, (route) => {
            const query = new URL(route.request().url()).searchParams;
            pages.push(Number(query.get('limit') ?? query.get('Limit')));
            // The first page is the one that starts the playback; the server is away for the second.
            return pages.length > 1 && refusals-- > 0
                ? route.abort('connectionrefused')
                : route.continue();
        });

        await playButton(page, 'Play S01E80').click();
        const played: string[] = [];
        for (const code of expected) {
            await expectPlaying(viewer, page, code);
            played.push(code);
            if (code === expected.at(-1)) break;
            await page.mouse.move(400 + (played.length % 2), 300);
            await page.getByRole('button', { name: 'Skip to next' }).click();
        }
        expect(played).toEqual(expected);
        expect(refusals, 'a page of the queue was refused').toBeLessThan(1);
        expect(Math.min(...pages), 'every page has a limit').toBeGreaterThan(0);
        expect(Math.max(...pages), 'no page is long').toBeLessThanOrEqual(26);
        expect(pages.length, 'the pages are not asked again').toBeLessThan(6);

        // Nothing follows: the player closes, and the series can start again.
        await watchTheEnd(page);
        const again = playButton(page, /^Play$/);
        await expect(again).toBeVisible({ timeout: 30_000 });
        await again.click();
        await expectPlaying(viewer, page, 'S01E01');
        await page.context().close();
    });

    test('comes back to the chosen language after an episode without it', async ({
        browser
    }) => {
        const episodes = await viewer.episodes();
        await viewer.hasWatched(episodes.get('S02E02')!.Id);

        const page = await openSeries(browser, viewer.name, PASSWORD);
        await playButton(page, 'Play S02E03').click();
        await expectPlaying(viewer, page, 'S02E03');
        // The file starts in French: the choice is made by going there and back.
        const menu = await audioMenu(page);
        await menu.getByRole('menuitemradio', { name: /English/ }).click();
        await expectPlaying(viewer, page, 'S02E03');
        await chooseFrench(page);
        await expectPlaying(viewer, page, 'S02E03');
        await expectFrench(page);

        await watchTheEnd(page);
        await expectPlaying(viewer, page, 'S02E04');
        // With one language there is nothing to choose.
        await expect(audioButton(page)).toHaveCount(0);

        await watchTheEnd(page);
        await expectPlaying(viewer, page, 'S02E05');
        await expectFrench(page);
        await page.context().close();
    });

    test('goes on after the episodes that are deleted while it plays', async ({
        browser
    }) => {
        const guest = await Viewer.create(VANISHING_SERIES);
        try {
            const episodes = await guest.episodes();
            const page = await openSeries(
                browser,
                guest.name,
                PASSWORD,
                VANISHING_SERIES
            );
            await playButton(page, 'Play S01E01').click();
            await expectPlaying(guest, page, 'S01E01');

            await withApi(async ({ api }) => {
                for (const code of ['S01E02', 'S01E03']) {
                    const answer = await api.delete(
                        `/Items/${episodes.get(code)!.Id}`
                    );
                    expect(answer.ok(), `DELETE ${code}`).toBe(true);
                }
            });
            await watchTheEnd(page);
            await expectPlaying(guest, page, 'S01E04');
            await page.context().close();
        } finally {
            await guest.remove();
        }
    });

    test('goes on in the second viewing of an episode', async ({ browser }) => {
        await viewer.hasWatchedAll();
        const episodes = await viewer.episodes();
        await viewer.stoppedAt(episodes.get('S01E03')!.Id, 10);

        const page = await openSeries(browser, viewer.name, PASSWORD);
        await playButton(page, 'Resume S01E03 · 0:10').click();
        await expectPlaying(viewer, page, 'S01E03');
        await watchTheEnd(page);
        await expectPlaying(viewer, page, 'S01E04');
        await page.goBack();
        // The second viewing ended: its position is gone. The first one of the others is kept.
        const after = await viewer.episodes();
        expect(after.get('S01E03')!.UserData).toMatchObject({
            Played: true,
            PlaybackPositionTicks: 0
        });
        expect(after.get('S02E05')!.UserData.Played).toBe(true);
        await page.context().close();
    });
});
