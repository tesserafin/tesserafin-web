import type { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';
import type { MotionChoice } from 'themes/motionChoice';

export interface DisplaySettingsValues {
    contentPackBrowsingPreference: ContentPackBrowsingPreference;
    customCss: string;
    dashboardTheme: string;
    dateTimeLocale: string;
    disableCustomCss: boolean;
    displayMissingEpisodes: boolean;
    enableBlurHash: boolean;
    enableItemDetailsBanner: boolean;
    enableLibraryBackdrops: boolean;
    enableLibraryThemeSongs: boolean;
    enableLibraryThemeVideos: boolean;
    enableRewatchingInNextUp: boolean;
    episodeImagesInNextUp: boolean;
    language: string;
    layout: string;
    libraryPageSize: number;
    maxDaysForNextUp: number;
    motion: MotionChoice;
    screensaver: string;
    screensaverTime: number;
    backdropScreensaverInterval: number;
    slideshowInterval: number;
    theme: string;
    localTheme: string;
}
