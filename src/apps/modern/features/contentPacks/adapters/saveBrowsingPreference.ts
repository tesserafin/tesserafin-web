/**
 * Writes the browsing arrangement. In its own module because it talks to the server, and only the
 * wizard step and the display preferences need that.
 */
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

import type { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';
import type { UserConfiguration } from 'lib/tesserafin-sdk/generated/models/user-configuration';

import { applyBrowsingPreference } from './browsingPreference';

/**
 * Reads the caller's own configuration and writes the arrangement back through the ordinary
 * authenticated endpoints. Nothing here is administrator-only: `POST /Users/{userId}/Configuration`
 * is plain `[Authorize]`, so an ordinary household member can change their own arrangement.
 */
export const saveBrowsingPreference = async (
    apiClient: ApiClient,
    userId: string,
    preference: ContentPackBrowsingPreference
): Promise<UserConfiguration> => {
    const user = await apiClient.getUser(userId);
    const next = applyBrowsingPreference(
        (user.Configuration || {}) as UserConfiguration,
        preference
    );
    await apiClient.updateUserConfiguration(userId, next);
    return next;
};
