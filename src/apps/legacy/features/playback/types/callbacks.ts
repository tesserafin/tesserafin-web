import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import type { MediaSourceInfo } from 'lib/tesserafin-sdk/generated/models/media-source-info';
import type { MediaType } from 'lib/tesserafin-sdk/generated/models/media-type';

import type { StreamInfo } from './streamInfo';

export interface ManagedPlayerStopInfo {
    item: BaseItemDto;
    mediaSource: MediaSourceInfo;
    nextItem?: BaseItemDto | null;
    nextMediaType?: MediaType | null;
    positionMs?: number;
}

export interface MovedItem {
    newIndex: number;
    playlistItemId: string;
}

export type PlayerErrorCode = string;

export interface PlayerStopInfo {
    src?: URL | BaseItemDto;
}

export interface PlayerError {
    streamInfo?: StreamInfo;
    type: MediaError | string;
}

export interface RemovedItems {
    playlistItemIds: string[];
}
