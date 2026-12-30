/**
 * What the Item Details page reads, one hook per read.
 *
 * A read depends on the item only, never on whether its section will be shown. Every key carries
 * the server and the item, so that a late answer cannot land on the page of another item.
 */
import {
    queryOptions,
    useQuery,
    type UseQueryResult
} from '@tanstack/react-query';

import {
    fetchAdditionalParts,
    fetchChannelGuide,
    fetchChildren,
    fetchCurrentUser,
    fetchFilmSaga,
    fetchItemCollections,
    fetchItemsByName,
    fetchLyrics,
    fetchMoreFromArtist,
    fetchMusicVideos,
    fetchNextUp,
    fetchPlaylistItems,
    fetchPrimaryItem,
    fetchSeasonEpisodes,
    fetchSeasons,
    fetchSeriesSchedule,
    fetchSeriesTimerSchedule,
    fetchSiblingEpisodes,
    fetchSimilarItems,
    fetchSpecialFeatures,
    getDetailsApiClient,
    type DetailItem,
    type DetailUser,
    type ItemList,
    type Saga
} from '../adapters/itemDetailsApi';
import {
    ITEMS_BY_NAME_TYPES,
    SIMILAR_TYPES,
    hasMoreFromArtist
} from '../utils/itemPredicates';
import { detailsQueryKey, type DetailsRouteParams } from '../utils/routeParams';

export interface ItemDetailsPrimary {
    item: DetailItem;
    user: DetailUser;
}

/**
 * The item and the user, read together: without the user, the page could not tell which actions to
 * offer.
 */
export const itemDetailsPrimary = (params: DetailsRouteParams) =>
    queryOptions({
        queryKey: detailsQueryKey(params),
        // An address that names no item has nothing to read.
        enabled: params.kind !== null,
        queryFn: async () => {
            const client = getDetailsApiClient(params.serverId);
            const [item, user] = await Promise.all([
                fetchPrimaryItem(client, params),
                fetchCurrentUser(client)
            ]);
            return { item, user };
        }
    });

export const useItemDetailsPrimary = (
    params: DetailsRouteParams
): UseQueryResult<ItemDetailsPrimary> => useQuery(itemDetailsPrimary(params));

type SectionQuery<T> = UseQueryResult<T>;

const sectionKey = (
    name: string,
    item: DetailItem | undefined,
    extra: unknown[] = []
) => ['itemDetails', name, item?.ServerId, item?.Id, ...extra] as const;

/** Seasons, episodes, items-by-name, playlist items or folder children, per type. */
export function useDetailChildren(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<ItemList> {
    const type = item?.Type;
    return useQuery({
        queryKey: sectionKey('children', item, [type]),
        enabled: Boolean(item && user && childrenKind(item) !== 'none'),
        queryFn: () => {
            const kind = childrenKind(item as DetailItem);
            switch (kind) {
                case 'seasons':
                    return fetchSeasons(item as DetailItem);
                case 'episodes':
                    return fetchSeasonEpisodes(item as DetailItem);
                case 'itemsByName':
                    return fetchItemsByName(
                        item as DetailItem,
                        user as DetailUser
                    );
                case 'playlist':
                    return fetchPlaylistItems(item as DetailItem);
                default:
                    return fetchChildren(item as DetailItem);
            }
        }
    });
}

export type ChildrenKind =
    | 'none'
    | 'seasons'
    | 'episodes'
    | 'itemsByName'
    | 'playlist'
    | 'folder';

/** Which read gives the children of an item, if it has any. */
export function childrenKind(item: DetailItem): ChildrenKind {
    if (item.Type === 'Playlist') return 'playlist';
    if (ITEMS_BY_NAME_TYPES.includes(item.Type ?? '')) return 'itemsByName';
    if (item.Type === 'Series') return 'seasons';
    if (item.Type === 'Season') return 'episodes';
    if (item.IsFolder) return 'folder';
    return 'none';
}

/** The sibling-episode strip. Episodes only, and only with both parents known. */
export function useMoreFromSeason(
    item: DetailItem | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('moreFromSeason', item),
        enabled: Boolean(
            item?.Type === 'Episode' && item.SeasonId && item.SeriesId
        ),
        queryFn: () => fetchSiblingEpisodes(item as DetailItem)
    });
}

