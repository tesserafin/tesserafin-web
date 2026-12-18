import { getAdoptionApi } from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { sessionsKey } from './queryKeys';

export const useImportSessions = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: sessionsKey(),
        queryFn: async ({ signal }) =>
            (await getAdoptionApi(api!).getJellyfinImportSessions({ signal }))
                .data,
        enabled: !!api
    });
};
