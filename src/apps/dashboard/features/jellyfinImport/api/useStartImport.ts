import {
    getAdoptionApi,
    type StartJellyfinAdoptionRequest
} from 'lib/tesserafin-sdk';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { sessionsKey } from './queryKeys';

export const useStartImport = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: async (request: StartJellyfinAdoptionRequest) =>
            (
                await getAdoptionApi(api!).startJellyfinImport({
                    startJellyfinAdoptionRequest: request
                })
            ).data,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: sessionsKey() });
        }
    });
};
