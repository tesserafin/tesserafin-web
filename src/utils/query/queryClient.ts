import { QueryCache, QueryClient } from '@tanstack/react-query';
import type {
    PersistedClient,
    Persister
} from '@tanstack/react-query-persist-client';
import { get, set, del } from 'idb-keyval';

import { getHttpStatus } from 'utils/httpStatus';

// TODO: Move this file to lib/query

/** HTTP status code for unauthorized requests. */
const HTTP_UNAUTHORIZED = 401;
/** Maximum garbage collection time. Set to 24 hours for persistence. */
const MAX_GC_TIME = 24 * 60 * 60 * 1000;
/** Maximum stale time. Set to 1 minute for query reuse. */
const MAX_STALENESS = 60 * 1000;
/** Maximum number of retries for failed queries. */
const MAX_RETRIES = 2;

const isUnauthorized = (error: unknown) =>
    getHttpStatus(error) === HTTP_UNAUTHORIZED;

const queryCache = new QueryCache({
    onError: (error, query) => {
        // What an earlier request returned must not stay on screen once the server refuses it. The
        // query stays failed, so the page shows an error and the next one asks again.
        if (isUnauthorized(error)) {
            query.setState({ data: undefined, dataUpdatedAt: 0 });
        }
    }
});

export const queryClient = new QueryClient({
    queryCache,
    defaultOptions: {
        mutations: {
            networkMode: 'always' // network connection is not required if running on localhost
        },
        queries: {
            gcTime: MAX_GC_TIME,
            networkMode: 'always', // network connection is not required if running on localhost
            staleTime: MAX_STALENESS,
            retry: (failureCount, error) =>
                !isUnauthorized(error) && failureCount < MAX_RETRIES
        }
    }
});

/** Create an IndexedDB persister for react-query-persist-client. Uses idb-keyval for simplicity. */
const createIDBPersister = (idbValidKey: IDBValidKey = 'query-cache') =>
    ({
        persistClient: async (client: PersistedClient) => {
            await set(idbValidKey, client);
        },
        restoreClient: () => {
            return get<PersistedClient>(idbValidKey);
        },
        removeClient: async () => {
            await del(idbValidKey);
        }
    }) satisfies Persister;

export const persister = createIDBPersister('tesserafin-query-cache');
