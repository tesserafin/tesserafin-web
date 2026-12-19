import { getAdoptionApi } from 'lib/tesserafin-sdk';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY } from './queryKeys';

export const useDeleteImportSession = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: (sessionId: string) =>
            getAdoptionApi(api!).deleteJellyfinImportSession({ sessionId }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
        }
    });
};
