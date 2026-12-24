import { describe, expect, it } from 'vitest';

import { ITEM_DETAILS_HEROES } from 'themes/platform/contract';
import { PLATFORM_DEFAULT_PRESENTATION } from 'themes/platform/resolvePresentation';

import { placeFamilies, resolveHeroLayout } from './itemDetailsRecipe';

describe('placeFamilies', () => {
    it('keeps the order of the recipe, each family once', () => {
        expect(
            placeFamilies(['related', 'cast', 'related', 'overview']).map(
                ({ family }) => family
            )
        ).toEqual(['related', 'cast', 'overview']);
    });

    it('gives a recipe that names no family the default one', () => {
        const { sections } = PLATFORM_DEFAULT_PRESENTATION.page.itemDetails;
        expect(placeFamilies([]).map(({ family }) => family)).toEqual(sections);
    });

    it('puts the text beside the poster, until a family takes the full width', () => {
        expect(placeFamilies(['mediaInfo', 'overview', 'cast'])).toEqual([
            { family: 'mediaInfo', column: 'hero' },
            { family: 'overview', column: 'hero' },
            { family: 'cast', column: 'full' }
        ]);
        expect(placeFamilies(['overview', 'cast', 'mediaInfo'])).toEqual([
            { family: 'overview', column: 'hero' },
            { family: 'cast', column: 'full' },
            { family: 'mediaInfo', column: 'full' }
        ]);
    });
});

describe('resolveHeroLayout', () => {
    it('renders the backdrop only under the backdrop and immersive treatments', () => {
        for (const treatment of ITEM_DETAILS_HEROES) {
            const layout = resolveHeroLayout({
                treatment,
                itemSupportsBackdrop: true,
                userWantsBackdrop: true
            });
            expect(layout.backdrop, treatment).toBe(
                treatment === 'backdrop' || treatment === 'immersive'
            );
        }
    });

    it.each([
        ['the item may not have one', { itemSupportsBackdrop: false }],
        ['the user turned the banner off', { userWantsBackdrop: false }],
        ['the item has no backdrop artwork', { itemHasBackdropImage: false }]
    ])('lays immersive out as poster when %s', (_, override) => {
        const layout = resolveHeroLayout({
            treatment: 'immersive',
            itemSupportsBackdrop: true,
            userWantsBackdrop: true,
            itemHasBackdropImage: true,
            ...override
        });
        expect(layout).toEqual({
            treatment: 'poster',
            backdrop: false,
            logo: true
        });
    });

    it('keeps the backdrop treatment unchanged for an item with no backdrop artwork', () => {
        expect(
            resolveHeroLayout({
                treatment: 'backdrop',
                itemSupportsBackdrop: true,
                userWantsBackdrop: true,
                itemHasBackdropImage: false
            })
        ).toEqual({ treatment: 'backdrop', backdrop: true, logo: true });
    });

    it('lets the item outrank the theme', () => {
        for (const treatment of ITEM_DETAILS_HEROES) {
            expect(
                resolveHeroLayout({
                    treatment,
                    itemSupportsBackdrop: false,
                    userWantsBackdrop: true
                }).backdrop,
                treatment
            ).toBe(false);
        }
    });

    it('lets the user outrank the theme', () => {
        expect(
            resolveHeroLayout({
                treatment: 'backdrop',
                itemSupportsBackdrop: true,
                userWantsBackdrop: false
            }).backdrop
        ).toBe(false);
    });

    it('drops the logotype only under the minimal treatment', () => {
        expect(
            resolveHeroLayout({
                treatment: 'minimal',
                itemSupportsBackdrop: true,
                userWantsBackdrop: true
            }).logo
        ).toBe(false);
        for (const treatment of ['backdrop', 'poster'] as const) {
            expect(
                resolveHeroLayout({
                    treatment,
                    itemSupportsBackdrop: true,
                    userWantsBackdrop: true
                }).logo,
                treatment
            ).toBe(true);
        }
    });
});
