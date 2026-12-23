import { describe, expect, it } from 'vitest';

import { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';

import { isContentPackFirst } from './browsingPreference';

describe('isContentPackFirst', () => {
    it('is true for the users who asked for it, and only for them', () => {
        const user = (preference?: ContentPackBrowsingPreference) => ({
            Configuration: { ContentPackBrowsingPreference: preference }
        });

        expect(
            isContentPackFirst(
                user(ContentPackBrowsingPreference.ContentPackFirst)
            )
        ).toBe(true);
        expect(
            isContentPackFirst(
                user(ContentPackBrowsingPreference.MediaFamilyFirst)
            )
        ).toBe(false);
        expect(isContentPackFirst(user())).toBe(false);
        expect(isContentPackFirst({})).toBe(false);
        expect(isContentPackFirst(undefined)).toBe(false);
    });
});
