import {
    keepPreviousData,
    useQuery,
    useQueryClient
} from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import type {
    BaseItemDto,
    CollectionType,
    LibraryApiGetItemsRequest,
    TesserafinApi
} from 'lib/tesserafin-sdk';
import {
    BaseItemKind,
    getArtistApi,
    getLibraryApi,
    getPersonApi,
    getStudioApi,
    ItemFields,
    ItemSortBy,
    MediaType,
    PersonKind
} from 'lib/tesserafin-sdk';

import { LIVETV_CARD_OPTIONS } from '../constants/liveTvCardOptions';
import type { SearchCardOptions, Section } from '../types';
import {
    addSection,
    getCardOptionsFromType,
    getItemTypesFromCollectionType,
    getTitleFromType,
    isLivetv,
    isMovies,
    isMusic,
    isTVShows,
    sortSections
} from '../utils/search';

export interface SearchScope {
    parentId?: string;
    collectionType?: CollectionType;
}

interface Search extends SearchScope {
    api: TesserafinApi;
    userId: string;
    term: string;
    missingEpisodes: boolean;
    signal: AbortSignal;
}

const OPTIONS = {
    limit: 100,
    fields: [
        ItemFields.PrimaryImageAspectRatio,
        ItemFields.CanDelete,
        ItemFields.MediaSourceCount
    ],
    enableTotalRecordCount: false,
    imageTypeLimit: 1
};

type Items = { data: { Items?: BaseItemDto[] | null } };

const itemsOf = ({ data }: Items) => data.Items ?? [];

/** One kind the server could not search is missing; the others are still shown. */
const orNothing = (request: Promise<Items>) =>
    request.then(itemsOf).catch((): BaseItemDto[] => []);

const PROGRAMS: [string, LibraryApiGetItemsRequest, SearchCardOptions?][] = [
    ['Movies', { isMovie: true }, { shape: 'portrait' }],
    [
        'Episodes',
        {
            isMovie: false,
            isSeries: true,
            isSports: false,
            isKids: false,
            isNews: false
        }
    ],
    ['Sports', { isSports: true }],
    ['Kids', { isKids: true }],
    ['News', { isNews: true }],
    [
        'Programs',
        {
            isMovie: false,
            isSeries: false,
            isSports: false,
            isKids: false,
            isNews: false
        }
    ]
];

/** Everything on the television that answers to the term, by kind of programme. */
const searchLiveTv = async ({ api, userId, term, signal }: Search) => {
    const find = (params: LibraryApiGetItemsRequest) =>
        getLibraryApi(api)
            .getItems(
                {
                    ...OPTIONS,
                    userId,
                    recursive: true,
                    searchTerm: term,
                    ...params
                },
                { signal }
            )
            .then(itemsOf);
    const [channels, ...programs] = await Promise.all([
        find({ includeItemTypes: [BaseItemKind.TvChannel] }),
        ...PROGRAMS.map(([, params]) =>
            find({ includeItemTypes: [BaseItemKind.LiveTvProgram], ...params })
        )
    ]);
    const sections: Section[] = [];
    PROGRAMS.forEach(([title, , options], index) => {
        addSection(sections, title, programs[index], {
            ...LIVETV_CARD_OPTIONS,
            ...options
        });
    });
    addSection(sections, 'Channels', channels);
    return sections;
};

