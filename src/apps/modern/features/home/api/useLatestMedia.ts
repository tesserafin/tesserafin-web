import { queryOptions, useQueries } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { useApi } from 'hooks/useApi';
import { getLibraryApi } from 'lib/tesserafin-sdk';
import type {
    BaseItemDto,
    LibraryApiGetLatestMediaRequest,
    TesserafinApi
} from 'lib/tesserafin-sdk';

const LATEST_MEDIA_LIMIT = 16;

export const fetchLatestMedia = async (
    api: TesserafinApi,
    params: LibraryApiGetLatestMediaRequest,
    options?: AxiosRequestConfig
) => {
    const response = await getLibraryApi(api).getLatestMedia(params, options);
    return response.data;
};

/** Query options for fetching a single library view's "ajouts récents" on the home page. */
export const getLatestMediaQuery = (
    api?: TesserafinApi,
    params: LibraryApiGetLatestMediaRequest = {}
) =>
    queryOptions({
        queryKey: [
            'Home',
            params.userId,
            'LatestMedia',
            params.parentId,
            params
        ],
        queryFn: ({ signal }) => fetchLatestMedia(api!, params, { signal }),
        enabled: !!api && !!params.parentId
    });

/** One query per eligible view, independent of the visible shelves and hero. */
export const useLatestMedia = (views: BaseItemDto[]) => {
    const { api, user } = useApi();
    return useQueries({
        queries: views.map((view) =>
            getLatestMediaQuery(api, {
                userId: user?.Id,
                parentId: view.Id,
                limit: LATEST_MEDIA_LIMIT
            })
        )
    });
};
