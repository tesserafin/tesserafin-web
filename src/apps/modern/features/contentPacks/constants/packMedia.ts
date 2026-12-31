import { ContentPackGrouping } from 'lib/tesserafin-sdk/generated/models/content-pack-grouping';
import { ContentPackMedia } from 'lib/tesserafin-sdk/generated/models/content-pack-media';
import type { MediaCardImageAspect } from 'ui';

import type { WallArrangement } from '../../photos/utils/arrangeTiles';

interface PackMedia {
    value: ContentPackMedia;
    label: string;
    /** The type of the items it holds when it fills itself. */
    itemType?: string;
    /** The shape of their pictures. Without one, the theme decides. */
    imageAspect?: MediaCardImageAspect;
    /** The orders it can be read in, the first one unless another is chosen. */
    views?: readonly PackView[];
}

export interface PackView {
    /** Also what the address and the settings of the user hold. */
    id: string;
    label: string;
    /** What it lists in place of the items. */
    by?: ContentPackGrouping;
    /** Photos on a wall, in place of cards. */
    wall?: WallArrangement;
}

/** What a pack can be for, in the order of the form. */
export const PACK_MEDIA: readonly PackMedia[] = [
    { value: ContentPackMedia.Any, label: 'OptionPackForAnything' },
    {
        value: ContentPackMedia.Movies,
        label: 'Movies',
        itemType: 'Movie',
        imageAspect: 'poster'
    },
    {
        value: ContentPackMedia.Series,
        label: 'Series',
        itemType: 'Series',
        imageAspect: 'poster'
    },
    {
        value: ContentPackMedia.Music,
        label: 'TabMusic',
        itemType: 'MusicAlbum',
        imageAspect: 'square',
        views: [
            { id: 'albums', label: 'Albums' },
            {
                id: 'artists',
                label: 'Artists',
                by: ContentPackGrouping.AlbumArtist
            },
            { id: 'genres', label: 'Genres', by: ContentPackGrouping.Genre }
        ]
    },
    {
        value: ContentPackMedia.Photos,
        label: 'Photos',
        itemType: 'Photo',
        imageAspect: 'square',
        views: [
            { id: 'mosaic', label: 'PhotosMosaic', wall: 'mosaic' },
            { id: 'masonry', label: 'PhotosMasonry', wall: 'masonry' },
            { id: 'rows', label: 'PhotosRows', wall: 'rows' }
        ]
    },
    {
        value: ContentPackMedia.Books,
        label: 'Books',
        itemType: 'Book',
        imageAspect: 'poster'
    }
];

interface Pack {
    Media?: ContentPackMedia | null;
    FillsItself?: boolean | null;
}

export const packMediaOf = (pack: Pack | null | undefined): PackMedia =>
    PACK_MEDIA.find(({ value }) => value === pack?.Media) ?? PACK_MEDIA[0];

/** Whether an item is in the pack because of its type: nobody can take it out. */
export const isInByItself = (
    pack: Pack,
    itemType: string | null | undefined
): boolean =>
    Boolean(
        pack.FillsItself && itemType && packMediaOf(pack).itemType === itemType
    );
