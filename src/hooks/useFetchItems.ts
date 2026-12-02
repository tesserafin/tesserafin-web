import {
    loadArtistApi,
    loadFilterApi,
    loadGenreApi,
    loadLibraryApi,
    loadLiveTvApi,
    loadPersonApi,
    loadPlaylistApi,
    loadShowApi,
    loadStudioApi,
    loadUserDataApi
} from 'lib/tesserafin-sdk/httpApis';
import type { AxiosRequestConfig } from 'axios';
import type { LibraryApiGetItemsRequest } from 'lib/tesserafin-sdk/generated/api/library-api';
import type { PlaylistApiMoveItemRequest } from 'lib/tesserafin-sdk/generated/api/playlist-api';
import type { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import { ImageType } from 'lib/tesserafin-sdk/generated/models/image-type';
import { ItemFields } from 'lib/tesserafin-sdk/generated/models/item-fields';
import { ItemFilter } from 'lib/tesserafin-sdk/generated/models/item-filter';
import { PersonKind } from 'lib/tesserafin-sdk/generated/models/person-kind';
import { ItemSortBy } from 'lib/tesserafin-sdk/generated/models/item-sort-by';
import { SortOrder } from 'lib/tesserafin-sdk/generated/models/sort-order';
import { useMutation, useQuery } from '@tanstack/react-query';
import datetime from 'scripts/datetime';
import globalize from 'lib/globalize';

import { type TesserafinApiContext, useApi } from './useApi';
import {
    getAlphaPickerQuery,
    getFieldsQuery,
    getFiltersQuery,
    getLimitQuery
} from 'utils/items';
import { getProgramSections, getSuggestionSections } from 'utils/sections';

import type { LibraryViewSettings, ParentId } from 'types/library';
import {
    type Section,
    type SectionType,
    SectionApiMethod
} from 'types/sections';
import { LibraryTab } from 'types/libraryTab';
import { ItemKind } from 'types/base/models/item-kind';
import type { ItemDtoQueryResult } from 'types/base/models/item-dto-query-result';
import type { ItemDto } from 'types/base/models/item-dto';

const fetchGetItems = async (
    currentApi: TesserafinApiContext,
    parametersOptions: LibraryApiGetItemsRequest,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const libraryApi = await loadLibraryApi(api);
        const response = await libraryApi.getItems(
            {
                userId: user.Id,
                ...parametersOptions
            },
            {
                signal: options?.signal
            }
        );
        return response.data as ItemDtoQueryResult;
    }
};

export const useGetItems = (parametersOptions: LibraryApiGetItemsRequest) => {
    const currentApi = useApi();
    const isRandom = Boolean(
        parametersOptions.sortBy?.includes(ItemSortBy.Random)
    );

    return useQuery({
        queryKey: [
            'Items',
            {
                ...parametersOptions
            }
        ],
        queryFn: ({ signal }) =>
            fetchGetItems(currentApi, parametersOptions, { signal }),
        gcTime: isRandom ? Infinity : undefined,
        refetchOnMount: isRandom ? false : undefined,
        refetchOnWindowFocus: isRandom ? false : undefined,
        enabled: !!currentApi.reefinApi && !!currentApi.user?.Id
    });
};

const fetchGetGenres = async (
    currentApi: TesserafinApiContext,
    itemType: BaseItemKind[],
    parentId: ParentId,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const genreApi = await loadGenreApi(api);
        const response = await genreApi.getGenres(
            {
                userId: user.Id,
                sortBy: [ItemSortBy.SortName],
                sortOrder: [SortOrder.Ascending],
                includeItemTypes: itemType,
                enableTotalRecordCount: false,
                parentId: parentId ?? undefined
            },
            {
                signal: options?.signal
            }
        );
        return response.data as ItemDtoQueryResult;
    }
};

export const useGetGenres = (itemType: BaseItemKind[], parentId: ParentId) => {
    const currentApi = useApi();
    return useQuery({
        queryKey: ['Genres', parentId],
        queryFn: ({ signal }) =>
            fetchGetGenres(currentApi, itemType, parentId, { signal }),
        enabled: !!currentApi.reefinApi && !!currentApi.user?.Id && !!parentId
    });
};

