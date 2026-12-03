import { RecordingStatus } from 'lib/tesserafin-sdk/generated/models/recording-status';
import { SeriesStatus } from 'lib/tesserafin-sdk/generated/models/series-status';

export const ItemStatus = {
    ...RecordingStatus,
    ...SeriesStatus
} as const;

export type ItemStatus =
    | (typeof ItemStatus)[keyof typeof ItemStatus]
    | null
    | undefined;
