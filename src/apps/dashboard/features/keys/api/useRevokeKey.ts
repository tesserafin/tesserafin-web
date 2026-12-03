import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import {
    type AuthenticationApiRevokeKeyRequest,
    getAuthenticationApi
} from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';
import { QUERY_KEY } from './useApiKeys';

export const useRevokeKey = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: (params: AuthenticationApiRevokeKeyRequest) =>
            getAuthenticationApi(api!).revokeKey(params),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: [QUERY_KEY]
            });
        }
    });
};
