/**
 * The one place where the Item Details page reaches the server. The components read through the
 * hooks of `api/useItemDetails.ts`, never from here.
 */
import { fetchSaga } from 'components/playback/saga';
import { getItemDownloadUrl } from 'lib/tesserafin-sdk/downloadUrl';
import { loadLibraryApi } from 'lib/tesserafin-sdk/httpApis';
import { ItemFields } from 'lib/tesserafin-sdk/generated/models/item-fields';
import { ServerMessageType } from 'lib/tesserafin-sdk/serverMessages';

import { ServerConnections } from 'lib/serverConnections';

import type { DetailsRouteParams } from '../utils/routeParams';

/** The fields of an item this page branches on. */
export interface DetailItem {
    Id?: string;
    Name?: string;
    Type?: string;
    MediaType?: string;
    ServerId?: string;
    IsFolder?: boolean;
    IsSeries?: boolean;
    [key: string]: unknown;
}

export interface DetailUser {
    Id?: string;
    Policy?: {
        IsAdministrator?: boolean;
        EnableLiveTvManagement?: boolean;
        [key: string]: unknown;
    };
    [key: string]: unknown;
}

export interface ItemList {
    Items?: DetailItem[];
    TotalRecordCount?: number;
}

/** The members of the API client this page uses. One that is not listed here cannot be called. */
interface LegacyApiClient {
    serverId(): string;
    getCurrentUserId(): string;
    getCurrentUser(): Promise<DetailUser>;
    getItem(userId: string, itemId: string): Promise<DetailItem>;
    getLiveTvSeriesTimer(id: string): Promise<DetailItem>;
    getGenre(name: string, userId: string): Promise<DetailItem>;
    getMusicGenre(name: string, userId: string): Promise<DetailItem>;
    getArtist(name: string, userId: string): Promise<DetailItem>;
    getSeasons(seriesId: string, options: object): Promise<ItemList>;
    getEpisodes(seriesId: string, options: object): Promise<ItemList>;
    getItems(userId: string, query: object): Promise<ItemList>;
    getSimilarItems(itemId: string, options: object): Promise<ItemList>;
    getNextUpEpisodes(options: object): Promise<ItemList>;
    getSpecialFeatures(userId: string, itemId: string): Promise<DetailItem[]>;
    getAdditionalVideoParts(userId: string, itemId: string): Promise<ItemList>;
    getLiveTvPrograms(options: object): Promise<ItemList>;
    getLiveTvTimers(options: object): Promise<ItemList>;
    getLiveTvProgram(id: string, userId: string): Promise<DetailItem>;
    getLiveTvChannel(id: string, userId: string): Promise<DetailItem>;
    getScaledImageUrl(itemId: string, options: object): string;
    getUrl(path: string): string;
    getJSON(url: string): Promise<ItemList>;
    ajax(options: object): Promise<unknown>;
    subscribe(
        messages: string[],
        handler: (message: { Data?: unknown }) => void
    ): () => void;
}

/** The API client of the page. `serverId` selects the server, never the item. */
export function getDetailsApiClient(serverId?: string): LegacyApiClient {
    return (serverId
        ? ServerConnections.getApiClient(serverId)
        : ServerConnections.currentApiClient()) as unknown as LegacyApiClient;
}

function apiClientFor(item: DetailItem): LegacyApiClient {
    return ServerConnections.getApiClient(
        item.ServerId
    ) as unknown as LegacyApiClient;
}

/** Reads the item the address names. An address that names none is a failure like another. */
export function fetchPrimaryItem(
    client: LegacyApiClient,
    params: DetailsRouteParams
): Promise<DetailItem> {
    const userId = client.getCurrentUserId();

    switch (params.kind) {
        case 'id':
            return client.getItem(userId, params.value);
        case 'seriesTimerId':
            return client.getLiveTvSeriesTimer(params.value);
        case 'genre':
            return client.getGenre(params.value, userId);
        case 'musicgenre':
            return client.getMusicGenre(params.value, userId);
        case 'musicartist':
            return client.getArtist(params.value, userId);
        default:
            return Promise.reject(new InvalidDetailsRouteError());
    }
}

/** A `/details` address that names no item. */
export class InvalidDetailsRouteError extends Error {
    constructor() {
        super('Invalid request');
        this.name = 'InvalidDetailsRouteError';
    }
}

export function fetchCurrentUser(client: LegacyApiClient): Promise<DetailUser> {
    return client.getCurrentUser();
}

