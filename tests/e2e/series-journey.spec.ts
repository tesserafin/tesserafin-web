import { expect, test } from '../support/test';
import {
    audioButton,
    audioMenu,
    chooseFrench,
    expectFrench,
    expectPlaying,
    playButton,
    seek,
    Viewer,
    watchTheEnd
} from './support/journey';
import { withApi } from './support/server';

/**
 * A series on a real server: it goes on over the end of a season, on another device, in the language
 * that was chosen, and past the first page of its queue. The rules are in docs/playback-progress.md of
 * the server; the series are those of its ci/serve-e2e.sh. "Long Series" has 105 episodes and then 5,
 * of which the fourth is in English only. "Vanishing Series" has 5, which are deleted here.
 */

const aViewer = () => Viewer.create('Series', 'Long Series');

test.describe('a series on a real server', () => {
    test.setTimeout(180_000);
    let viewer: Viewer;

    test.beforeEach(async () => {
        viewer = await aViewer();
    });

    test.afterEach(() => viewer.remove());

    test('goes on over the end of a season and on another device, in the chosen language', async ({
        browser
    }) => {
        const before = await viewer.episodes();
        expect(before.size).toBe(110);
        await viewer.hasWatched(before.get('S01E103')!.Id);
        await viewer.stoppedAt(before.get('S01E104')!.Id, 10);

        const first = await viewer.open(browser);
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

        const second = await viewer.open(browser);
        await playButton(second, /^Resume S02E01 · 0:/).click();
        await expectPlaying(viewer, second, 'S02E01');
        await expectFrench(second);
        await second.context().close();

        // Nobody else is concerned
        const other = await aViewer();
        try {
            const theirs = await other.open(browser);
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

        const page = await viewer.open(browser);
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

        const page = await viewer.open(browser);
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
        const guest = await Viewer.create('Series', 'Vanishing Series');
        try {
            const episodes = await guest.episodes();
            const page = await guest.open(browser);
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

        const page = await viewer.open(browser);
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

    test('goes on from its picture in the library, and opens its page from its name', async ({
        browser
    }) => {
        const page = await viewer.open(browser);
        const library = await viewer.library();
        const card = page
            .locator('[data-rf-slot="media-card"]')
            .filter({ hasText: 'Long Series' });
        const picture = card.getByRole('button', {
            name: 'Resume Long Series'
        });

        // Nobody has begun it: the whole card is a link to its page.
        await page.goto(`/#/library/${library}`);
        await expect(card).toContainText('2 seasons · 110 episodes');
        await expect(picture).toHaveCount(0);
        await card.click();
        await page.waitForURL(`**/#/details?id=${viewer.start.Id}**`);

        const episodes = await viewer.episodes();
        await viewer.stoppedAt(episodes.get('S01E01')!.Id, 10);
        await page.goto(`/#/library/${library}`);
        await page.reload();
        await picture.click();
        await expectPlaying(viewer, page, 'S01E01');
        expect(
            await page.evaluate(
                () => document.querySelector('video')!.currentTime
            )
        ).toBeGreaterThanOrEqual(9.9);

        await page.goBack();
        await card.getByRole('link', { name: 'Long Series' }).click();
        await page.waitForURL(`**/#/details?id=${viewer.start.Id}**`);
        await expect(playButton(page, /^Resume S01E01/)).toBeVisible({
            timeout: 25_000
        });
        await page.context().close();
    });
});
