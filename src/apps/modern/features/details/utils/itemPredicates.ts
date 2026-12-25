/**
 * What the page offers for an item and a user, as pure functions.
 *
 * No theme decides any of this: these are the permission and capability gates of the page.
 */
import itemHelper from 'components/itemHelper';
import { playbackManager } from 'components/playback/playbackmanager';

import type { DetailItem, DetailUser } from '../adapters/itemDetailsApi';

/** The shape of an item's own picture: a cover is square, a still is wide, the rest are posters. */
export function artworkShape(item: DetailItem): 'poster' | 'square' | 'wide' {
    switch (item.Type) {
        case 'Audio':
        case 'MusicAlbum':
        case 'MusicArtist':
        case 'MusicGenre':
        case 'Playlist':
        case 'TvChannel':
            return 'square';
        case 'Episode':
        case 'MusicVideo':
        case 'Video':
            return 'wide';
        default:
            return 'poster';
    }
}

/** Types whose children are read in order, one row each. */
export const ROW_TYPES = ['MusicAlbum', 'Playlist', 'Season'];
/** Types whose children render as a list rather than as cards. */
export const LIST_VIEW_TYPES = ['MusicAlbum', 'Playlist', 'Season', 'Series'];

/** Types that get an items-by-name child list rather than a folder listing. */
export const ITEMS_BY_NAME_TYPES = [
    'Studio',
    'Person',
    'Genre',
    'MusicGenre',
    'MusicArtist'
];

/** Types that have similar items. */
export const SIMILAR_TYPES = [
    'Movie',
    'Trailer',
    'Series',
    'Program',
    'Recording',
    'MusicAlbum',
    'MusicArtist',
    'Playlist',
    'Audio'
];

const INSTANT_MIX_TYPES = ['Audio', 'MusicAlbum', 'MusicGenre', 'MusicArtist'];
const SHUFFLE_TYPES = ['MusicAlbum', 'MusicGenre', 'MusicArtist'];

/** Is a programme inside its airing window right now? */
export function isProgramAiring(item: DetailItem, now = new Date()): boolean {
    const start = item.StartDate ? new Date(item.StartDate as string) : null;
    const end = item.EndDate ? new Date(item.EndDate as string) : null;
    if (!start || !end) return false;
    return now >= start && now < end;
}

export interface PlaybackGates {
    canPlay: boolean;
    /** There is a position to resume from, hence also a start to replay from. */
    isResumable: boolean;
    canInstantMix: boolean;
    canShuffle: boolean;
}

/**
 * How an item can be played. A programme plays only while it airs, and offers neither replay nor
 * instant mix nor shuffle. The player decides for everything else.
 */
export function playbackGates(
    item: DetailItem,
    now = new Date()
): PlaybackGates {
    if (item.Type === 'Program') {
        return {
            canPlay: isProgramAiring(item, now),
            isResumable: false,
            canInstantMix: false,
            canShuffle: false
        };
    }

    if (!playbackManager.canPlay(item)) {
        return {
            canPlay: false,
            isResumable: false,
            canInstantMix: false,
            canShuffle: false
        };
    }

    const userData = item.UserData as
        | { PlaybackPositionTicks?: number }
        | undefined;

    return {
        canPlay: true,
        isResumable: (userData?.PlaybackPositionTicks ?? 0) > 0,
        canInstantMix: INSTANT_MIX_TYPES.includes(item.Type ?? ''),
        canShuffle:
            item.IsFolder === true || SHUFFLE_TYPES.includes(item.Type ?? '')
    };
}

export function canPlayTrailer(item: DetailItem): boolean {
    const remote = item.RemoteTrailers as unknown[] | undefined;
    const hasTrailer =
        Boolean(item.LocalTrailerCount) || Boolean(remote?.length);
    return (
        hasTrailer &&
        playbackManager.getSupportedCommands().includes('PlayTrailers')
    );
}

/** Whether the page offers the version and track selectors. */
export function canSelectMediaSource(item: DetailItem): boolean {
    const sources = item.MediaSources as unknown[] | undefined;
    return Boolean(
        sources?.length &&
            itemHelper.supportsMediaSourceSelection(item) &&
            playbackManager
                .getSupportedCommands()
                .includes('PlayMediaSource') &&
            playbackManager.canPlay(item)
    );
}

