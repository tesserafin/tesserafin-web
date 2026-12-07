/** The different layout modes supported by the web app. */
export const enum LayoutMode {
    /** Automatic layout - the app chose the best layout for the detected device. */
    Auto = 'auto',
    /** The desktop layout. */
    Desktop = 'desktop',
    /** The modern responsive layout. */
    Modern = 'modern',
    /** The mobile layout. */
    Mobile = 'mobile',
    /** The TV layout. */
    Tv = 'tv'
}

/** The layout modes that use the legacy app: only the TV layout is still served by `apps/legacy`. */
export const LegacyLayoutModes = new Set([LayoutMode.Tv]);
