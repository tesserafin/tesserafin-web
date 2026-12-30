import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    SERVER_ID,
    USER_ID,
    createFakePlayer,
    videoItem,
    videoSource
} from './__testSupport/livetvHarness';

vi.stubGlobal('__WEBPACK_SERVE__', false);
vi.stubGlobal('__JF_BUILD_VERSION__', 'test');

const seriesId = 'series';
const sessionApi = {
    configuration: {},
    basePath: 'http://127.0.0.1:8096',
    axiosInstance: {},
    authorizationHeader: 'MediaBrowser Token="fixture"'
};
function episode(number: number) {
    return {
        ...videoItem(),
        Id: `episode-${number}`,
        SeriesId: seriesId,
        SeasonId: number <= 100 ? 'season-one' : 'season-two',
        Type: 'Episode',
        UserData: {
            Played: false,
            PlaybackPositionTicks: number === 1 ? 30000000 : 0
        }
    };
}
const catalogue = Array.from({ length: 130 }, (_, i) => episode(i + 1));
type EpisodeQuery = {
    startItemId?: string;
    SeasonId?: string;
    SortBy?: string;
    limit?: number;
};

async function page(_seriesId: string, query: EpisodeQuery) {
    const visible = catalogue.filter(
        (item) =>
            unplayable.get(item.Id) !== 404 &&
            (!query.SeasonId || item.SeasonId === query.SeasonId)
    );
    const index = query.startItemId
        ? visible.findIndex((item) => item.Id === query.startItemId)
        : 0;
    const remaining = index < 0 ? [] : visible.slice(index);
    return {
        Items: remaining
            .slice(0, query.limit)
            .map((item) => structuredClone(item)),
        TotalRecordCount: remaining.length,
        StartIndex: 0
    };
}

const getEpisodes = vi.fn(page);
const reportPlaybackStopped = vi.fn(async () => undefined);
const reportPlaybackProgress = vi.fn(async () => undefined);
const alerts = vi.fn(async () => undefined);
let activeUserId = USER_ID;

const apiClient = {
    api: sessionApi,
    getEpisodes,
    getNextUpEpisodes: async () => ({ Items: [episode(1)] }),
    serverId: () => SERVER_ID,
    serverAddress: () => 'http://127.0.0.1:8096',
    accessToken: () => 'fixture',
    deviceId: () => 'fixture',
    deviceName: () => 'fixture',
    appName: () => 'fixture',
    appVersion: () => '1.0.0',
    getCurrentUserId: () => activeUserId,
    getCurrentUser: async () => ({
        Id: activeUserId,
        Configuration: { EnableNextEpisodeAutoPlay: true },
        Policy: {}
    }),
    getEndpointInfo: async () => ({ IsInNetwork: true }),
    getSavedEndpointInfo: () => ({ IsInNetwork: true }),
    getItem: async (_userId: string, id: string) =>
        catalogue.find((item) => item.Id === id) ?? videoItem({ Id: id }),
    getIntros: async () => ({ Items: [] }),
    getUrl: (path: string, options?: Record<string, string>) =>
        `http://127.0.0.1:8096/${path}?${new URLSearchParams(options)}`,
    isMinServerVersion: () => true,
    reportPlaybackStart: async () => undefined,
    reportPlaybackProgress,
    reportPlaybackStopped,
    sendMessage: () => undefined,
    ajax: async () => ({})
};
const connections = {
    getApiClient: () => apiClient,
    getTesserafinApi: () => sessionApi,
    getApi: () => ({ axiosInstance: {}, basePath: '', accessToken: '' }),
    currentApiClient: () => apiClient
};
vi.mock('lib/serverConnections', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lib/serverConnections')>()),
    ServerConnections: connections
}));
vi.mock('lib/serverConnections/ServerConnections', () => ({
    default: connections
}));
vi.mock('components/alert', () => ({ default: alerts }));