const fetchGetStudios = async (
    currentApi: TesserafinApiContext,
    parentId: ParentId,
    itemType: BaseItemKind[],
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const studioApi = await loadStudioApi(api);
        const response = await studioApi.getStudios(
            {
                userId: user.Id,
                includeItemTypes: itemType,
                fields: [
                    ItemFields.DateCreated,
                    ItemFields.PrimaryImageAspectRatio
                ],
                enableImageTypes: [ImageType.Thumb],
                parentId: parentId ?? undefined,
                enableTotalRecordCount: false
            },
            {
                signal: options?.signal
            }
        );
        return response.data.Items;
    }
};

export const useGetStudios = (parentId: ParentId, itemType: BaseItemKind[]) => {
    const currentApi = useApi();
    const isLivetv = parentId === 'livetv';
    return useQuery({
        queryKey: ['Studios', parentId, itemType],
        queryFn: ({ signal }) =>
            fetchGetStudios(currentApi, parentId, itemType, { signal }),
        enabled:
            !!currentApi.reefinApi &&
            !!currentApi.user?.Id &&
            !!parentId &&
            !isLivetv
    });
};

const fetchGetQueryFiltersLegacy = async (
    currentApi: TesserafinApiContext,
    parentId: ParentId,
    itemType: BaseItemKind[],
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const filterApi = await loadFilterApi(api);
        const response = await filterApi.getQueryFiltersLegacy(
            {
                userId: user.Id,
                parentId: parentId ?? undefined,
                includeItemTypes: itemType
            },
            {
                signal: options?.signal
            }
        );
        return response.data;
    }
};

export const useGetQueryFiltersLegacy = (
    parentId: ParentId,
    itemType: BaseItemKind[]
) => {
    const currentApi = useApi();
    const isLivetv = parentId === 'livetv';
    return useQuery({
        queryKey: ['QueryFiltersLegacy', parentId, itemType],
        queryFn: ({ signal }) =>
            fetchGetQueryFiltersLegacy(currentApi, parentId, itemType, {
                signal
            }),
        enabled:
            !!currentApi.reefinApi &&
            !!currentApi.user?.Id &&
            !!parentId &&
            !isLivetv
    });
};

