import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PlaybackManager } from 'components/playback/playbackmanager';
import { TICKS_PER_SECOND } from 'constants/time';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import { MediaSegmentOrigin } from 'lib/tesserafin-sdk/generated/models/media-segment-origin';
import { MediaSegmentType } from 'lib/tesserafin-sdk/generated/models/media-segment-type';
import type { PlayerState } from 'types/playbackStopInfo';
import type { Event } from 'utils/events';

import { bindMediaSegmentManager } from './mediaSegmentManager';
import { MediaSegmentAction } from '../constants/mediaSegmentAction';

const { getItemSegments, getMediaSegmentAction } = vi.hoisted(() => ({
    getItemSegments: vi.fn(),
    getMediaSegmentAction: vi.fn()
}));

vi.mock('lib/tesserafin-sdk/generated/api/media-segment-api', () => ({
    MediaSegmentApi: class {
        getItemSegments = getItemSegments;
    }
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: {
        currentApiClient: () => ({ serverId: () => 'server' }),
        getTesserafinApi: () => ({})
    }
}));
vi.mock('scripts/settings/userSettings', () => ({ currentSettings: {} }));
vi.mock('./mediaSegmentSettings', () => ({ getMediaSegmentAction }));

function play(manager: ReturnType<typeof bindMediaSegmentManager>, id: string) {
    const state: PlayerState = {
        PlayState: {},
        NowPlayingItem: null,
        NextItem: null,
        NextMediaType: null,
        MediaSource: { Id: id, HasSegments: true }
    };
    manager.onPlayerPlaybackStart({} as Event, state);
}

function intro(seconds: number): MediaSegmentDto {
    return {
        Type: MediaSegmentType.Intro,
        StartTicks: 0,
        EndTicks: seconds * TICKS_PER_SECOND
    };
}

function reply(segment: MediaSegmentDto) {
    return { data: { Items: [segment] } };
}

function pendingReply() {
    let resolve!: (value: ReturnType<typeof reply>) => void;
    let reject!: (reason: Error) => void;
    const promise = new Promise<ReturnType<typeof reply>>(
        (resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        }
    );
    return { promise, resolve, reject };
}

function setup() {
    const promptToSkip = vi.fn();
    const seek = vi.fn();
    const manager = bindMediaSegmentManager({
        getCurrentPlayer: () => undefined,
        currentTime: () => 200,
        promptToSkip,
        seek
    } as unknown as PlaybackManager);
    return { manager, promptToSkip, seek };
}

describe('media segment playback lifecycle', () => {
    beforeEach(() => {
        getItemSegments.mockReset();
        getMediaSegmentAction.mockReturnValue(MediaSegmentAction.AskToSkip);
    });

    it.each([
        { Origin: MediaSegmentOrigin.Chapter, skips: true },
        { Origin: MediaSegmentOrigin.Manual, skips: true },
        { Origin: MediaSegmentOrigin.Detected, skips: false }
    ])(
        'skips by itself all but what the server found: $Origin',
        async ({ Origin, skips }) => {
            getMediaSegmentAction.mockReturnValue(MediaSegmentAction.Skip);
            const segment = { ...intro(30), Origin };
            getItemSegments.mockResolvedValueOnce(reply(segment));
            const { manager, promptToSkip, seek } = setup();

            play(manager, 'episode-1');
            await Promise.resolve();
            manager.onPlayerTimeUpdate();

            expect(seek).toHaveBeenCalledTimes(skips ? 1 : 0);
            expect(promptToSkip).toHaveBeenCalledTimes(skips ? 0 : 1);
        }
    );

    it('clears the previous episode while its successor loads', async () => {
        const first = intro(5);
        const second = intro(8);
        const pending = pendingReply();
        getItemSegments
            .mockResolvedValueOnce(reply(first))
            .mockReturnValueOnce(pending.promise);
        const { manager, promptToSkip } = setup();

        play(manager, 'episode-1');
        await Promise.resolve();
        manager.onPlayerTimeUpdate();
        expect(promptToSkip).toHaveBeenCalledExactlyOnceWith(first);
        promptToSkip.mockClear();

        play(manager, 'episode-2');
        manager.onPlayerTimeUpdate();
        expect(promptToSkip).not.toHaveBeenCalled();
        pending.resolve(reply(second));
        await pending.promise;
        manager.onPlayerTimeUpdate();
        expect(promptToSkip).toHaveBeenCalledExactlyOnceWith(second);
    });

    it.each(['resolve', 'reject'] as const)(
        'keeps the current segments when the previous request finishes with %s',
        async (outcome) => {
            const pending = pendingReply();
            const current = intro(8);
            getItemSegments
                .mockReturnValueOnce(pending.promise)
                .mockResolvedValueOnce(reply(current));
            const { manager, promptToSkip } = setup();

            play(manager, 'episode-1');
            play(manager, 'episode-2');
            await Promise.resolve();
            if (outcome === 'resolve') pending.resolve(reply(intro(5)));
            else pending.reject(new Error('Previous request failed'));
            await pending.promise.catch(() => undefined);
            manager.onPlayerTimeUpdate();

            expect(promptToSkip).toHaveBeenCalledExactlyOnceWith(current);
        }
    );

    it('ignores a pending result after playback stops', async () => {
        const pending = pendingReply();
        getItemSegments.mockReturnValueOnce(pending.promise);
        const { manager, promptToSkip } = setup();

        play(manager, 'episode-1');
        manager.onPlayerPlaybackStop();
        pending.resolve(reply(intro(5)));
        await pending.promise;
        manager.onPlayerTimeUpdate();

        expect(promptToSkip).not.toHaveBeenCalled();
    });

    it('applies minimum skip durations to segments starting at zero', () => {
        const { manager, promptToSkip, seek } = setup();

        manager.promptToSkip(intro(2));
        manager.skipSegment(intro(0.5));

        expect(promptToSkip).not.toHaveBeenCalled();
        expect(seek).not.toHaveBeenCalled();
    });
});
