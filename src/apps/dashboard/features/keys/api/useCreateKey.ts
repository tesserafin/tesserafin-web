import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import {
    type AuthenticationApiCreateKeyRequest,
    getAuthenticationApi
} from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';
import { QUERY_KEY } from './useApiKeys';

export const useCreateKey = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (params: AuthenticationApiCreateKeyRequest) =>
            (await getAuthenticationApi(api!).createKey(params)).data,
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: [QUERY_KEY]
            });
        }
    });
};
