import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import english from '../../../../../strings/en-us.json';

import { suggestedContentPacks } from './suggestedPacks';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: keyof typeof english) => english[key] }
}));

describe('suggestedContentPacks', () => {
    it('is the contract §3.7 suggestion list', () => {
        expect(
            suggestedContentPacks().map(({ name, media }) => [name, media])
        ).toEqual([
            ['Movies', 'Movies'],
            ['Series', 'Series'],
            ['Music', 'Music'],
            ['Photos', 'Photos'],
            ['Books', 'Books'],
            ['Sport', 'Any'],
            ['Concerts', 'Any'],
            ['Theatre and performances', 'Any'],
            ['Podcasts', 'Any'],
            ['Audiobooks', 'Any'],
            ['Anime', 'Any']
        ]);
    });

    /**
     * #139 gate 3, enforced structurally rather than by review.
     *
     * A substring sweep for the names themselves would be worthless — "Music", "Sport" and "Anime"
     * are ordinary words the product already uses for media families and home sections, and hits on
     * those prove nothing. What actually matters is reachability: if only the first-run step can see
     * the list, no other code path can branch on a member of it, and a pack the household typed
     * itself is indistinguishable from a seeded one everywhere else in the product.
     */
    it('is reachable from the first-run step and nowhere else', async () => {
        const { globSync } = await import('tinyglobby');
        const files = globSync(['src/**/*.{ts,tsx,js,jsx}'], {
            ignore: [
                'src/apps/modern/features/contentPacks/constants/suggestedPacks.ts',
                'src/apps/modern/features/contentPacks/constants/suggestedPacks.test.ts'
            ]
        });

        const importers = files.filter((file) =>
            /suggestedContentPacks|constants\/suggestedPacks/.test(
                readFileSync(file, 'utf8')
            )
        );

        expect(importers).toEqual(['src/apps/wizard/steps/Packs.tsx']);
    });
});
