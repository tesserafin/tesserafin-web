import type { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';

export interface DisplaySettingsValues {
    contentPackBrowsingPreference: ContentPackBrowsingPreference;
    customCss: string;
    dashboardTheme: string;
    dateTimeLocale: string;
    disableCustomCss: boolean;
    displayMissingEpisodes: boolean;
    enableBlurHash: boolean;
    enableFasterAnimation: boolean;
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
    screensaver: string;
    screensaverTime: number;
    backdropScreensaverInterval: number;
    slideshowInterval: number;
    theme: string;
    localTheme: string;
}
