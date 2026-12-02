import { loadLibraryApi } from 'lib/tesserafin-sdk/httpApis';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import { queryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { useApi } from './useApi';
import type { ItemDto } from 'types/base/models/item-dto';

const fetchItem = async (
    api: TesserafinApi,
    itemId: string,
    userId: string,
    options?: AxiosRequestConfig
) => {
    const libraryApi = await loadLibraryApi(api);
    const response = await libraryApi.getItem({ userId, itemId }, options);
    return response.data as ItemDto;
};

export const getItemQuery = (
    api: TesserafinApi | undefined,
    itemId?: string,
    userId?: string
) =>
    queryOptions({
        queryKey: ['User', userId, 'Items', itemId],
        queryFn: ({ signal }) => fetchItem(api!, itemId!, userId!, { signal }),
        enabled: !!api && !!userId && !!itemId
    });

export const useItem = (itemId?: string) => {
    const apiContext = useApi();
    const { reefinApi: api, user } = apiContext;
    return useQuery(getItemQuery(api, itemId, user?.Id));
};
