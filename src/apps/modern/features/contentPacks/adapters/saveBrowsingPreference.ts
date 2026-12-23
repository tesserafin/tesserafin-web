import type { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

/**
 * Saves whether content packs or the media libraries lead the navigation of a user. The server
 * replaces the whole configuration, so everything else goes back as it came.
 */
export async function saveBrowsingPreference(
    apiClient: ApiClient,
    userId: string,
    preference: ContentPackBrowsingPreference
) {
    const { Configuration } = await apiClient.getUser(userId);
    await apiClient.updateUserConfiguration(userId, {
        ...Configuration,
        ContentPackBrowsingPreference: preference
    });
}
