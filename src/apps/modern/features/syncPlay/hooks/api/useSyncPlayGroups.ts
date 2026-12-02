import { loadSyncPlayApi } from 'lib/tesserafin-sdk/httpApis';
import { useQuery } from '@tanstack/react-query';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import type { AxiosRequestConfig } from 'axios';

import { useApi } from 'hooks/useApi';

export const QUERY_KEY = ['SyncPlay', 'Groups'];

const fetchSyncPlayGroups = async (
    api: TesserafinApi,
    options?: AxiosRequestConfig
) => {
    const syncPlayApi = await loadSyncPlayApi(api);
    const response = await syncPlayApi.syncPlayGetGroups(options);
    return response.data;
};

export const useSyncPlayGroups = () => {
    const { reefinApi: api } = useApi();
    return useQuery({
        queryKey: QUERY_KEY,
        queryFn: ({ signal }) => fetchSyncPlayGroups(api!, { signal }),
        refetchInterval: 60 * 1000, // Refresh every minute
        enabled: !!api
    });
};
