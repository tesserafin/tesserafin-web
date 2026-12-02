import { loadAuthenticationApi } from 'lib/tesserafin-sdk/httpApis';
import { useQuery } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { type TesserafinApiContext, useApi } from './useApi';

const fetchQuickConnectEnabled = async (
    apiContext: TesserafinApiContext,
    options?: AxiosRequestConfig
) => {
    const { reefinApi: api } = apiContext;
    if (!api) throw new Error('No API instance available');

    const authenticationApi = await loadAuthenticationApi(api);
    const response = await authenticationApi.getQuickConnectEnabled(options);
    return response.data;
};

export const useQuickConnectEnabled = () => {
    const currentApi = useApi();
    return useQuery({
        queryKey: ['QuickConnect', 'Enabled'],
        queryFn: ({ signal }) =>
            fetchQuickConnectEnabled(currentApi, { signal })
    });
};
