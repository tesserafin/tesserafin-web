import { loadSyncPlayApi } from 'lib/tesserafin-sdk/httpApis';
import { SyncPlayApiSyncPlayJoinGroupRequest } from 'lib/tesserafin-sdk/generated/api/sync-play-api';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY } from './useSyncPlayGroups';

export const useJoinSyncPlayGroup = () => {
    const { reefinApi: api } = useApi();

    return useMutation({
        mutationFn: (joinGroup: SyncPlayApiSyncPlayJoinGroupRequest) =>
            loadSyncPlayApi(api!).then((client) =>
                client.syncPlayJoinGroup(joinGroup)
            ),
        onSuccess: () => {
            // Invalidate any queries related to SyncPlay groups
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEY
            });
        }
    });
};