/** The items the server does not play, and the status it answers. */
const unplayable = new Map<string, number>();
const createSession = vi.fn(
    async ({
        createPlaybackSessionRequest: request
    }: {
        createPlaybackSessionRequest: {
            ItemId: string;
            Constraints?: { StartTimeTicks?: number };
        };
    }) => {
        const status = unplayable.get(request.ItemId);
        if (status) {
            throw Object.assign(new Error(`${status}`), {
                response: { status }
            });
        }
        return { data: { Id: request.ItemId, Method: 'DirectPlay' } };
    }
);

vi.mock('lib/tesserafin-sdk/generated/api/playback-api', () => ({
    PlaybackApi: class {
        createPlaybackSession(request: Parameters<typeof createSession>[0]) {
            return createSession(request);
        }
        async getPlaybackSessionStream({ id }: { id: string }) {
            return {
                data: {
                    Url: `/Playback/Sessions/${id}/File?itemId=${id}&mediaSourceId=${videoSource().Id}&playSessionId=ps`,
                    MimeType: 'video/mp4',
                    Container: 'mp4',
                    Protocol: 'Http'
                }
            };
        }
        async deletePlaybackSession() {
            return { data: undefined };
        }
    }
}));

vi.mock('lib/tesserafin-sdk/generated/api/library-api', () => ({
    LibraryApi: class {
        async getItem({ itemId }: { itemId: string }) {
            return {
                data:
                    catalogue.find((item) => item.Id === itemId) ??
                    videoItem({ Id: itemId })
            };
        }
    }
}));

vi.mock('lib/tesserafin-sdk/generated/api/playback-credentials-api', () => ({
    PlaybackCredentialsApi: class {
        async mintPlaybackCapability() {
            return {
                data: {
                    CapabilityId: 'cap-1',
                    Value: 'fixture-capability',
                    IssuedAt: new Date().toISOString(),
                    ExpiresAt: new Date(Date.now() + 900_000).toISOString(),
                    Scopes: ['Media']
                }
            };
        }
    }
}));

const { playbackManager: manager } = await import('./playbackmanager');
const { pluginManager } = await import('../pluginManager');
const Events = (await import('../../utils/events')).default;

const player = createFakePlayer();
player.id = 'htmlvideoplayer';
player.stop = async (_destroy: boolean, notify: boolean) => {
    if (notify) Events.trigger(player, 'stopped');
};
Events.trigger(pluginManager, 'registered', [player]);

async function selectLastBufferedEpisode() {
    const last = (await manager.getPlaylist(player)).at(-1);
    manager.setCurrentPlaylistItem(last.PlaylistItemId, player);
    await vi.waitFor(() =>
        expect(manager.currentItem(player)?.Id).toBe(last.Id)
    );
}

const series = { Id: seriesId, Type: 'Series', ServerId: SERVER_ID };
const season = {
    Id: 'season-one',
    Type: 'Season',
    SeriesId: seriesId,
    ServerId: SERVER_ID
};

