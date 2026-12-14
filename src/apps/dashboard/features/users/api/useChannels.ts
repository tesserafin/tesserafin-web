import {
    type ChannelApiGetChannelsRequest,
    getChannelApi,
    type TesserafinApi
} from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';
import { useApi } from 'hooks/useApi';
import type { AxiosRequestConfig } from 'axios';

const fetchChannels = async (
    api: TesserafinApi,
    params?: ChannelApiGetChannelsRequest,
    options?: AxiosRequestConfig
) => {
    const response = await getChannelApi(api).getChannels(params, options);

    return response.data;
};

export const useChannels = (params?: ChannelApiGetChannelsRequest) => {
    const { api } = useApi();

    return useQuery({
        queryKey: ['Channels'],
        queryFn: ({ signal }) => fetchChannels(api!, params, { signal }),
        enabled: !!api
    });
};
