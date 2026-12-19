import { getAdoptionApi } from 'lib/tesserafin-sdk';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY, sessionKey } from './queryKeys';

export const useRollbackImport = (sessionId: string) => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async () =>
            (await getAdoptionApi(api!).rollbackJellyfinImport({ sessionId }))
                .data,
        onSuccess: (session) => {
            queryClient.setQueryData(sessionKey(sessionId), session);
            void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
        }
    });
};
