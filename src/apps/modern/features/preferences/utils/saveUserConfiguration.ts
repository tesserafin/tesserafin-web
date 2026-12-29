import { ServerConnections } from 'lib/serverConnections';
import type { UserConfiguration } from 'lib/tesserafin-sdk/generated/models/user-configuration';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import events from 'utils/events';

/**
 * Changes what the server keeps for a user. When it is the user of this session, the app hears of
 * it as it hears of a sign-in: `ApiProvider` holds the user, and what reads their configuration
 * would show the old one until the next reload.
 */
export async function saveUserConfiguration(
    api: ApiClient,
    userId: string,
    changes: Partial<UserConfiguration>
) {
    const user = await api.getUser(userId);
    if (!user.Configuration) return;

    await api.updateUserConfiguration(userId, {
        ...user.Configuration,
        ...changes
    });

    if (userId === api.getCurrentUserId()) {
        events.trigger(ServerConnections, 'localusersignedin', [
            await api.getUser(userId)
        ]);
    }
}
