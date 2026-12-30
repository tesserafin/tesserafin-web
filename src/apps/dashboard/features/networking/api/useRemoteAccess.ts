import { useMutation, useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { getRemoteAccessApi, RemoteAccessState } from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';

export const QUERY_KEY = 'RemoteAccess';

/** While the server is at work, the answer comes within seconds. */
const BUSY_POLL_MS = 2000;
const POLL_MS = 60_000;

/** How far the access from outside is. */
export const useRemoteAccess = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: [QUERY_KEY],
        queryFn: async ({ signal }) =>
            (await getRemoteAccessApi(api!).getRemoteAccess({ signal })).data,
        enabled: !!api,
        // What was true at the last visit may not be any more.
        staleTime: 0,
        refetchInterval: (query) =>
            query.state.data?.State === RemoteAccessState.Preparing
                ? BUSY_POLL_MS
                : POLL_MS
    });
};

export const useRetryRemoteAccess = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: () => getRemoteAccessApi(api!).retryRemoteAccess(),
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })
    });
};
