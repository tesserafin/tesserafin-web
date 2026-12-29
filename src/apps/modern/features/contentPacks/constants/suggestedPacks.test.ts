import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import english from '../../../../../strings/en-us.json';

import { suggestedContentPackNames } from './suggestedPacks';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: keyof typeof english) => english[key] }
}));

describe('suggestedContentPackNames', () => {
    let names: string[];
    beforeAll(() => {
        names = suggestedContentPackNames();
    });

    it('is the contract §3.7 suggestion list', () => {
        expect(names).toEqual([
            'Movies and series',
            'Music',
            'Photos and home video',
            'Sport',
            'Concerts',
            'Theatre and performances',
            'Podcasts',
            'Audiobooks',
            'Anime'
        ]);
    });

    it('is data — plain strings, no identity a code path could key on', () => {
        for (const name of names) {
            expect(typeof name).toBe('string');
        }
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
            /suggestedContentPackNames|constants\/suggestedPacks/.test(
                readFileSync(file, 'utf8')
            )
        );

        expect(importers).toEqual(['src/apps/wizard/steps/Packs.tsx']);
    });
});