const fetchGetItemsViewByType = async (
    currentApi: TesserafinApiContext,
    viewType: LibraryTab,
    parentId: ParentId,
    itemType: BaseItemKind[],
    libraryViewSettings: LibraryViewSettings,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const isFavorite =
            libraryViewSettings.Filters?.Status?.includes(
                ItemFilter.IsFavorite
            ) || undefined;
        let response;
        switch (viewType) {
            case LibraryTab.AlbumArtists: {
                const artistApi = await loadArtistApi(api);
                response = await artistApi.getAlbumArtists(
                    {
                        userId: user.Id,
                        parentId: parentId ?? undefined,
                        enableImageTypes: [
                            libraryViewSettings.ImageType,
                            ImageType.Backdrop
                        ],
                        ...getFieldsQuery(viewType, libraryViewSettings),
                        ...getFiltersQuery(viewType, libraryViewSettings),
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        sortBy: [libraryViewSettings.SortBy],
                        sortOrder: [libraryViewSettings.SortOrder],
                        includeItemTypes: itemType,
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.Artists: {
                const artistApi = await loadArtistApi(api);
                response = await artistApi.getArtists(
                    {
                        userId: user.Id,
                        parentId: parentId ?? undefined,
                        enableImageTypes: [
                            libraryViewSettings.ImageType,
                            ImageType.Backdrop
                        ],
                        ...getFieldsQuery(viewType, libraryViewSettings),
                        ...getFiltersQuery(viewType, libraryViewSettings),
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        sortBy: [libraryViewSettings.SortBy],
                        sortOrder: [libraryViewSettings.SortOrder],
                        includeItemTypes: itemType,
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.Authors: {
                const personApi = await loadPersonApi(api);
                response = await personApi.getPersons(
                    {
                        userId: user.Id,
                        parentId: parentId ?? undefined,
                        enableImageTypes: [
                            libraryViewSettings.ImageType,
                            ImageType.Backdrop
                        ],
                        fields: [ItemFields.PrimaryImageAspectRatio],
                        filters: libraryViewSettings?.Filters?.Status,
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        personTypes: [PersonKind.Author],
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.Studios: {
                const studioApi = await loadStudioApi(api);
                response = await studioApi.getStudios(
                    {
                        userId: user.Id,
                        parentId: parentId ?? undefined,
                        ...getFieldsQuery(viewType, libraryViewSettings),
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        includeItemTypes: itemType,
                        isFavorite,
                        enableImageTypes: [ImageType.Thumb],
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.Channels: {
                const liveTvApi = await loadLiveTvApi(api);
                response = await liveTvApi.getLiveTvChannels(
                    {
                        userId: user.Id,
                        fields: [ItemFields.PrimaryImageAspectRatio],
                        startIndex: libraryViewSettings.StartIndex,
                        isFavorite,
                        enableImageTypes: [ImageType.Primary]
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.Folders: {
                const libraryApi = await loadLibraryApi(api);
                response = await libraryApi.getItems(
                    {
                        userId: user.Id,
                        recursive: false,
                        imageTypeLimit: 1,
                        parentId: parentId ?? undefined,
                        enableImageTypes: [
                            libraryViewSettings.ImageType,
                            ImageType.Backdrop
                        ],
                        ...getFieldsQuery(viewType, libraryViewSettings),
                        ...getFiltersQuery(viewType, libraryViewSettings),
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        sortBy:
                            libraryViewSettings.SortBy === ItemSortBy.IsFolder
                                ? [ItemSortBy.IsFolder, ItemSortBy.SortName]
                                : [libraryViewSettings.SortBy],
                        sortOrder: [libraryViewSettings.SortOrder],
                        includeItemTypes: itemType,
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            case LibraryTab.SeriesTimers: {
                const liveTvApi = await loadLiveTvApi(api);
                response = await liveTvApi.getSeriesTimers(
                    {
                        sortBy: 'SortName',
                        sortOrder: SortOrder.Ascending
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
            default: {
                const libraryApi = await loadLibraryApi(api);
                response = await libraryApi.getItems(
                    {
                        userId: user.Id,
                        recursive: true,
                        imageTypeLimit: 1,
                        parentId: parentId ?? undefined,
                        enableImageTypes: [
                            libraryViewSettings.ImageType,
                            ImageType.Backdrop
                        ],
                        ...getFieldsQuery(viewType, libraryViewSettings),
                        ...getFiltersQuery(viewType, libraryViewSettings),
                        ...getLimitQuery(),
                        ...getAlphaPickerQuery(libraryViewSettings),
                        isFavorite:
                            viewType === LibraryTab.Favorites
                                ? true
                                : undefined,
                        sortBy: [libraryViewSettings.SortBy],
                        sortOrder: [libraryViewSettings.SortOrder],
                        includeItemTypes: itemType,
                        startIndex: libraryViewSettings.StartIndex
                    },
                    {
                        signal: options?.signal
                    }
                );
                break;
            }
        }
        return response.data as ItemDtoQueryResult;
    }
};

export const useGetItemsViewByType = (
    viewType: LibraryTab | undefined,
    parentId: ParentId,
    itemType: BaseItemKind[] = [],
    libraryViewSettings: LibraryViewSettings
) => {
    const currentApi = useApi();
    return useQuery({
        queryKey: [
            'User',
            currentApi.user?.Id,
            'Items',
            parentId,
            'ViewByType',
            viewType,
            {
                itemType,
                libraryViewSettings
            }
        ],
        queryFn: ({ signal }) =>
            fetchGetItemsViewByType(
                currentApi,
                viewType!,
                parentId,
                itemType,
                libraryViewSettings!,
                { signal }
            ),
        refetchOnWindowFocus: false,
        enabled:
            !!currentApi.reefinApi &&
            !!currentApi.user?.Id &&
            viewType &&
            [
                LibraryTab.Movies,
                LibraryTab.Favorites,
                LibraryTab.Collections,
                LibraryTab.Series,
                LibraryTab.Episodes,
                LibraryTab.Studios,
                LibraryTab.Albums,
                LibraryTab.AlbumArtists,
                LibraryTab.Artists,
                LibraryTab.Authors,
                LibraryTab.Playlists,
                LibraryTab.Songs,
                LibraryTab.Books,
                LibraryTab.PhotoAlbums,
                LibraryTab.Photos,
                LibraryTab.Videos,
                LibraryTab.Channels,
                LibraryTab.SeriesTimers,
                LibraryTab.MusicVideos,
                LibraryTab.Folders,
                LibraryTab.Mixed
            ].includes(viewType)
    });
};

const fetchPlaylistsMoveItem = async (
    currentApi: TesserafinApiContext,
    requestParameters: PlaylistApiMoveItemRequest
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const playlistApi = await loadPlaylistApi(api);
        const response = await playlistApi.moveItem({
            ...requestParameters
        });
        return response.data;
    }
};

export const usePlaylistsMoveItemMutation = () => {
    const currentApi = useApi();
    return useMutation({
        mutationFn: (requestParameters: PlaylistApiMoveItemRequest) =>
            fetchPlaylistsMoveItem(currentApi, requestParameters)
    });
};

type GroupsUpcomingEpisodes = {
    name: string;
    items: ItemDto[];
};

function groupsUpcomingEpisodes(items: ItemDto[]) {
    const groups: GroupsUpcomingEpisodes[] = [];
    let currentGroupName = '';
    let currentGroup: ItemDto[] = [];

    for (const item of items) {
        let dateText = '';

        if (item.PremiereDate) {
            try {
                const premiereDate = datetime.parseISO8601Date(
                    item.PremiereDate,
                    true
                );
                dateText = datetime.isRelativeDay(premiereDate, -1)
                    ? globalize.translate('Yesterday')
                    : datetime.toLocaleDateString(premiereDate, {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric'
                      });
            } catch {
                console.error('error parsing timestamp for upcoming tv shows');
            }
        }

        if (dateText != currentGroupName) {
            if (currentGroup.length) {
                groups.push({
                    name: currentGroupName,
                    items: currentGroup
                });
            }

            currentGroupName = dateText;
            currentGroup = [item];
        } else {
            currentGroup.push(item);
        }
    }
    return groups;
}

const fetchGetGroupsUpcomingEpisodes = async (
    currentApi: TesserafinApiContext,
    parentId: ParentId,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const showApi = await loadShowApi(api);
        const response = await showApi.getUpcomingEpisodes(
            {
                userId: user.Id,
                limit: 25,
                fields: [ItemFields.AirTime],
                parentId: parentId ?? undefined,
                imageTypeLimit: 1,
                enableImageTypes: [
                    ImageType.Primary,
                    ImageType.Backdrop,
                    ImageType.Thumb
                ]
            },
            {
                signal: options?.signal
            }
        );
        const items = (response.data.Items as ItemDto[]) || [];

        return groupsUpcomingEpisodes(items);
    }
};

export const useGetGroupsUpcomingEpisodes = (parentId: ParentId) => {
    const currentApi = useApi();
    return useQuery({
        queryKey: ['GroupsUpcomingEpisodes', parentId],
        queryFn: ({ signal }) =>
            fetchGetGroupsUpcomingEpisodes(currentApi, parentId, { signal }),
        enabled: !!currentApi.reefinApi && !!currentApi.user?.Id && !!parentId
    });
};

interface ToggleFavoriteMutationProp {
    itemId: string;
    isFavorite: boolean;
}

const fetchUpdateFavoriteStatus = async (
    currentApi: TesserafinApiContext,
    itemId: string,
    isFavorite: boolean
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const userDataApi = await loadUserDataApi(api);
        if (isFavorite) {
            const response = await userDataApi.unmarkFavoriteItem({
                userId: user.Id,
                itemId: itemId
            });
            return response.data.IsFavorite;
        } else {
            const response = await userDataApi.markFavoriteItem({
                userId: user.Id,
                itemId: itemId
            });
            return response.data.IsFavorite;
        }
    }
};

export const useToggleFavoriteMutation = () => {
    const currentApi = useApi();
    return useMutation({
        mutationFn: ({ itemId, isFavorite }: ToggleFavoriteMutationProp) =>
            fetchUpdateFavoriteStatus(currentApi, itemId, isFavorite)
    });
};

interface TogglePlayedMutationProp {
    itemId: string;
    isPlayed: boolean;
}

const fetchUpdatePlayedState = async (
    currentApi: TesserafinApiContext,
    itemId: string,
    isPlayed: boolean
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        const userDataApi = await loadUserDataApi(api);
        if (isPlayed) {
            const response = await userDataApi.markUnplayedItem({
                userId: user.Id,
                itemId: itemId
            });
            return response.data.Played;
        } else {
            const response = await userDataApi.markPlayedItem({
                userId: user.Id,
                itemId: itemId
            });
            return response.data.Played;
        }
    }
};

export const useTogglePlayedMutation = () => {
    const currentApi = useApi();
    return useMutation({
        mutationFn: ({ itemId, isPlayed }: TogglePlayedMutationProp) =>
            fetchUpdatePlayedState(currentApi, itemId, isPlayed)
    });
};

export type GroupsTimers = {
    name: string;
    timerInfo: ItemDto[];
};

function groupsTimers(timers: ItemDto[], indexByDate?: boolean) {
    const items = timers.map(function (t) {
        t.Type = ItemKind.Timer;
        return t;
    });
    const groups: GroupsTimers[] = [];
    let currentGroupName = '';
    let currentGroup: ItemDto[] = [];

    for (const item of items) {
        let dateText = '';

        if (indexByDate !== false && item.StartDate) {
            try {
                const premiereDate = datetime.parseISO8601Date(
                    item.StartDate,
                    true
                );
                dateText = datetime.toLocaleDateString(premiereDate, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric'
                });
            } catch (err) {
                console.error(
                    'error parsing premiereDate:' +
                        item.StartDate +
                        '; error: ' +
                        err
                );
            }
        }

        if (dateText != currentGroupName) {
            if (currentGroup.length) {
                groups.push({
                    name: currentGroupName,
                    timerInfo: currentGroup
                });
            }

            currentGroupName = dateText;
            currentGroup = [item];
        } else {
            currentGroup.push(item);
        }
    }

    if (currentGroup.length) {
        groups.push({
            name: currentGroupName,
            timerInfo: currentGroup
        });
    }
    return groups;
}

const fetchGetTimers = async (
    currentApi: TesserafinApiContext,
    indexByDate?: boolean,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api } = currentApi;
    if (api) {
        const liveTvApi = await loadLiveTvApi(api);
        const response = await liveTvApi.getTimers(
            {
                isActive: false,
                isScheduled: true
            },
            {
                signal: options?.signal
            }
        );

        const timers = (response.data.Items as ItemDto[]) || [];

        return groupsTimers(timers, indexByDate);
    }
};

export const useGetTimers = (
    isUpcomingRecordingsEnabled: boolean,
    indexByDate?: boolean
) => {
    const currentApi = useApi();
    return useQuery({
        queryKey: ['Timers', { isUpcomingRecordingsEnabled, indexByDate }],
        queryFn: ({ signal }) =>
            fetchGetTimers(currentApi, indexByDate, { signal }),
        enabled:
            !!currentApi.reefinApi &&
            !!currentApi.user?.Id &&
            isUpcomingRecordingsEnabled
    });
};

const fetchGetSectionItems = async (
    currentApi: TesserafinApiContext,
    parentId: ParentId,
    section: Section,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api, user } = currentApi;
    if (api && user?.Id) {
        let response;
        switch (section.apiMethod) {
            case SectionApiMethod.RecommendedPrograms: {
                const liveTvApi = await loadLiveTvApi(api);
                response = (
                    await liveTvApi.getRecommendedPrograms(
                        {
                            userId: user.Id,
                            limit: 12,
                            imageTypeLimit: 1,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb,
                                ImageType.Backdrop
                            ],
                            enableTotalRecordCount: false,
                            fields: [
                                ItemFields.ChannelInfo,
                                ItemFields.PrimaryImageAspectRatio,
                                ItemFields.MediaSourceCount
                            ],
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.LiveTvPrograms: {
                const liveTvApi = await loadLiveTvApi(api);
                response = (
                    await liveTvApi.getLiveTvPrograms(
                        {
                            userId: user.Id,
                            limit: 12,
                            imageTypeLimit: 1,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb,
                                ImageType.Backdrop
                            ],
                            enableTotalRecordCount: false,
                            fields: [
                                ItemFields.ChannelInfo,
                                ItemFields.PrimaryImageAspectRatio
                            ],
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.Recordings: {
                const liveTvApi = await loadLiveTvApi(api);
                response = (
                    await liveTvApi.getRecordings(
                        {
                            userId: user.Id,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb,
                                ImageType.Backdrop
                            ],
                            enableTotalRecordCount: false,
                            fields: [
                                ItemFields.CanDelete,
                                ItemFields.PrimaryImageAspectRatio
                            ],
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.RecordingFolders: {
                const liveTvApi = await loadLiveTvApi(api);
                response = (
                    await liveTvApi.getRecordingFolders(
                        {
                            userId: user.Id
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.NextUp: {
                const showApi = await loadShowApi(api);
                response = (
                    await showApi.getNextUp(
                        {
                            userId: user.Id,
                            limit: 25,
                            fields: [
                                ItemFields.PrimaryImageAspectRatio,
                                ItemFields.MediaSourceCount
                            ],
                            parentId: parentId ?? undefined,
                            imageTypeLimit: 1,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb,
                                ImageType.Backdrop
                            ],
                            enableTotalRecordCount: false,
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.ResumeItems: {
                const libraryApi = await loadLibraryApi(api);
                response = (
                    await libraryApi.getResumeItems(
                        {
                            userId: user.Id,
                            parentId: parentId ?? undefined,
                            fields: [
                                ItemFields.PrimaryImageAspectRatio,
                                ItemFields.MediaSourceCount
                            ],
                            imageTypeLimit: 1,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb,
                                ImageType.Backdrop
                            ],
                            enableTotalRecordCount: false,
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
            case SectionApiMethod.LatestMedia: {
                const libraryApi = await loadLibraryApi(api);
                response = (
                    await libraryApi.getLatestMedia(
                        {
                            userId: user.Id,
                            fields: [
                                ItemFields.PrimaryImageAspectRatio,
                                ItemFields.MediaSourceCount
                            ],
                            parentId: parentId ?? undefined,
                            imageTypeLimit: 1,
                            enableImageTypes: [
                                ImageType.Primary,
                                ImageType.Thumb
                            ],
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data;
                break;
            }
            default: {
                const libraryApi = await loadLibraryApi(api);
                response = (
                    await libraryApi.getItems(
                        {
                            userId: user.Id,
                            parentId: parentId ?? undefined,
                            recursive: true,
                            limit: 25,
                            enableTotalRecordCount: false,
                            ...section.parametersOptions
                        },
                        {
                            signal: options?.signal
                        }
                    )
                ).data.Items;
                break;
            }
        }
        return (response as ItemDto[]) || [];
    }
};

type SectionWithItems = {
    section: Section;
    items: ItemDto[];
};

const getSectionsWithItems = async (
    currentApi: TesserafinApiContext,
    parentId: ParentId,
    sections: Section[],
    sectionType?: SectionType[],
    options?: AxiosRequestConfig
) => {
    if (sectionType) {
        sections = sections.filter((section) =>
            sectionType.includes(section.type)
        );
    }

    const updatedSectionWithItems: SectionWithItems[] = [];

    for (const section of sections) {
        const items = await fetchGetSectionItems(
            currentApi,
            parentId,
            section,
            options
        );

        if (items && items.length > 0) {
            updatedSectionWithItems.push({
                section,
                items
            });
        }
    }

    return updatedSectionWithItems;
};

export const useGetSuggestionSectionsWithItems = (
    parentId: ParentId,
    suggestionSectionType: SectionType[]
) => {
    const currentApi = useApi();
    const sections = getSuggestionSections();
    return useQuery({
        queryKey: [
            'SuggestionSectionWithItems',
            parentId,
            { suggestionSectionType }
        ],
        queryFn: ({ signal }) =>
            getSectionsWithItems(
                currentApi,
                parentId,
                sections,
                suggestionSectionType,
                { signal }
            ),
        enabled: !!currentApi.reefinApi && !!currentApi.user?.Id && !!parentId
    });
};

export const useGetProgramsSectionsWithItems = (
    parentId: ParentId,
    programSectionType: SectionType[]
) => {
    const currentApi = useApi();
    const sections = getProgramSections();
    return useQuery({
        queryKey: ['ProgramSectionWithItems', { programSectionType }],
        queryFn: ({ signal }) =>
            getSectionsWithItems(
                currentApi,
                parentId,
                sections,
                programSectionType,
                { signal }
            ),
        enabled: !!currentApi.reefinApi && !!currentApi.user?.Id
    });
};
