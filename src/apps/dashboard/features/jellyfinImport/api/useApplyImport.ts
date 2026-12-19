import { type AdoptionApplyDto, getAdoptionApi } from 'lib/tesserafin-sdk';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY, sessionKey } from './queryKeys';

/** Starts the apply. The passwords go to the server in this request only and are not kept. */
export const useApplyImport = (sessionId: string) => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (request: AdoptionApplyDto) =>
            (
                await getAdoptionApi(api!).applyJellyfinImport({
                    sessionId,
                    adoptionApplyDto: request
                })
            ).data,
        onSuccess: (session) => {
            queryClient.setQueryData(sessionKey(sessionId), session);
            void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
        }
    });
};