/** Everything in the libraries that answers to the term, all asked for at once. */
const searchLibraries = async (search: Search) => {
    const { api, userId, parentId, collectionType, term, signal } = search;
    const wanted = { ...OPTIONS, userId, searchTerm: term };
    const types = getItemTypesFromCollectionType(collectionType);
    const everywhere = !collectionType;
    const filmed =
        everywhere || isMovies(collectionType) || isTVShows(collectionType);
    const nothing = Promise.resolve<BaseItemDto[]>([]);

    const [items, artists, people, studios, videos, programs] =
        await Promise.all([
            getLibraryApi(api)
                .getItems(
                    {
                        ...wanted,
                        parentId,
                        recursive: true,
                        includeItemTypes: types,
                        isMissing:
                            types.includes(BaseItemKind.Episode) &&
                            !search.missingEpisodes
                                ? false
                                : undefined,
                        limit: 800
                    },
                    { signal }
                )
                .then(itemsOf),
            everywhere || isMusic(collectionType)
                ? orNothing(
                      getArtistApi(api).getArtists(
                          { ...wanted, parentId },
                          { signal }
                      )
                  )
                : nothing,
            filmed
                ? orNothing(
                      getPersonApi(api).getPersons(
                          {
                              ...wanted,
                              // They are among the artists.
                              excludePersonTypes: [
                                  PersonKind.Artist,
                                  PersonKind.AlbumArtist
                              ]
                          },
                          { signal }
                      )
                  )
                : nothing,
            filmed
                ? orNothing(
                      getStudioApi(api).getStudios(
                          { ...wanted, parentId },
                          { signal }
                      )
                  )
                : nothing,
            everywhere
                ? orNothing(
                      getLibraryApi(api).getItems(
                          {
                              ...wanted,
                              parentId,
                              recursive: true,
                              mediaTypes: [MediaType.Video],
                              excludeItemTypes: [
                                  BaseItemKind.Movie,
                                  BaseItemKind.Episode,
                                  BaseItemKind.TvChannel
                              ]
                          },
                          { signal }
                      )
                  )
                : nothing,
            everywhere
                ? orNothing(
                      getLibraryApi(api).getItems(
                          {
                              ...wanted,
                              parentId,
                              recursive: true,
                              includeItemTypes: [BaseItemKind.LiveTvProgram]
                          },
                          { signal }
                      )
                  )
                : nothing
        ]);

    const sections: Section[] = [];
    addSection(sections, 'Artists', artists, { coverImage: true });
    addSection(sections, 'Programs', programs, LIVETV_CARD_OPTIONS);
    addSection(sections, 'People', people, { coverImage: true });
    addSection(sections, 'Studios', studios, { shape: 'square' });
    addSection(sections, 'HeaderVideos', videos, { showParentTitle: true });
    for (const type of types) {
        addSection(
            sections,
            getTitleFromType(type),
            items.filter((item) => item.Type === type),
            getCardOptionsFromType(type)
        );
    }
    return sections;
};

/**
 * A few works to begin with: the favourites, then any. Asked for again, as when one of them has been
 * watched, they are the same ones in the same order.
 */
const suggest = async (
    { api, userId, parentId, signal }: Search,
    shown: Section[] | undefined
) => {
    const ids = shown?.[0]?.items.flatMap((item) => item.Id ?? []);
    const { data } = await getLibraryApi(api).getItems(
        {
            ...OPTIONS,
            userId,
            ...(ids?.length
                ? { ids }
                : {
                      parentId,
                      recursive: true,
                      sortBy: [ItemSortBy.IsFavoriteOrLiked, ItemSortBy.Random],
                      includeItemTypes: [
                          BaseItemKind.Movie,
                          BaseItemKind.Series,
                          BaseItemKind.MusicArtist
                      ],
                      limit: 24
                  })
        },
        { signal }
    );
    const items = data.Items ?? [];
    if (ids?.length) {
        items.sort((a, b) => ids.indexOf(a.Id!) - ids.indexOf(b.Id!));
    }
    const sections: Section[] = [];
    addSection(sections, 'Suggestions', items, {
        coverImage: true,
        showYear: true
    });
    return sections;
};

/**
 * What answers to the term, by kind; without a term, suggestions. What was shown stays until the
 * answer is here (`isPlaceholderData`), so that the page never goes blank between two letters.
 */
export const useSearch = (
    { parentId, collectionType }: SearchScope,
    term: string
) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const userId = user?.Id;
    const queryKey = ['Search', userId, collectionType, parentId, term];

    return useQuery({
        queryKey,
        queryFn: async ({ signal }) => {
            const search: Search = {
                api: api!,
                userId: userId!,
                parentId,
                collectionType,
                term,
                missingEpisodes: !!user?.Configuration?.DisplayMissingEpisodes,
                signal
            };
            if (!term)
                return suggest(search, queryClient.getQueryData(queryKey));
            return sortSections(
                collectionType && isLivetv(collectionType)
                    ? await searchLiveTv(search)
                    : await searchLibraries(search)
            );
        },
        placeholderData: keepPreviousData,
        enabled: !!api && !!userId
    });
};