export function useNextUp(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('nextUp', item),
        enabled: Boolean(item?.Type === 'Series' && user),
        queryFn: () => fetchNextUp(item as DetailItem, user as DetailUser)
    });
}

export function useSeriesSchedule(
    item: DetailItem | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('seriesSchedule', item),
        enabled: item?.Type === 'Series',
        queryFn: () => fetchSeriesSchedule(item as DetailItem)
    });
}

/** Similar items, for the types that have some. */
export function useSimilarItems(
    item: DetailItem | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('similar', item),
        enabled: Boolean(item && SIMILAR_TYPES.includes(item.Type ?? '')),
        queryFn: () => fetchSimilarItems(item as DetailItem)
    });
}

/** The saga of a film. */
export function useSaga(
    item: DetailItem | undefined
): SectionQuery<Saga | null> {
    return useQuery({
        queryKey: sectionKey('saga', item),
        enabled: item?.Type === 'Movie',
        queryFn: () => fetchFilmSaga(item as DetailItem)
    });
}

/** The collections the item belongs to. */
export function useItemCollections(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<DetailItem[]> {
    return useQuery({
        queryKey: sectionKey('collections', item),
        enabled: Boolean(item && user),
        queryFn: () =>
            fetchItemCollections(
                item as DetailItem,
                (user as DetailUser).Id as string
            )
    });
}

/** Special features. Read only when the item declares some — `SpecialFeatureCount`. */
export function useSpecialFeatures(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<DetailItem[]> {
    return useQuery({
        queryKey: sectionKey('specials', item),
        enabled: Boolean(
            item && user && ((item.SpecialFeatureCount as number) ?? 0) > 0
        ),
        queryFn: () =>
            fetchSpecialFeatures(item as DetailItem, user as DetailUser)
    });
}

/** Additional parts. Read only when the item declares more than one — `PartCount`. */
export function useAdditionalParts(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('additionalParts', item),
        enabled: Boolean(item && user && ((item.PartCount as number) ?? 0) > 1),
        queryFn: () =>
            fetchAdditionalParts(item as DetailItem, user as DetailUser)
    });
}

export function useMusicVideos(
    item: DetailItem | undefined,
    user: DetailUser | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('musicVideos', item),
        enabled: Boolean(item?.Type === 'MusicAlbum' && user),
        queryFn: () => fetchMusicVideos(item as DetailItem, user as DetailUser)
    });
}

export function useMoreFromArtist(
    item: DetailItem | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('moreFromArtist', item),
        enabled: Boolean(item && hasMoreFromArtist(item)),
        queryFn: () => fetchMoreFromArtist(item as DetailItem)
    });
}

/** The lyrics of a track that has some. */
export function useLyrics(
    item: DetailItem | undefined
): SectionQuery<{ Lyrics?: { Text?: string }[] }> {
    return useQuery({
        queryKey: sectionKey('lyrics', item),
        enabled: Boolean(item?.Type === 'Audio' && item?.HasLyrics),
        queryFn: () => fetchLyrics(item as DetailItem)
    });
}

export function useChannelGuide(
    item: DetailItem | undefined
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('channelGuide', item),
        enabled: item?.Type === 'TvChannel',
        queryFn: () => fetchChannelGuide(item as DetailItem)
    });
}

/** The recordings a series timer scheduled, for a user who may manage live TV. */
export function useSeriesTimerSchedule(
    item: DetailItem | undefined,
    canManage: boolean
): SectionQuery<ItemList> {
    return useQuery({
        queryKey: sectionKey('seriesTimerSchedule', item),
        enabled: Boolean(item?.Type === 'SeriesTimer' && canManage),
        queryFn: () => fetchSeriesTimerSchedule(item as DetailItem)
    });
}
