import { PlaybackSubscriber } from 'apps/legacy/features/playback/utils/playbackSubscriber';
import { isInSegment } from 'apps/legacy/features/playback/utils/mediaSegments';
import { TICKS_PER_MILLISECOND } from 'constants/time';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import type { Event } from 'utils/events';

import type { PlaybackManager } from './playbackmanager';

/** The part of the film one may skip, while it lasts. The page of the player may come after it began. */
let offered: MediaSegmentDto | null = null;
const listeners = new Set<() => void>();

function offer(segment: MediaSegmentDto | null) {
    if (segment === offered) return;
    offered = segment;
    for (const listener of listeners) listener();
}

export const getOfferedSegment = () => offered;

export function subscribeOfferedSegment(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

class SkipSegment extends PlaybackSubscriber {
    onPromptSkip(_e: Event, segment: MediaSegmentDto) {
        offer(segment);
    }

    onPlayerTimeUpdate() {
        if (!offered) return;
        const time =
            this.playbackManager.currentTime(this.player) *
            TICKS_PER_MILLISECOND;
        if (!isInSegment(offered, time)) offer(null);
    }

    onPlayerChange() {
        offer(null);
    }

    onPlaybackStop() {
        offer(null);
    }
}

export const bindSkipSegment = (playbackManager: PlaybackManager) =>
    new SkipSegment(playbackManager);
