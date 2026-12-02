import type { Api } from '@jellyfin/sdk';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models';
import type { ApiClient, Event } from 'jellyfin-apiclient';
import React, {
    type FC,
    type PropsWithChildren,
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState
} from 'react';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import type { TesserafinApi } from 'lib/tesserafin-sdk';
import events from 'utils/events';

export interface TesserafinApiContext {
    __legacyApiClient__?: ApiClient;
    /** Server message subscriptions on the current connection. */
    api?: Api;
    /** Generated HTTP client for the current connection. */
    reefinApi?: TesserafinApi;
    user?: UserDto;
}

export const ApiContext = createContext<TesserafinApiContext>({});
export const useApi = () => useContext(ApiContext);

export const ApiProvider: FC<PropsWithChildren<unknown>> = ({ children }) => {
    const [legacyApiClient, setLegacyApiClient] = useState<ApiClient>();
    const [api, setApi] = useState<Api>();
    const [reefinApi, setTesserafinApi] = useState<TesserafinApi>();
    const [user, setUser] = useState<UserDto>();

    const context = useMemo(
        () => ({
            __legacyApiClient__: legacyApiClient,
            api,
            reefinApi,
            user
        }),
        [api, legacyApiClient, reefinApi, user]
    );

    useEffect(() => {
        ServerConnections.currentApiClient()
            ?.getCurrentUser()
            .then((newUser) => updateApiUser(undefined, newUser))
            .catch((err) => {
                console.info('[ApiProvider] Could not get current user', err);
            });

        const updateApiUser = (_e: Event | undefined, newUser: UserDto) => {
            setUser(newUser);

            if (newUser.ServerId) {
                setLegacyApiClient(
                    ServerConnections.getApiClient(newUser.ServerId)
                );
            }
        };

        const resetApiUser = () => {
            setLegacyApiClient(undefined);
            setUser(undefined);
        };

        events.on(ServerConnections, 'localusersignedin', updateApiUser);
        events.on(ServerConnections, 'localusersignedout', resetApiUser);

        return () => {
            events.off(ServerConnections, 'localusersignedin', updateApiUser);
            events.off(ServerConnections, 'localusersignedout', resetApiUser);
        };
    }, [setLegacyApiClient, setUser]);

    useEffect(() => {
        setApi(
            legacyApiClient
                ? ServerConnections.getApi(legacyApiClient.serverId())
                : undefined
        );
        setTesserafinApi(
            legacyApiClient
                ? ServerConnections.getTesserafinApi(legacyApiClient.serverId())
                : undefined
        );
    }, [legacyApiClient, setApi, setTesserafinApi]);

    return (
        <ApiContext.Provider value={context}>{children}</ApiContext.Provider>
    );
};
