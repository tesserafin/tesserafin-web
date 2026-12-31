import { useMutation, useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import {
    type CreateWebhookDto,
    getWebhooksApi,
    type WebhookInfo
} from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';

const QUERY_KEY = ['Webhooks'];

const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

/** The applications that are told what happens on the server. */
export const useWebhooks = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: QUERY_KEY,
        queryFn: async ({ signal }): Promise<WebhookInfo[]> =>
            (await getWebhooksApi(api!).getWebhooks({ signal })).data,
        enabled: !!api
    });
};

/** Adds one. Its key is in this answer only. */
export const useCreateWebhook = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (createWebhookDto: CreateWebhookDto) =>
            (await getWebhooksApi(api!).createWebhook({ createWebhookDto }))
                .data,
        // The key must not wait in the storage of the browser.
        gcTime: 0,
        onSuccess: refresh
    });
};

/** Sends one a message that says nothing, and tells how it went. */
export const useTestWebhook = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (id: string) =>
            (await getWebhooksApi(api!).testWebhook({ id })).data,
        onSuccess: refresh
    });
};

export const useDeleteWebhook = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: (id: string) => getWebhooksApi(api!).deleteWebhook({ id }),
        onSuccess: refresh
    });
};
