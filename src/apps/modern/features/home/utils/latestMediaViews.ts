import type { BaseItemDto } from 'lib/tesserafin-sdk';
import { CollectionType } from 'lib/tesserafin-sdk';

/** Collection types that get no "Recently added" shelf on Home. */
const EXCLUDED_LATEST_MEDIA_COLLECTION_TYPES: ReadonlySet<string> = new Set([
    CollectionType.Playlists,
    CollectionType.Livetv,
    CollectionType.Boxsets,
    CollectionType.Folders
]);

/** Keeps the library views that get a "Recently added" shelf. */
export const getLatestMediaViews = (
    userViews: BaseItemDto[] | undefined
): BaseItemDto[] =>
    (userViews ?? []).filter(
        (view) =>
            !!view.Id &&
            !(
                view.CollectionType &&
                EXCLUDED_LATEST_MEDIA_COLLECTION_TYPES.has(view.CollectionType)
            )
    );
