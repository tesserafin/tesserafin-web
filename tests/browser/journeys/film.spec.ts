/**
 * What a person does with a film, from the sign-in page to taking it up again another day. Firefox and
 * WebKit run these as well as Chromium, on a film that each of them decodes.
 *
 * WebKit is not an iPhone: Safari there has the video, the full screen and the gestures of the system.
 */
import type { Page } from '@playwright/test';

import { PAGE, openItem } from '../details/support/item';
import { navigationReady, openHome } from '../shell/support/navigation';
import { MOVIE, itemAnswers } from '../support/items';
import {
    type Answers,
    type Question,
    VIEWER,
    list,
    reply
} from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

const FILM = 'film-source';
const SESSION = 'film-session';
const SECONDS = 90;
const TICKS = 10_000_000;

const film = (resumeAt = 0) => ({
    ...MOVIE,
    RunTimeTicks: SECONDS * TICKS,
    UserData: {
        ...(MOVIE.UserData as object),
        PlaybackPositionTicks: resumeAt * TICKS,
        PlayedPercentage: (resumeAt / SECONDS) * 100
    },
    MediaSources: [
        {
            Id: FILM,
            Name: 'Film',
            Type: 'Default',
            Protocol: 'File',
            Container: 'webm',
            RunTimeTicks: SECONDS * TICKS,
            SupportsDirectPlay: true,
            SupportsDirectStream: true,
            SupportsTranscoding: false,
            DefaultAudioStreamIndex: 1,
            MediaStreams: [
                {
                    Index: 0,
                    Type: 'Video',
                    Codec: 'vp8',
                    Width: 160,
                    Height: 90
                },
                { Index: 1, Type: 'Audio', Codec: 'opus', Channels: 1 }
            ]
        }
    ]
});

const playback: Answers = {
    'GET /Items/:id/Intros': list([]),
    'POST /Playback/Sessions': { Id: SESSION, Method: 'DirectPlay' },
    'GET /Playback/Sessions/:id/Stream': {
        Url: `/Playback/Sessions/${SESSION}/File?itemId=${MOVIE.Id}&mediaSourceId=${FILM}&playSessionId=ps`,
        MimeType: 'video/webm',
        Container: 'webm',
        Protocol: 'Http'
    },
    'DELETE /Playback/Sessions/:id': reply(204),
    'POST /Playback/Capabilities': () => ({
        CapabilityId: 'capability-1',
        Value: 'film-capability',
        IssuedAt: new Date().toISOString(),
        ExpiresAt: new Date(Date.now() + 900_000).toISOString(),
        Scopes: ['Media']
    }),
    'POST /Sessions/Playing': reply(204),
    'POST /Sessions/Playing/Progress': reply(204),
    'POST /Sessions/Playing/Stopped': reply(204)
};

async function serveFilm(
    page: Page,
    serve: Serve,
    { resumeAt = 0, signedIn = true } = {}
) {
    const item = film(resumeAt);
    const server = await serve({
        signedIn,
        users: [structuredClone(VIEWER)],
        answers: [
            {
                [`GET /Items/${MOVIE.Id}`]: item,
                'GET /UserItems/Resume': list(resumeAt ? [item] : []),
                'GET /Items': ({ query }: Question) =>
                    query('includeItemTypes') === 'Movie'
                        ? list([item])
                        : undefined
            },
            playback,
            itemAnswers(),
            viewAnswers(MOVIES)
        ]
    });
    // To count the speakers, WebKit on Linux lists the sound devices of the machine and holds the page
    // meanwhile. Three times in CI the page stopped for good at that point, so the count is given here.
    await page.addInitScript(() =>
        Object.defineProperty(
            AudioDestinationNode.prototype,
            'maxChannelCount',
            { get: () => 2 }
        )
    );
    await page.route('**/Playback/Sessions/*/File?*', (route) =>
        route.continue({
            url: new URL('/__journeys__/film.webm', route.request().url()).href
        })
    );
    return server;
}

const detail = (page: Page, name: string) =>
    page.locator(`${PAGE} [data-detail-action="${name}"]`).first();
