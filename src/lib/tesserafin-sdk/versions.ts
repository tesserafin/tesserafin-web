import pinnedVersion from './spec/version.json';

/**
 * The oldest server this client works with: the one whose contract the SDK was generated from. The
 * connection manager compares it with the version a server gives itself, which is no Jellyfin version.
 */
export const MINIMUM_VERSION: string = pinnedVersion.xTesserafinVersion;
