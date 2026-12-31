import { queryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { useApi } from 'hooks/useApi';
import {
    type BaseItemKind,
    ItemFields,
    ItemFilter,
    ItemSortBy,
    type LibraryApiGetItemsRequest,
    type TesserafinApi,
    getLibraryApi
} from 'lib/tesserafin-sdk';

const FAVORITE_ITEMS_LIMIT = 20;

export const fetchFavoriteItems = async (
    api: TesserafinApi,
    params: LibraryApiGetItemsRequest,
    options?: AxiosRequestConfig
) => {
    const response = await getLibraryApi(api).getItems(params, options);
    return response.data;
};

/** Query options for fetching the current user's favorite items on the home page. */
export const getFavoriteItemsQuery = (
    api?: TesserafinApi,
    params: LibraryApiGetItemsRequest = {}
) =>
    queryOptions({
        queryKey: ['Home', params.userId, 'FavoriteItems', params],
        queryFn: ({ signal }) => fetchFavoriteItems(api!, params, { signal }),
        enabled: !!api
    });

/** Hook for fetching the current user's favorite items on the home page. */
export const useFavoriteItems = (includeItemTypes?: BaseItemKind[]) => {
    const { api, user } = useApi();
    return useQuery(
        getFavoriteItemsQuery(api, {
            userId: user?.Id,
            filters: [ItemFilter.IsFavorite],
            recursive: true,
            includeItemTypes,
            fields: [ItemFields.ChildCount, ItemFields.RecursiveItemCount],
            limit: FAVORITE_ITEMS_LIMIT,
            sortBy: [ItemSortBy.SortName]
        })
    );
};