const title = (page: Page) =>
    page.locator(`${PAGE} [data-detail-section="nameContainer"] h1`);

/** What the video element says of itself. */
const video = (page: Page) =>
    page.evaluate(() => {
        const element = document.querySelector('video');
        return {
            time: element?.currentTime ?? 0,
            width: element?.videoWidth ?? 0,
            paused: element?.paused ?? true,
            error: element?.error?.message
        };
    });

/** Waits for the film to go on past this second, in pictures of its own size. */
async function playsPast(page: Page, second: number): Promise<void> {
    await expect(page).toHaveURL(/#\/video/);
    await expect
        .poll(async () => (await video(page)).time, { timeout: 30_000 })
        .toBeGreaterThan(second);
    expect(await video(page)).toMatchObject({ width: 160, paused: false });
    // The keys work from when the controls are there, which may be after the first pictures.
    await page
        .locator('[data-rf-slot="player-transport"]')
        .waitFor({ state: 'attached' });
}

test('one signs in, and arrives home', async ({ page, serve }) => {
    await serveFilm(page, serve, { signedIn: false });
    await page.goto('/');
    await page.locator('#txtManualName').fill(VIEWER.name);
    await page.locator('#txtManualPassword').fill('a password');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/home/);
    await navigationReady(page);
});

test('one finds the film in its library, and comes back to it', async ({
    page,
    serve
}) => {
    await serveFilm(page, serve);
    await openHome(page);
    await page
        .locator('[data-rf-slot="nav"] a')
        .filter({ hasText: MOVIES.Name })
        .first()
        .click();
    const card = page
        .locator('a[data-rf-slot="media-card"]')
        .filter({ hasText: MOVIE.Name });
    await card.click();
    await expect(title(page)).toHaveText(MOVIE.Name);
    await page.goBack();
    await expect(card).toBeFocused();
});

test('one plays the film, stops the picture, and leaves', async ({
    page,
    serve
}) => {
    const server = await serveFilm(page, serve);
    await openItem(page, MOVIE.Id);
    await detail(page, 'btnPlay').click();
    await playsPast(page, 1);

    await page.keyboard.press('Space');
    await expect.poll(async () => (await video(page)).paused).toBe(true);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await video(page)).paused).toBe(false);

    await page.goBack();
    await expect(title(page)).toHaveText(MOVIE.Name);
    await expect(page.locator('video')).toHaveCount(0);
    await expect
        .poll(() => server.asked('DELETE /Playback/Sessions/:id').length)
        .toBe(1);
});

test('one moves in the film with the keyboard, and the server hears where one stopped', async ({
    page,
    serve
}) => {
    const server = await serveFilm(page, serve);
    await openItem(page, MOVIE.Id);
    await detail(page, 'btnPlay').click();
    await playsPast(page, 0);
    // Thirty seconds ahead.
    await page.keyboard.press('ArrowRight');
    await playsPast(page, 30);
    await page.goBack();
    await expect
        .poll(
            () =>
                server.asked('POST /Sessions/Playing/Stopped')[0]?.body
                    ?.PositionTicks
        )
        .toBeGreaterThanOrEqual(30 * TICKS);
});

test('one takes the film up again where one had stopped', async ({
    page,
    serve
}) => {
    await page.addInitScript(() => {
        document.addEventListener(
            'playing',
            ({ target }) => {
                const { currentTime } = target as HTMLVideoElement;
                Object.assign(window, {
                    startedAt: [
                        ...((window as { startedAt?: number[] }).startedAt ??
                            []),
                        currentTime
                    ]
                });
            },
            true
        );
    });
    const server = await serveFilm(page, serve, { resumeAt: 50 });
    await openItem(page, MOVIE.Id);
    await detail(page, 'btnPlay').click();
    await playsPast(page, 50);
    // Not from the beginning, then to there.
    expect(
        await page.evaluate(
            () => (window as { startedAt?: number[] }).startedAt?.[0]
        )
    ).toBeGreaterThan(49.5);
    expect(server.asked('POST /Playback/Sessions')[0].body).toMatchObject({
        Constraints: { StartTimeTicks: 50 * TICKS }
    });
});
