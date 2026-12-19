import { getAdoptionApi } from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { reportKey } from './queryKeys';

export const useImportReport = (
    sessionId: string | undefined,
    enabled = true
) => {
    const { api } = useApi();

    return useQuery({
        queryKey: reportKey(sessionId ?? ''),
        queryFn: async ({ signal }) =>
            (
                await getAdoptionApi(api!).getJellyfinImportReport(
                    { sessionId: sessionId! },
                    { signal }
                )
            ).data,
        enabled: !!api && !!sessionId && enabled
    });
};
