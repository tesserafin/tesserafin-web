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

const film = (id: string) => ({ ...videoItem(), Id: id, Type: 'Movie' });
const films = ['first', 'second', 'third'].map(film);
const sessionApi = { configuration: {}, basePath: '', axiosInstance: {} };

const apiClient = {
    api: sessionApi,
    serverId: () => SERVER_ID,
    serverAddress: () => 'http://127.0.0.1:8096',
    accessToken: () => 'fixture',
    deviceId: () => 'fixture',
    deviceName: () => 'fixture',
    appName: () => 'fixture',
    appVersion: () => '1.0.0',
    getCurrentUserId: () => USER_ID,
    getCurrentUser: async () => ({
        Id: USER_ID,
        Configuration: { EnableNextEpisodeAutoPlay: true },
        Policy: {}
    }),
    getEndpointInfo: async () => ({ IsInNetwork: true }),
    getSavedEndpointInfo: () => ({ IsInNetwork: true }),
    getItem: async (_userId: string, id: string) => film(id),
    getIntros: async () => ({ Items: [] }),
    getUrl: (path: string) => `http://127.0.0.1:8096/${path}`,
    isMinServerVersion: () => true,
    reportPlaybackStart: async () => undefined,
    reportPlaybackProgress: async () => undefined,
    reportPlaybackStopped: async () => undefined,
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
vi.mock('components/alert', () => ({ default: async () => undefined }));

const getSaga = vi.fn(
    async (_request: { itemId: string }): Promise<{ data: unknown }> => ({
        data: { Name: 'Chaser', Films: structuredClone(films) }
    })
);
vi.mock('lib/tesserafin-sdk/generated/api/movie-api', () => ({
    MovieApi: class {
        getSaga(request: { itemId: string }) {
            return getSaga(request);
        }
    }
}));

const created = vi.fn();
vi.mock('lib/tesserafin-sdk/generated/api/playback-api', () => ({
    PlaybackApi: class {
        async createPlaybackSession({
            createPlaybackSessionRequest: { ItemId, Constraints }
        }: {
            createPlaybackSessionRequest: {
                ItemId: string;
                Constraints?: { PreferredAudioStreamIndex?: number };
            };
        }) {
            created(ItemId, Constraints?.PreferredAudioStreamIndex);
            return { data: { Id: ItemId, Method: 'DirectPlay' } };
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
            return { data: film(itemId) };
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

const playing = () => manager.currentItem(player)?.Id;
const queued = async () =>
    (await manager.getPlaylist(player)).map((item: { Id: string }) => item.Id);

describe('a film of a saga', { timeout: 30000 }, () => {
    beforeEach(() => {
        created.mockClear();
        vi.stubGlobal('fetch', async () => ({ ok: true, status: 204 }));
    });

    it('brings the films before and after it, and starts at the one asked for', async () => {
        await manager.play({ items: [film('second')] });
        expect(await queued()).toEqual(['first', 'second', 'third']);
        expect(playing()).toBe('second');

        manager.previousTrack(player);
        await vi.waitFor(() => expect(playing()).toBe('first'));
        manager.nextTrack(player);
        await vi.waitFor(() => expect(playing()).toBe('second'));

        // The server knows the language chosen for the saga: nothing is asked of it.
        expect(created.mock.calls).toEqual([
            ['second', null],
            ['first', null],
            ['second', null]
        ]);
    });

    it('does not start the next film by itself', async () => {
        await manager.play({ items: [film('first')] });
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(manager.getCurrentPlayer()).toBeNull());
        expect(created).toHaveBeenCalledTimes(1);
    });

    it('gives way to what one adds to the queue, and stops after it', async () => {
        await manager.play({ items: [film('first')] });
        await manager.queue({ items: [film('added'), film('last')] });
        expect(await queued()).toEqual([
            'first',
            'added',
            'last',
            'second',
            'third'
        ]);
        for (const id of ['added', 'last']) {
            Events.trigger(player, 'stopped');
            await vi.waitFor(() => expect(playing()).toBe(id));
        }
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(manager.getCurrentPlayer()).toBeNull());
    });

    it('starts again when one repeats it', async () => {
        await manager.play({ items: [film('second')] });
        manager.setRepeatMode('RepeatOne', player);
        created.mockClear();
        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(created).toHaveBeenCalled());
        expect(created.mock.calls).toEqual([['second', null]]);
    });

    it('is played alone without a saga, and when the server cannot tell', async () => {
        getSaga.mockResolvedValueOnce({ data: '' });
        await manager.play({ items: [film('second')] });
        expect(await queued()).toEqual(['second']);

        getSaga.mockRejectedValueOnce(new Error('503'));
        await manager.play({ items: [film('third')] });
        expect(await queued()).toEqual(['third']);
    });

    it('leaves a list of films as it is', async () => {
        getSaga.mockClear();
        await manager.play({ items: [film('third'), film('first')] });
        expect(await queued()).toEqual(['third', 'first']);
        expect(getSaga).not.toHaveBeenCalled();

        Events.trigger(player, 'stopped');
        await vi.waitFor(() => expect(playing()).toBe('first'));
    });
});
