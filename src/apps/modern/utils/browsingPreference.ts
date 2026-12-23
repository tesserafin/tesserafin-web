import { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models/user-dto';

/** Whether a user asked for content packs at the head of the navigation. */
export const isContentPackFirst = (user: UserDto | undefined): boolean =>
    user?.Configuration?.ContentPackBrowsingPreference ===
    ContentPackBrowsingPreference.ContentPackFirst;
