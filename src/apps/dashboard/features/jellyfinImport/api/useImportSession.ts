import { AdoptionSessionState, getAdoptionApi } from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { sessionKey } from './queryKeys';

/** How often a session with a running capture, apply or rollback is asked again. */
const POLL_MS = 2000;

const RUNNING = new Set<AdoptionSessionState>([
    AdoptionSessionState.Capturing,
    AdoptionSessionState.Applying,
    AdoptionSessionState.RollingBack
]);

export const useImportSession = (sessionId: string | undefined) => {
    const { api } = useApi();

    return useQuery({
        queryKey: sessionKey(sessionId ?? ''),
        queryFn: async ({ signal }) =>
            (
                await getAdoptionApi(api!).getJellyfinImportSession(
                    { sessionId: sessionId! },
                    { signal }
                )
            ).data,
        enabled: !!api && !!sessionId,
        refetchInterval: (query) =>
            query.state.data?.State && RUNNING.has(query.state.data.State)
                ? POLL_MS
                : false
    });
};
