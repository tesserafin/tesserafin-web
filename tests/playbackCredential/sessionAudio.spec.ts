/**
 * Consolidation step 1, audio: a library audio track the browser plays as it is is decided by the
 * server's v2 engine and played from the session's own file route, through `Playback/Sessions`
 * alone, on a real server, from a production bundle.
 *
 * What a playback through the old chain would do instead, and what is therefore asserted rather
 * than "the track plays":
 *  - `PlaybackInfo` is aborted at the network: a journey that still asked for it does not start.
 *  - No request goes to `/Audio/{id}/universal` or `/Audio/{id}/stream`.
 *  - One `POST Playback/Sessions`, decided `DirectPlay`, and the bytes come from
 *    `/Playback/Sessions/{id}/File` with a capability, never a durable token.
 *  - After the stop the session is gone.
 *
 * The fixture is an MP3 of its own music library (`seedAudioLibrary`). A WMA track, which no
 * browser decodes, is transcoded to AAC, and AAC in Matroska is remuxed, on the session's own HLS
 * route, under the same assertions (the playlist and its segments instead of the file route). An
 * audiobook plays the same way as a music track.
 */
import { expect, test } from '@playwright/test';

import { signIn } from '../e2e/support/b2';
import { liveSessions, watch } from './support/filmSession';
import { mediaItemIdByName, seedAudioLibrary } from './support/fixtures';
import { admin, playControl } from './support/rig';

const DIRECT_CASES = [
    {
        title: 'plays a track the browser decodes',
        label: 'A1 Session Audio',
        collection: 'music',
        type: 'Audio'
    },
    {
        title: 'plays an audiobook',
        label: 'A1 Session AudioBook',
        collection: 'books',
        type: 'AudioBook'
    }
] as const;
const HLS_CASES = [
    {
        title: 'transcodes a track the browser does not decode (WMA)',
        label: 'A1 Session Audio Transcode',
        format: 'wma',
        method: 'Transcode'
    },
    {
        title: 'remuxes a track whose codec the browser decodes in another container (AAC in Matroska)',
        label: 'A1 Session Audio Remux',
        format: 'mka',
        method: 'Remux'
    }
] as const;

