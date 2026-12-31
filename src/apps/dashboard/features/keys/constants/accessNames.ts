import { ApiKeyAccess } from 'lib/tesserafin-sdk/generated/models';

/** What a key opens, in the words of the interface. */
export const ACCESS_NAMES: Record<ApiKeyAccess, string> = {
    [ApiKeyAccess.Everything]: 'ApiKeyEverything',
    [ApiKeyAccess.LibraryChanges]: 'ApiKeyLibraryChanges'
};
