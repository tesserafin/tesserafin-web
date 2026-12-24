// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetailItem, DetailUser } from '../adapters/itemDetailsApi';
import { useItemActions, type ItemActions } from './useItemActions';
import { useTrackSelection } from './useTrackSelection';

const { play } = vi.hoisted(() => ({ play: vi.fn() }));

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: { play }
}));
vi.mock('components/confirm/confirm', () => ({ default: vi.fn() }));
vi.mock('components/itemContextMenu', () => ({ default: {} }));
vi.mock('components/itemHelper', () => ({
    default: { sortTracks: () => 0, supportsMediaSourceSelection: () => false }
}));
vi.mock('components/router/appRouter', () => ({ appRouter: {} }));
vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('scripts/fileDownloader', () => ({ download: vi.fn() }));
vi.mock('utils/dashboard', () => ({ default: {} }));
vi.mock('../adapters/itemDetailsApi', () => ({
    fetchProgramChannel: vi.fn(),
    getDetailsApiClient: vi.fn(),
    itemDownloadUrl: vi.fn()
}));

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function actionsOf(item: DetailItem): ItemActions {
    let actions: ItemActions | undefined;
    function Probe() {
        const tracks = useTrackSelection(item, (key) => key);
        actions = useItemActions({
            item,
            user: {} as DetailUser,
            tracks,
            refresh: () => undefined
        });
        return null;
    }
    act(() => createRoot(document.createElement('div')).render(<Probe />));
    return actions!;
}

describe('useItemActions play', () => {
    beforeEach(() => play.mockClear());

    it('leaves the version and tracks of a series to its episode', () => {
        const series = {
            Id: 'series',
            Type: 'Series',
            UserData: { PlaybackPositionTicks: 0 }
        } as unknown as DetailItem;

        actionsOf(series).play();

        expect(play).toHaveBeenCalledWith({
            items: [series],
            startPositionTicks: 0
        });
    });

    it('sends the version and tracks selected for a film', () => {
        const film = {
            Id: 'film',
            Type: 'Movie',
            MediaSources: [
                {
                    Id: 'version',
                    DefaultAudioStreamIndex: 1,
                    MediaStreams: [{ Type: 'Audio', Index: 1 }]
                }
            ],
            UserData: { PlaybackPositionTicks: 50 }
        } as unknown as DetailItem;

        actionsOf(film).play();

        expect(play).toHaveBeenCalledWith({
            items: [film],
            startPositionTicks: 50,
            mediaSourceId: 'version',
            audioStreamIndex: '1',
            subtitleStreamIndex: '-1'
        });
    });
});
