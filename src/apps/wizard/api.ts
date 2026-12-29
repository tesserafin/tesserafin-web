import { useQuery } from '@tanstack/react-query';

import { ServerConnections } from 'lib/serverConnections';
import type { TesserafinApi } from 'lib/tesserafin-sdk';
import { EnvironmentApi } from 'lib/tesserafin-sdk/generated/api/environment-api';
import { StartupApi } from 'lib/tesserafin-sdk/generated/api/startup-api';

/** The server being set up. Nobody is signed in there before the second step. */
export const wizardClient = () => {
    const client = ServerConnections.currentApiClient();
    if (!client) throw new Error('No server to set up');
    return client;
};

export const wizardApi = (): TesserafinApi => wizardClient().api;

export const getStartupApi = (api: TesserafinApi) =>
    new StartupApi(api.configuration, undefined, api.axiosInstance);

export const getEnvironmentApi = (api: TesserafinApi) =>
    new EnvironmentApi(api.configuration, undefined, api.axiosInstance);

/** What a step shows. It is asked each time, because the other steps change it. */
export const useAnswer = <T>(
    key: readonly string[],
    ask: (api: TesserafinApi) => Promise<T>
) =>
    useQuery({
        queryKey: ['Wizard', ...key],
        queryFn: () => ask(wizardApi()),
        gcTime: 0,
        staleTime: 0,
        // The page says what failed, and a second try is one press away.
        retry: false
    });