const CHILD_FIELDS =
    'ItemCounts,PrimaryImageAspectRatio,CanDelete,MediaSourceCount';

/** Seasons of a series, in server order. */
export function fetchSeasons(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getSeasons(item.Id as string, {
        userId: client.getCurrentUserId(),
        Fields: CHILD_FIELDS
    });
}

/** Episodes of a season, in server order. */
export function fetchSeasonEpisodes(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getEpisodes(item.SeriesId as string, {
        seasonId: item.Id,
        userId: client.getCurrentUserId(),
        Fields: `${CHILD_FIELDS},Overview`
    });
}

/** The sibling episodes of an episode — the More From Season strip. */
export function fetchSiblingEpisodes(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getEpisodes(item.SeriesId as string, {
        SeasonId: item.SeasonId,
        UserId: client.getCurrentUserId(),
        Fields: CHILD_FIELDS
    });
}

/** Generic folder children (`BoxSet`, `MusicAlbum`, items-by-name parents). */
export function fetchChildren(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    const query: Record<string, unknown> = {
        ParentId: item.Id,
        Fields: CHILD_FIELDS
    };

    if (item.Type === 'MusicAlbum') {
        query.SortBy = 'ParentIndexNumber,IndexNumber,SortName';
    } else if (item.Type === 'MusicArtist') {
        query.SortBy = 'PremiereDate,ProductionYear,SortName';
    } else if (item.Type !== 'BoxSet') {
        query.SortBy = 'SortName';
    }

    return client.getItems(client.getCurrentUserId(), query);
}

/** Items-by-name children: everything attributed to a person, genre, studio or artist. */
export function fetchItemsByName(
    item: DetailItem,
    user: DetailUser
): Promise<ItemList> {
    const client = apiClientFor(item);
    const query: Record<string, unknown> = {
        SortBy: 'SortName',
        SortOrder: 'Ascending',
        Recursive: true,
        Fields: CHILD_FIELDS,
        CollapseBoxSetItems: false
    };

    if (item.Type === 'MusicArtist') {
        query.ArtistIds = item.Id;
        query.SortBy = 'PremiereDate,ProductionYear,SortName';
    } else if (item.Type === 'MusicGenre') {
        query.GenreIds = item.Id;
    } else if (item.Type === 'Genre') {
        query.GenreIds = item.Id;
    } else if (item.Type === 'Studio') {
        query.StudioIds = item.Id;
    } else {
        query.PersonIds = item.Id;
    }

    return client.getItems(user.Id ?? client.getCurrentUserId(), query);
}

/** The items of a playlist, in its own order. */
export function fetchPlaylistItems(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getJSON(
        client.getUrl(
            `Playlists/${item.Id}/Items?UserId=${client.getCurrentUserId()}&Fields=${CHILD_FIELDS}`
        )
    );
}

export function fetchNextUp(
    item: DetailItem,
    user: DetailUser
): Promise<ItemList> {
    return apiClientFor(item).getNextUpEpisodes({
        SeriesId: item.Id,
        UserId: user.Id,
        Fields: 'MediaSourceCount'
    });
}

export function fetchSimilarItems(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    const options: Record<string, unknown> = {
        userId: client.getCurrentUserId(),
        limit: 12,
        fields: 'PrimaryImageAspectRatio,CanDelete'
    };

    const albumArtists = item.AlbumArtists as { Id?: string }[] | undefined;
    if (item.Type === 'MusicAlbum' && albumArtists?.length) {
        options.ExcludeArtistIds = albumArtists[0].Id;
    }

    return client.getSimilarItems(item.Id as string, options);
}

export function fetchSpecialFeatures(
    item: DetailItem,
    user: DetailUser
): Promise<DetailItem[]> {
    return apiClientFor(item).getSpecialFeatures(
        user.Id as string,
        item.Id as string
    );
}

export function fetchAdditionalParts(
    item: DetailItem,
    user: DetailUser
): Promise<ItemList> {
    return apiClientFor(item).getAdditionalVideoParts(
        user.Id as string,
        item.Id as string
    );
}

export function fetchMusicVideos(
    item: DetailItem,
    user: DetailUser
): Promise<ItemList> {
    return apiClientFor(item).getItems(user.Id as string, {
        SortBy: 'SortName',
        SortOrder: 'Ascending',
        IncludeItemTypes: 'MusicVideo',
        Recursive: true,
        Fields: 'PrimaryImageAspectRatio,CanDelete,MediaSourceCount',
        AlbumIds: item.Id
    });
}

