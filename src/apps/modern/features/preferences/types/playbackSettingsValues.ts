import type { MediaSegmentAction } from 'apps/legacy/features/playback/constants/mediaSegmentAction';
import type { MediaSegmentType } from 'lib/tesserafin-sdk/generated/models/media-segment-type';

/** The types of segments that a player offers to skip, in the order of the page. */
export const SEGMENT_TYPES = [
    'Intro',
    'Outro',
    'Recap',
    'Preview',
    'Commercial'
] as const satisfies readonly MediaSegmentType[];

/** What the page shows. A quality or a number of channels is '' when it is automatic. */
export interface PlaybackSettingsValues {
    audioChannels: string;
    audioLanguage: string;
    audioNormalization: string;
    cinemaMode: boolean;
    musicQualityAway: string;
    nextEpisodeAutomatically: boolean;
    nextVideoInfo: boolean;
    rememberAudio: boolean;
    rememberSubtitles: boolean;
    segments: Record<(typeof SEGMENT_TYPES)[number], MediaSegmentAction>;
    skipBackLength: string;
    skipForwardLength: string;
    stillWatching: string;
    videoQualityAtHome: string;
    videoQualityAway: string;
}