describe('ordered series playback', { timeout: 30000 }, () => {
    beforeEach(() => {
        getEpisodes.mockReset();
        getEpisodes.mockImplementation(page);
        reportPlaybackStopped.mockClear();
        createSession.mockClear();
        unplayable.clear();
        alerts.mockClear();
        activeUserId = USER_ID;
        vi.stubGlobal('fetch', async () => ({ ok: true, status: 204 }));
    });

    it('resumes and autoplays all 130 episodes in order, with bounded requests and history', async () => {
        // As the Play buttons call it: a series has no position of its own.
        await manager.play({ items: [series], startPositionTicks: 0 });
        expect(manager.currentItem(player).Id).toBe('episode-1');
        expect(createSession.mock.calls[0][0]).toMatchObject({
            createPlaybackSessionRequest: {
                Constraints: { StartTimeTicks: 30000000 }
            }
        });

        let maxHistory = 0;
        let maxQueueSize = 0;
        for (let number = 2; number <= 130; number++) {
            Events.trigger(player, 'stopped');
            await vi.waitFor(
                () =>
                    expect(manager.currentItem(player)?.Id).toBe(
                        `episode-${number}`
                    ),
                { interval: 5 }
            );
            maxHistory = Math.max(
                maxHistory,
                manager.getCurrentPlaylistIndex(player)
            );
            maxQueueSize = Math.max(
                maxQueueSize,
                (await manager.getPlaylist(player)).length
            );
        }
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(manager.getCurrentPlayer()).toBeNull());
        expect(
            createSession.mock.calls.map(
                ([r]) => r.createPlaybackSessionRequest.ItemId
            )
        ).toEqual(catalogue.map((item) => item.Id));
        expect(
            getEpisodes.mock.calls.map(([, query]) => [
                query.startItemId,
                query.limit,
                query.SortBy
            ])
        ).toEqual([
            ['episode-1', 25, 'IndexNumber'],
            ['episode-25', 26, 'IndexNumber'],
            ['episode-50', 26, 'IndexNumber'],
            ['episode-75', 26, 'IndexNumber'],
            ['episode-100', 26, 'IndexNumber'],
            ['episode-125', 26, 'IndexNumber']
        ]);
        expect(maxHistory).toBe(3);
        expect(maxQueueSize).toBeLessThanOrEqual(33);
        expect(reportPlaybackStopped).toHaveBeenCalledTimes(130);
        expect(alerts).not.toHaveBeenCalled();
    });

    it('keeps explicit single-season playback within its season', async () => {
        await manager.play({ items: [season] });
        await selectLastBufferedEpisode();
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(manager.getCurrentPlayer()).toBeNull());
        expect(getEpisodes).toHaveBeenCalledTimes(1);
        expect(getEpisodes.mock.calls[0][1].SeasonId).toBe('season-one');
        expect(
            createSession.mock.calls.map(
                ([r]) => r.createPlaybackSessionRequest.ItemId
            )
        ).toEqual(['episode-1', 'episode-100']);
    });

    it('retries a failed prefetch at the boundary, from the same anchor', async () => {
        getEpisodes
            .mockImplementationOnce(page)
            .mockRejectedValueOnce(new Error('offline'));
        await manager.play({ items: [episode(1)] });
        await selectLastBufferedEpisode();
        await vi.waitFor(() => expect(getEpisodes).toHaveBeenCalledTimes(2));
        Events.trigger(player, 'stopped');
        await vi.waitFor(() =>
            expect(manager.currentItem(player)?.Id).toBe('episode-26')
        );
        expect(getEpisodes.mock.calls[2][1].startItemId).toBe('episode-25');
        expect(alerts).not.toHaveBeenCalled();
        await manager.stop(player);
    });

    it.each(['stop', 'account change', 'another title'] as const)(
        'discards an in-flight refill after %s',
        async (action) => {
            let completePage!: (
                result: Awaited<ReturnType<typeof page>>
            ) => void;
            const pendingPage = new Promise<Awaited<ReturnType<typeof page>>>(
                (resolve) => {
                    completePage = resolve;
                }
            );
            getEpisodes
                .mockImplementationOnce(page)
                .mockReturnValueOnce(pendingPage);
            await manager.play({ items: [episode(1)] });
            await selectLastBufferedEpisode();
            await vi.waitFor(() =>
                expect(getEpisodes).toHaveBeenCalledTimes(2)
            );
            Events.trigger(player, 'stopped');
            if (action === 'stop') {
                await manager.stop(player);
                await vi.waitFor(() =>
                    expect(manager.getCurrentPlayer()).toBeNull()
                );
            } else if (action === 'account change') {
                activeUserId = 'another-account';
            } else {
                await manager.play({ items: [videoItem()] });
            }
            completePage(
                await page(seriesId, { startItemId: 'episode-25', limit: 26 })
            );
            if (action === 'another title') {
                expect(await manager.getPlaylist(player)).toMatchObject([
                    { Id: videoItem().Id }
                ]);
                expect(manager.currentItem(player)?.Id).toBe(videoItem().Id);
            } else {
                await vi.waitFor(() =>
                    expect(manager.getCurrentPlayer()).toBeNull()
                );
            }
            const expected = ['episode-1', 'episode-25'];
            if (action === 'another title') expected.push(videoItem().Id);
            expect(
                createSession.mock.calls.map(
                    ([r]) => r.createPlaybackSessionRequest.ItemId
                )
            ).toEqual(expected);
            expect(reportPlaybackStopped).toHaveBeenCalledTimes(2);
            expect(alerts).not.toHaveBeenCalled();
            if (action === 'another title') await manager.stop(player);
        }
    );

    it('reports an unavailable anchor without restarting from episode one', async () => {
        getEpisodes.mockImplementationOnce(page).mockResolvedValue({
            Items: [],
            TotalRecordCount: 0,
            StartIndex: 0
        });
        await manager.play({ items: [episode(1)] });
        await selectLastBufferedEpisode();
        await vi.waitFor(() => expect(getEpisodes).toHaveBeenCalledTimes(2));
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(alerts).toHaveBeenCalledTimes(1));
        expect(
            createSession.mock.calls.map(
                ([r]) => r.createPlaybackSessionRequest.ItemId
            )
        ).toEqual(['episode-1', 'episode-25']);
    });

    it.each([
        ['in the middle', 1, [2, 3], 4],
        ['at the end of what is loaded', 23, [24, 25], 26]
    ])(
        'goes on after episodes that are gone %s',
        async (_case, current, gone, next) => {
            await manager.play({ items: [episode(1)] });
            for (const number of gone) unplayable.set(`episode-${number}`, 404);
            const loaded = (await manager.getPlaylist(player)) as {
                Id: string;
                PlaylistItemId: string;
            }[];
            expect(loaded).toHaveLength(25);
            if (current > 1) {
                manager.setCurrentPlaylistItem(
                    loaded[current - 1].PlaylistItemId,
                    player
                );
                await vi.waitFor(() =>
                    expect(manager.currentItem(player)?.Id).toBe(
                        `episode-${current}`
                    )
                );
            }
            reportPlaybackStopped.mockClear();

            Events.trigger(player, 'stopped');
            await vi.waitFor(() =>
                expect(manager.currentItem(player)?.Id).toBe(`episode-${next}`)
            );
            const queued = (await manager.getPlaylist(player)) as {
                Id: string;
            }[];
            expect(queued.filter(({ Id }) => unplayable.has(Id))).toEqual([]);
            expect(alerts).not.toHaveBeenCalled();
            expect(reportPlaybackStopped).toHaveBeenCalledTimes(1);
            await manager.stop(player);
        }
    );

    it.each([
        ['is gone, and it was the last', 130, 404],
        ['cannot be played', 2, 500]
    ])(
        'says it and closes the player when the next episode %s',
        async (_case, number, status) => {
            await manager.play({ items: [episode(number - 1)] });
            unplayable.set(`episode-${number}`, status);
            Events.trigger(player, 'stopped');
            await vi.waitFor(() =>
                expect(manager.getCurrentPlayer()).toBeNull()
            );
            expect(alerts).toHaveBeenCalledTimes(1);
            expect(createSession).toHaveBeenCalledTimes(2);
        }
    );

    it('tells the server the time every ten seconds, not each time the player does', async () => {
        await manager.play({ items: [series], startPositionTicks: 0 });
        reportPlaybackProgress.mockClear();
        for (let i = 0; i < 8; i++) Events.trigger(player, 'timeupdate');
        expect(reportPlaybackProgress).not.toHaveBeenCalled();
        Events.trigger(player, 'pause');
        expect(reportPlaybackProgress).toHaveBeenCalledOnce();
    });
});
