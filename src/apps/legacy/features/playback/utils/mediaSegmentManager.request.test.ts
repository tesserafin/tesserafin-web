import globalAxios, { type InternalAxiosRequestConfig } from 'axios';
import { expect, it, vi } from 'vitest';

import type { PlaybackManager } from 'components/playback/playbackmanager';
import { createTesserafinApi } from 'lib/tesserafin-sdk/client';
import type { PlayerState } from 'types/playbackStopInfo';
import type { Event } from 'utils/events';

import { MediaSegmentAction } from '../constants/mediaSegmentAction';
import { bindMediaSegmentManager } from './mediaSegmentManager';

const { getTesserafinApi } = vi.hoisted(() => ({ getTesserafinApi: vi.fn() }));

vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: {
        currentApiClient: () => ({ serverId: () => 'server' }),
        getTesserafinApi
    }
}));
vi.mock('scripts/settings/userSettings', () => ({ currentSettings: {} }));
vi.mock('./mediaSegmentSettings', () => ({
    getMediaSegmentAction: (_settings: unknown, type: string) =>
        type === 'Intro' || type === 'Outro'
            ? MediaSegmentAction.AskToSkip
            : MediaSegmentAction.None
}));

it('requests the enabled segment types from the session server, authenticated', async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    const axios = globalAxios.create({
        adapter: async (config) => {
            requests.push(config);
            return {
                data: { Items: [] },
                status: 200,
                statusText: 'OK',
                headers: {},
                config
            };
        }
    });
    const api = createTesserafinApi(
        'https://server.test/base',
        'segment-token',
        { name: 'Browser', id: 'device' },
        undefined,
        axios
    );
    getTesserafinApi.mockReturnValue(api);

    const manager = bindMediaSegmentManager({
        getCurrentPlayer: () => undefined
    } as unknown as PlaybackManager);
    const state: PlayerState = {
        PlayState: {},
        NowPlayingItem: null,
        NextItem: null,
        NextMediaType: null,
        MediaSource: { Id: 'episode-1', HasSegments: true }
    };
    manager.onPlayerPlaybackStart({} as Event, state);

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    const [request] = requests;
    const url = new URL(request.url ?? '');
    expect(url.origin + url.pathname).toBe(
        'https://server.test/base/MediaSegments/episode-1'
    );
    expect(url.searchParams.getAll('includeSegmentTypes').sort()).toEqual([
        'Intro',
        'Outro'
    ]);
    expect(getTesserafinApi).toHaveBeenCalledWith('server');
    expect(request.headers.get('Authorization')).toBe(api.authorizationHeader);
    expect(api.authorizationHeader).toContain('segment-token');
});
