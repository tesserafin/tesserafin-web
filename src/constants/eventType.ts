/**
 * Custom event types.
 */
export enum EventType {
    /** Items have been updated/deleted and the UI should refresh. */
    REFRESH_NEEDED = 'REFRESH_NEEDED',
    /** The controls over the film come or go. */
    SHOW_VIDEO_OSD = 'SHOW_VIDEO_OSD'
}
