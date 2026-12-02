import { loadSyncPlayApi } from 'lib/tesserafin-sdk/httpApis';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY } from './useSyncPlayGroups';

export const useLeaveSyncPlayGroup = () => {
    const { reefinApi: api } = useApi();

    return useMutation({
        mutationFn: () =>
            loadSyncPlayApi(api!).then((client) => client.syncPlayLeaveGroup()),
        onSuccess: () => {
            // Invalidate any queries related to SyncPlay groups
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEY
            });
        }
    });
};
