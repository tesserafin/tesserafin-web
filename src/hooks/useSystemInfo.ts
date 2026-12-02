import { loadSystemApi } from 'lib/tesserafin-sdk/httpApis';
import { queryOptions, useQuery } from '@tanstack/react-query';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import type { AxiosRequestConfig } from 'axios';

import { useApi } from './useApi';

export const QUERY_KEY = 'SystemInfo';

const fetchSystemInfo = async (
    api: TesserafinApi,
    options?: AxiosRequestConfig
) => {
    const systemApi = await loadSystemApi(api);
    const response = await systemApi.getSystemInfo(options);
    return response.data;
};

export const getSystemInfoQuery = (api?: TesserafinApi) =>
    queryOptions({
        queryKey: [QUERY_KEY],
        queryFn: ({ signal }) =>
            fetchSystemInfo(api!, {
                signal,
                headers: { 'Cache-Control': 'no-cache' }
            }),
        enabled: !!api
    });

export const useSystemInfo = () => {
    const { reefinApi: api } = useApi();
    return useQuery(getSystemInfoQuery(api));
};
