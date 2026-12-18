import { AdoptionSessionState, getAdoptionApi } from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { sessionKey } from './queryKeys';

/** How often a session still reading Jellyfin is asked again. */
const CAPTURE_POLL_MS = 2000;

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
            query.state.data?.State === AdoptionSessionState.Capturing
                ? CAPTURE_POLL_MS
                : false
    });
};
