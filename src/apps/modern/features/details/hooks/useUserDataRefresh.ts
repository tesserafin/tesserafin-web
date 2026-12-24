import { useEffect } from 'react';

import {
    getDetailsApiClient,
    subscribeToUserData,
    type DetailItem
} from '../adapters/itemDetailsApi';

interface UserDataMessage {
    UserId?: string;
    UserDataList?: { Key?: string }[];
}

/** Reads the item again when the server says that this user's data about it changed. */
export function useUserDataRefresh(
    item: DetailItem | undefined,
    serverId: string | undefined,
    refresh: () => void
): void {
    const itemKey = (item?.UserData as { Key?: string } | undefined)?.Key;

    useEffect(() => {
        if (!item) return;

        const client = getDetailsApiClient(serverId);
        const currentUserId = client.getCurrentUserId();

        const unsubscribe = subscribeToUserData(client, (message) => {
            const data = message.Data as UserDataMessage | undefined;
            if (!data || data.UserId !== currentUserId) return;
            const matched = (data.UserDataList ?? []).some(
                (entry) => entry.Key === itemKey
            );
            if (matched) refresh();
        });

        return () => {
            unsubscribe();
        };
    }, [item, itemKey, refresh, serverId]);
}