/** For whoever may identify it, when a series carries no catalog ID yet. */
export function needsIdentification(
    item: DetailItem,
    user: DetailUser
): boolean {
    return (
        item.Type === 'Series' &&
        !Object.values(item.ProviderIds ?? {}).some(Boolean) &&
        itemHelper.canIdentify(user, item)
    );
}

/** For administrators, when the item has a version that was grouped with it. */
export function canSplitVersions(item: DetailItem, user: DetailUser): boolean {
    const sources = (item.MediaSources ?? []) as { Type?: string }[];
    return Boolean(
        user.Policy?.IsAdministrator &&
            sources.some((source) => source.Type === 'Grouping')
    );
}

/** Every live-TV control depends on it. */
export function canManageLiveTv(user: DetailUser): boolean {
    return Boolean(user.Policy?.EnableLiveTvManagement);
}

/** Stop a recording in progress. */
export function canCancelTimer(item: DetailItem, user: DetailUser): boolean {
    return Boolean(
        item.Type === 'Recording' &&
            canManageLiveTv(user) &&
            item.TimerId &&
            item.Status === 'InProgress'
    );
}

/** Cancel a series timer, and see what it scheduled. */
export function canCancelSeriesTimer(
    item: DetailItem,
    user: DetailUser
): boolean {
    return item.Type === 'SeriesTimer' && canManageLiveTv(user);
}

export function canMarkPlayed(item: DetailItem): boolean {
    return Boolean(itemHelper.canMarkPlayed(item));
}

export function canRate(item: DetailItem): boolean {
    return Boolean(itemHelper.canRate(item));
}

/** A person or a book only ever has a primary image. */
export function hasBackdrop(item: DetailItem): boolean {
    return item.Type !== 'Person' && item.Type !== 'Book';
}

/** The heading of the cast, which differs for music, books and photos. */
export function peopleHeadingKey(item: DetailItem): string {
    if (
        item.MediaType === 'Audio' ||
        item.Type === 'MusicAlbum' ||
        item.MediaType === 'Book' ||
        item.MediaType === 'Photo'
    ) {
        return 'People';
    }
    return 'HeaderCastAndCrew';
}

/** The heading of the children. */
export function childrenHeadingKey(item: DetailItem): string {
    if (item.Type === 'Season') return 'Episodes';
    if (item.Type === 'Series') return 'HeaderSeasons';
    if (item.Type === 'MusicAlbum') return 'HeaderTracks';
    return 'Items';
}

/** Albums and seasons list their children right away, with no heading. */
export function childrenHeadingIsHidden(item: DetailItem): boolean {
    return item.Type === 'MusicAlbum' || item.Type === 'Season';
}

/** Whether to look for more from the same artist. */
export function hasMoreFromArtist(item: DetailItem): boolean {
    if (item.Type === 'MusicArtist' || item.Type === 'Audio') return true;
    const albumArtists = item.AlbumArtists as unknown[] | undefined;
    return item.Type === 'MusicAlbum' && Boolean(albumArtists?.length);
}

/** The library an item belongs to, as the links of its metadata name it. */
export function inferContext(item: DetailItem): string | undefined {
    if (item.Type === 'Movie' || item.Type === 'BoxSet') return 'movies';
    if (
        item.Type === 'Series' ||
        item.Type === 'Season' ||
        item.Type === 'Episode'
    ) {
        return 'tvshows';
    }
    if (
        item.Type === 'MusicArtist' ||
        item.Type === 'MusicAlbum' ||
        item.Type === 'Audio' ||
        item.Type === 'AudioBook'
    ) {
        return 'music';
    }
    if (item.Type === 'Program') return 'livetv';
    return undefined;
}

/** The cast on one side, the guests on the other. */
export function splitCast(item: DetailItem): {
    cast: DetailItem[];
    guestCast: DetailItem[];
} {
    const cast: DetailItem[] = [];
    const guestCast: DetailItem[] = [];

    for (const person of (item.People ?? []) as DetailItem[]) {
        if (person.Type === 'GuestStar') {
            guestCast.push(person);
        } else if (person.Type === 'Artist' || person.Type === 'AlbumArtist') {
            // Artists are not persons on the server yet.
            continue;
        } else {
            cast.push(person);
        }
    }

    return { cast, guestCast };
}

/** The chapters to show: none when the first has no image. */
export function renderableChapters(item: DetailItem): DetailItem[] {
    const chapters = (item.Chapters ?? []) as DetailItem[];
    if (chapters.length && !chapters[0].ImageTag) return [];
    return chapters;
}
