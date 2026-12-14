import type {
    BaseItemDto,
    MediaSourceInfo,
    MediaType,
    PlayerStateInfo
} from 'lib/tesserafin-sdk/generated/models';

import type { ItemDto } from 'types/base/models/item-dto';

/** The play queue order, as `playbackManager.getQueueShuffleMode()` reports it. */
export type QueueShuffleMode = 'Sorted' | 'Shuffle';

export interface BufferedRange {
    start?: number;
    end?: number;
}

export interface PlayState extends PlayerStateInfo {
    ShuffleMode?: QueueShuffleMode;
    MaxStreamingBitrate?: number | null;
    PlaybackStartTimeTicks?: number | null;
    PlaybackRate?: number | null;
    SecondarySubtitleStreamIndex?: number | null;
    BufferedRanges?: BufferedRange[];
    PlaySessionId?: string | null;
    PlaylistItemId?: string | null;
}

export interface MediaSource extends MediaSourceInfo {
    enableDirectPlay?: boolean;
    DefaultSecondarySubtitleStreamIndex?: number | null;
    StreamUrl?: string | null;
    albumNormalizationGain?: number | null;
}

export interface PlayerState {
    PlayState: PlayState;
    NowPlayingItem: ItemDto | null;
    NextItem: BaseItemDto | null;
    NextMediaType: MediaType | null;
    MediaSource: MediaSource | null;
}

export interface PlaybackStopInfo {
    player: unknown; // TODO: add a proper interface
    state: PlayerState;
    nextItem: BaseItemDto | null;
    nextMediaType: MediaType | null;
}
