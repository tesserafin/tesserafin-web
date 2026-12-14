import type { UserDto } from 'lib/tesserafin-sdk/generated/models';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import type { Event } from 'utils/events';
import React, {
    type FC,
    type PropsWithChildren,
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState
} from 'react';

import { ServerConnections } from 'lib/serverConnections';
import type { TesserafinApi } from 'lib/tesserafin-sdk';
import events from 'utils/events';

export interface TesserafinApiContext {
    client?: ApiClient;
    api?: TesserafinApi;
    user?: UserDto;
}

export const ApiContext = createContext<TesserafinApiContext>({});
export const useApi = () => useContext(ApiContext);

export const ApiProvider: FC<PropsWithChildren<unknown>> = ({ children }) => {
    const [client, setClient] = useState<ApiClient>();
    const [user, setUser] = useState<UserDto>();

    const context = useMemo(
        () => ({
            client: client,
            api: client?.api,
            user
        }),
        [client, user]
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
                setClient(ServerConnections.getApiClient(newUser.ServerId));
            }
        };

        const resetApiUser = () => {
            setClient(undefined);
            setUser(undefined);
        };

        events.on(ServerConnections, 'localusersignedin', updateApiUser);
        events.on(ServerConnections, 'localusersignedout', resetApiUser);

        return () => {
            events.off(ServerConnections, 'localusersignedin', updateApiUser);
            events.off(ServerConnections, 'localusersignedout', resetApiUser);
        };
    }, [setClient, setUser]);

    return (
        <ApiContext.Provider value={context}>{children}</ApiContext.Provider>
    );
};