export function fetchMoreFromArtist(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    const query: Record<string, unknown> = {
        IncludeItemTypes: 'MusicAlbum',
        Recursive: true,
        ExcludeItemIds: item.Id,
        SortBy: 'PremiereDate,ProductionYear,SortName',
        SortOrder: 'Descending'
    };

    if (item.Type === 'MusicArtist') {
        query.ContributingArtistIds = item.Id;
    } else {
        const albumArtists = (item.AlbumArtists ?? []) as { Id?: string }[];
        query.AlbumArtistIds = albumArtists.map((a) => a.Id).join(',');
    }

    return client.getItems(client.getCurrentUserId(), query);
}

export function fetchChannelGuide(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getLiveTvPrograms({
        ChannelIds: item.Id,
        UserId: client.getCurrentUserId(),
        HasAired: false,
        SortBy: 'StartDate',
        EnableTotalRecordCount: false,
        EnableImages: false,
        ImageTypeLimit: 0,
        EnableUserData: false
    });
}

export function fetchSeriesSchedule(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client.getLiveTvPrograms({
        UserId: client.getCurrentUserId(),
        ImageTypeLimit: 1,
        HasAired: false,
        SortBy: 'StartDate',
        EnableTotalRecordCount: false,
        Limit: 50,
        EnableUserData: false,
        Fields: 'ChannelInfo,ChannelImage',
        LibrarySeriesId: item.Id
    });
}

/**
 * The recordings a series timer scheduled. The filter of the endpoint is only a hint: an answer
 * that starts with another series timer is not about this one.
 */
export function fetchSeriesTimerSchedule(item: DetailItem): Promise<ItemList> {
    const client = apiClientFor(item);
    return client
        .getLiveTvTimers({
            UserId: client.getCurrentUserId(),
            ImageTypeLimit: 1,
            SortBy: 'StartDate',
            EnableTotalRecordCount: false,
            EnableUserData: false,
            SeriesTimerId: item.Id,
            Fields: 'ChannelInfo,ChannelImage'
        })
        .then((result) => {
            const items = result.Items ?? [];
            if (items.length && items[0].SeriesTimerId !== item.Id) {
                return { Items: [], TotalRecordCount: 0 };
            }
            return result;
        });
}

export function fetchLyrics(
    item: DetailItem
): Promise<{ Lyrics?: { Text?: string }[] }> {
    const client = apiClientFor(item);
    return client.ajax({
        url: client.getUrl(`Audio/${item.Id}/Lyrics`),
        type: 'GET',
        dataType: 'json'
    }) as Promise<{ Lyrics?: { Text?: string }[] }>;
}

/** The films a film belongs with, in order. */
export interface Saga {
    Name: string;
    Films: DetailItem[];
}

export async function fetchFilmSaga(item: DetailItem): Promise<Saga | null> {
    return (await fetchSaga(item, [
        ItemFields.PrimaryImageAspectRatio
    ])) as Saga | null;
}

/** The collections an item belongs to. */
export function fetchItemCollections(
    item: DetailItem,
    userId: string
): Promise<DetailItem[]> {
    const api = ServerConnections.getTesserafinApi(item.ServerId);
    if (!api) return Promise.resolve([]);

    return loadLibraryApi(api)
        .then((client) =>
            client.getItemCollections({
                itemId: item.Id as string,
                userId,
                fields: [ItemFields.PrimaryImageAspectRatio]
            })
        )
        .then((response) => (response.data?.Items ?? []) as DetailItem[]);
}

/** The address an item downloads from. */
export async function itemDownloadUrl(
    item: DetailItem
): Promise<string | null> {
    const api = ServerConnections.getTesserafinApi(item.ServerId);
    if (!api) return null;
    return getItemDownloadUrl(api, { itemId: item.Id as string });
}

/** The channel a programme airs on, which is what plays when the programme does. */
export function fetchProgramChannel(item: DetailItem): Promise<DetailItem> {
    const client = apiClientFor(item);
    return client.getLiveTvChannel(
        item.ChannelId as string,
        client.getCurrentUserId()
    );
}

/** The address of an image at a given size. Makes no request. */
export function scaledImageUrl(
    item: DetailItem,
    options: Record<string, unknown>
): string {
    return apiClientFor(item).getScaledImageUrl(item.Id as string, options);
}

/** Listens to `UserDataChanged`, and returns what stops listening. */
export function subscribeToUserData(
    client: LegacyApiClient,
    handler: (message: { Data?: unknown }) => void
): () => void {
    return client.subscribe([ServerMessageType.UserDataChanged], handler);
}