test.describe('local audio on Playback/Sessions', () => {
    for (const direct of DIRECT_CASES) {
        test(`${direct.title} from its session file route and stops`, async ({
            page
        }) => {
            test.setTimeout(180_000);
            const a = await admin();
            const audio = await seedAudioLibrary(
                a,
                direct.label,
                'mp3',
                direct.collection
            );
            const legacyAudio: string[] = [];
            const fileResponses: Array<{ status: number; url: string }> = [];
            try {
                const traffic = await watch(page);
                page.on('request', (req) => {
                    const path = new URL(req.url()).pathname;
                    if (/\/Audio\/[^/]+\/(universal|stream)/i.test(path)) {
                        legacyAudio.push(`${req.method()} ${path}`);
                    }
                });
                page.on('response', (response) => {
                    const url = response.url();
                    if (/\/Playback\/Sessions\/[0-9a-f]+\/File/i.test(url)) {
                        fileResponses.push({ status: response.status(), url });
                    }
                });

                await signIn(page);
                const itemId = await mediaItemIdByName(
                    a,
                    `${direct.label} Probe`,
                    direct.type
                );
                await page.goto(`/#/details?id=${itemId}`);
                await expect(playControl(page)).toBeVisible({
                    timeout: 60_000
                });
                await playControl(page).click();

                await expect
                    .poll(
                        () =>
                            page.evaluate(
                                () =>
                                    document.querySelector('audio')
                                        ?.currentTime ?? -1
                            ),
                        {
                            timeout: 45_000,
                            message: 'the track must play'
                        }
                    )
                    .toBeGreaterThan(0.5);
                expect(
                    await liveSessions(a, traffic.sessionIds),
                    'exactly one session lives while the track plays'
                ).toBe(1);

                expect(
                    traffic.creates,
                    'one POST, decided as a direct play'
                ).toEqual(['DirectPlay']);
                expect(
                    traffic.playbackInfo,
                    'PlaybackInfo must never be requested on this journey'
                ).toBe(0);
                expect(
                    legacyAudio,
                    'no request may go to the existing audio routes'
                ).toEqual([]);
                expect(
                    fileResponses.length,
                    'the bytes come from the session file route'
                ).toBeGreaterThan(0);
                expect(
                    fileResponses.every(
                        (r) =>
                            (r.status === 200 || r.status === 206) &&
                            r.url.includes(
                                `/Playback/Sessions/${traffic.sessionIds[0]}/File`
                            ) &&
                            /[?&]playbackCapability=/.test(r.url) &&
                            !/[?&](ApiKey|api_key)=/i.test(r.url)
                    ),
                    `file responses: ${fileResponses.map((r) => r.status).join(',')}`
                ).toBe(true);

                // The fixture is eight seconds long: its natural end stops the playback.
                await expect
                    .poll(() => traffic.deletes, {
                        timeout: 30_000,
                        message: 'the end of the track must DELETE the session'
                    })
                    .toBeGreaterThan(0);
                await expect
                    .poll(() => liveSessions(a, traffic.sessionIds), {
                        timeout: 15_000,
                        message: 'no session survives the stop'
                    })
                    .toBe(0);
                expect(traffic.playbackInfo).toBe(0);
                expect(legacyAudio).toEqual([]);
            } finally {
                await audio.dispose();
                await a.dispose();
            }
        });
    }

    for (const hls of HLS_CASES) {
        test(`${hls.title} on its session HLS route and stops`, async ({
            page
        }) => {
            test.setTimeout(180_000);
            const a = await admin();
            const audio = await seedAudioLibrary(a, hls.label, hls.format);
            const legacyAudio: string[] = [];
            const hlsResponses: Array<{ status: number; url: string }> = [];
            try {
                const traffic = await watch(page);
                page.on('request', (req) => {
                    const path = new URL(req.url()).pathname;
                    if (
                        /\/Audio\/[^/]+\/(universal|stream|main\.m3u8|master\.m3u8|hls1)/i.test(
                            path
                        )
                    ) {
                        legacyAudio.push(`${req.method()} ${path}`);
                    }
                });
                page.on('response', (response) => {
                    const url = response.url();
                    if (/\/Playback\/Sessions\/[0-9a-f]+\/Hls\//i.test(url)) {
                        hlsResponses.push({ status: response.status(), url });
                    }
                });

                await signIn(page);
                const itemId = await mediaItemIdByName(
                    a,
                    `${hls.label} Probe`,
                    'Audio'
                );
                await page.goto(`/#/details?id=${itemId}`);
                await expect(playControl(page)).toBeVisible({
                    timeout: 60_000
                });
                await playControl(page).click();

                await expect
                    .poll(
                        () =>
                            page.evaluate(
                                () =>
                                    document.querySelector('audio')
                                        ?.currentTime ?? -1
                            ),
                        {
                            timeout: 45_000,
                            message: `the ${hls.method.toLowerCase()} must play`
                        }
                    )
                    .toBeGreaterThan(0.5);
                expect(
                    await liveSessions(a, traffic.sessionIds),
                    'exactly one session lives while the track plays'
                ).toBe(1);

                expect(
                    traffic.creates,
                    `one POST, decided as a ${hls.method.toLowerCase()}`
                ).toEqual([hls.method]);
                expect(
                    traffic.playbackInfo,
                    'PlaybackInfo must never be requested on this journey'
                ).toBe(0);
                expect(
                    legacyAudio,
                    'no request may go to the existing audio routes'
                ).toEqual([]);
                const own = `/Playback/Sessions/${traffic.sessionIds[0]}/Hls/`;
                expect(
                    hlsResponses.some((r) => r.url.includes(`${own}main.m3u8`)),
                    'the playlist comes from the session HLS route'
                ).toBe(true);
                expect(
                    hlsResponses.some((r) => r.url.includes(`${own}hls1/`)),
                    'the segments come from the session HLS route'
                ).toBe(true);
                expect(
                    hlsResponses.every(
                        (r) =>
                            r.status === 200 &&
                            r.url.includes(own) &&
                            /[?&]playbackCapability=/.test(r.url) &&
                            !/[?&](ApiKey|api_key|AudioCodec|AudioBitrate)=/i.test(
                                r.url
                            )
                    ),
                    `hls responses: ${hlsResponses.map((r) => `${r.status} ${new URL(r.url).pathname}`).join(', ')}`
                ).toBe(true);

                // The fixture is eight seconds long: its natural end stops the playback.
                await expect
                    .poll(() => traffic.deletes, {
                        timeout: 30_000,
                        message: 'the end of the track must DELETE the session'
                    })
                    .toBeGreaterThan(0);
                await expect
                    .poll(() => liveSessions(a, traffic.sessionIds), {
                        timeout: 15_000,
                        message: 'no session survives the stop'
                    })
                    .toBe(0);
                expect(traffic.playbackInfo).toBe(0);
                expect(legacyAudio).toEqual([]);
            } finally {
                await audio.dispose();
                await a.dispose();
            }
        });
    }
});
