import { type AdoptionMappingDto, getAdoptionApi } from 'lib/tesserafin-sdk';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { planKey, recordsKey, sessionKey, sessionsKey } from './queryKeys';

export const useBuildPlan = (sessionId: string) => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (mapping: AdoptionMappingDto) =>
            (
                await getAdoptionApi(api!).buildJellyfinImportPlan({
                    sessionId,
                    adoptionMappingDto: mapping
                })
            ).data,
        onSuccess: (plan) => {
            queryClient.setQueryData(planKey(sessionId), plan);
            void queryClient.invalidateQueries({
                queryKey: recordsKey(sessionId)
            });
            void queryClient.invalidateQueries({
                queryKey: sessionKey(sessionId)
            });
            void queryClient.invalidateQueries({ queryKey: sessionsKey() });
        }
    });
};
