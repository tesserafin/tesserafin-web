/**
 * Keeps `contract.ts` and `theme.schema.json` from drifting.
 *
 * `contract.ts` is hand-written, so nothing forces it to match the schema. The parts where a
 * mismatch would actually break something are the closed vocabularies: a capability name or a
 * presentation value that exists in one and not the other would either be accepted by the app and
 * rejected by the generator, or offered in the Theme Studio and refused on import. Both are worse
 * than a compile error, because both only show up with a real theme in hand.
 */
import { describe, expect, it } from 'vitest';
import { WEB_SOURCE_MAX_LENGTH } from './webSource';

import themeSchema from '../../../tesserafin-design/schema/theme.schema.json';
import {
    GRID_CONTEXTS,
    GRID_ITEM_SIZES,
    HOME_SHELVES,
    MEDIA_CARD_SHAPES,
    MEDIA_CARD_TITLE_LINES,
    SHELF_LAYOUTS,
    NAVIGATION_TABS,
    PAGE_BACKDROPS,
    SECTION_TITLE_ALIGNS,
    SECTION_TITLE_CASES,
    SECTION_TITLE_SIZES,
    SECTION_TITLE_SPACINGS,
    SECTION_TITLE_WEIGHTS,
    HOME_SECTIONS,
    HOME_SHELF_DENSITIES,
    ITEM_DETAILS_HEROES,
    ITEM_DETAILS_SECTIONS,
    LIBRARY_CARD_ASPECTS,
    LIBRARY_FILTER_PRESENTATIONS,
    LIBRARY_LAYOUTS,
    THEME_CAPABILITIES,
    WEB_RENDERER_CAPABILITIES
} from './contract';
import { isBoundByWebRenderer } from './resolvePresentation';

const defs = themeSchema.$defs as Record<string, Record<string, unknown>>;

describe('contract.ts <-> theme.schema.json', () => {
    it('declares exactly the schema capability vocabulary', () => {
        expect([...THEME_CAPABILITIES].sort()).toEqual(
            [...(defs.capabilityName.enum as string[])].sort()
        );
    });

    it('never claims a Web renderer capability the vocabulary does not define', () => {
        for (const capability of WEB_RENDERER_CAPABILITIES) {
            expect(THEME_CAPABILITIES).toContain(capability);
        }
    });

    // The not-yet-bound list is empty since theme packages bound `assets.roles` and `assets.fonts`
    // (RFC-0007 §7.3). Each name left it only when code read it: the Home, Library and Item Details
    // routes for their recipes (#129 Step 2), `webSource.ts` and the overlays for `source.web.css`,
    // `packageRuntime.ts`, the app shell and `MediaCard` for the asset roles and fonts.

    it('names every capability as either implemented or not-yet-bound, with none unaccounted for', () => {
        // A new capability added to the vocabulary and to neither list would be invisible: no
        // renderer support, no record that it is pending. This forces the choice to be made.
        const notYetBound: string[] = [];
        expect([...WEB_RENDERER_CAPABILITIES, ...notYetBound].sort()).toEqual(
            [...THEME_CAPABILITIES].sort()
        );
    });

    it.each([
        ['surfaceVariant', 'variant', ['glass', 'opaque']],
        ['surfaceVariant', 'border', ['none', 'hairline']],
        ['mediaCardVariant', 'imageAspect', ['poster', 'backdrop', 'square']],
        ['mediaCardVariant', 'titlePlacement', ['below', 'overlay']],
        ['mediaCardVariant', 'hoverEffect', ['none', 'lift', 'zoom']],
        ['navigationVariant', 'shell', ['sidebar', 'rail', 'topbar']],
        ['navigationVariant', 'labels', ['always', 'active', 'never']],
        ['navigationVariant', 'position', ['start', 'end']]
    ])('publishes %s.%s as %j', (defName, key, expected) => {
        const group = defs[defName].properties as Record<
            string,
            { enum: string[] }
        >;
        expect(group[key].enum).toEqual(expected);
    });

    it('publishes the Home recipe vocabulary as runtime lists identical to the schema', () => {
        /*
         * `HOME_SECTIONS` and `HOME_SHELF_DENSITIES` are not decoration: `resolvePresentation`
         * uses them to REJECT values at runtime, because the applied-presentation record in
         * `localStorage` is hand-editable and a union type cannot filter it. A name in the schema
         * and not in the list would therefore be silently stripped from a perfectly valid theme —
         * the failure would look like "my recipe does nothing", with nothing red anywhere.
         */
        const home = (
            defs.pageRecipes.properties as Record<
                string,
                {
                    properties: {
                        sections: { items: { enum: string[] } };
                        shelfDensity: { enum: string[] };
                        backdrop: { enum: string[] };
                    };
                }
            >
        ).home;
        expect([...HOME_SECTIONS]).toEqual(home.properties.sections.items.enum);
        expect([...HOME_SHELF_DENSITIES]).toEqual(
            home.properties.shelfDensity.enum
        );
        expect([...PAGE_BACKDROPS]).toEqual(home.properties.backdrop.enum);
    });

    it('publishes shelf layouts and card shapes as runtime lists identical to the schema', () => {
        const published = themeSchema.$defs as unknown as {
            mediaCardShape: { enum: string[] };
            homeShelfRecipe: { properties: { layout: { enum: string[] } } };
            pageRecipes: {
                properties: {
                    home: { properties: { shelves: { properties: object } } };
                };
            };
        };
        expect([...MEDIA_CARD_SHAPES]).toEqual(published.mediaCardShape.enum);
        expect([...SHELF_LAYOUTS]).toEqual(
            published.homeShelfRecipe.properties.layout.enum
        );
        expect([...HOME_SHELVES]).toEqual(
            Object.keys(
                published.pageRecipes.properties.home.properties.shelves
                    .properties
            )
        );
    });

    it('publishes the Library recipe vocabulary as runtime lists identical to the schema', () => {
        // Same reason as the Home lists above: `resolvePresentation.sanitizeLibraryRecipe` REJECTS
        // values with these at runtime, so a name in the schema and not in the list would be
        // silently stripped from a valid theme — "my recipe does nothing", with nothing red.
        const library = (
            defs.pageRecipes.properties as Record<
                string,
                {
                    properties: {
                        layout: { enum: string[] };
                        cardAspect: { enum: string[] };
                        filters: { enum: string[] };
                    };
                }
            >
        ).library;
        expect([...LIBRARY_LAYOUTS]).toEqual(library.properties.layout.enum);
        expect([...LIBRARY_CARD_ASPECTS]).toEqual(
            library.properties.cardAspect.enum
        );
        expect([...LIBRARY_FILTER_PRESENTATIONS]).toEqual(
            library.properties.filters.enum
        );
    });

    it('publishes the Item Details recipe vocabulary as runtime lists identical to the schema', () => {
        /*
         * Order matters here, not just membership. `PLATFORM_DEFAULT_PRESENTATION.page.itemDetails`
         * IS `ITEM_DETAILS_SECTIONS`, so the declaration order in `contract.ts` is the platform
         * default composition — and `itemDetails.recipe.test.tsx` proves that order reproduces the
         * pre-binding page for all 24 equivalence classes. A schema that listed the same names in
         * a different order would make the two documents disagree about what "the default" is.
         */
        const itemDetails = (
            defs.pageRecipes.properties as Record<
                string,
                {
                    properties: {
                        hero: { enum: string[] };
                        sections: { items: { enum: string[] } };
                        backdrop: { enum: string[] };
                    };
                }
            >
        ).itemDetails;
        expect([...PAGE_BACKDROPS]).toEqual(
            itemDetails.properties.backdrop.enum
        );
        expect([...ITEM_DETAILS_SECTIONS]).toEqual(
            itemDetails.properties.sections.items.enum
        );
        expect([...ITEM_DETAILS_HEROES]).toEqual(
            itemDetails.properties.hero.enum
        );
    });

    it('retains every Item Details section name that was published before the binding', () => {
        /*
         * The enum widened from five names to eleven in #129 Step 2. Widening a closed enum is
         * backward-compatible only if nothing was removed or renamed: a manifest that was valid
         * against the five must still be valid against the eleven, and `validateManifest.test.ts`
         * checks that end-to-end with a real manifest. This is the vocabulary half of the claim.
         */
        for (const published of [
            'overview',
            'cast',
            'episodes',
            'related',
            'mediaInfo'
        ]) {
            expect(ITEM_DETAILS_SECTIONS as readonly string[]).toContain(
                published
            );
        }
    });

    it("opens the Web source layer to plain CSS only, within the compiler's own length limit", () => {
        const web = defs.webRenderer.properties as Record<string, never>;
        const source = web.source as unknown as {
            properties: {
                kind: { enum: string[] };
                css: { maxLength: number };
            };
        };
        // "css" only: a preprocessor would need its own isolated boundary, so authors compile first.
        expect(source.properties.kind.enum).toEqual(['none', 'css']);
        // The schema and the compiler must refuse the same length, or an import could pass one and
        // fail the other.
        expect(source.properties.css.maxLength).toBe(WEB_SOURCE_MAX_LENGTH);
    });

    it('publishes the THEME-A1 vocabulary as runtime lists identical to the schema', () => {
        // Same reason as the recipes: these lists are what `resolvePresentation` filters a
        // hand-edited record with, so a schema value missing here would be stripped silently.
        const enumOf = (def: string, key: string) =>
            (defs[def].properties as Record<string, { enum: unknown[] }>)[key]
                .enum;
        expect([...MEDIA_CARD_TITLE_LINES]).toEqual(
            enumOf('mediaCardVariant', 'titleLines')
        );
        expect([...NAVIGATION_TABS]).toEqual(
            enumOf('navigationVariant', 'tabs')
        );
        expect([...SECTION_TITLE_SIZES]).toEqual(
            enumOf('sectionTitleVariant', 'size')
        );
        expect([...SECTION_TITLE_WEIGHTS]).toEqual(
            enumOf('sectionTitleVariant', 'weight')
        );
        expect([...SECTION_TITLE_ALIGNS]).toEqual(
            enumOf('sectionTitleVariant', 'align')
        );
        expect([...SECTION_TITLE_CASES]).toEqual(
            enumOf('sectionTitleVariant', 'case')
        );
        expect([...SECTION_TITLE_SPACINGS]).toEqual(
            enumOf('sectionTitleVariant', 'spacing')
        );
        expect([...GRID_ITEM_SIZES]).toEqual(
            (defs.gridItemSize as { enum: string[] }).enum
        );
        expect([...GRID_CONTEXTS]).toEqual(
            Object.keys(defs.gridVariant.properties as object)
        );
    });

    it('tells the Web renderer apart by its unbound capabilities, equal to the published list', () => {
        for (const capability of THEME_CAPABILITIES) {
            expect(isBoundByWebRenderer(capability), capability).toBe(
                WEB_RENDERER_CAPABILITIES.includes(capability)
            );
        }
    });

    it('keeps every renderer optional, so the universal layer is never Web-only', () => {
        expect(themeSchema.required).not.toContain('renderers');
        expect(Object.keys(defs.reservedRenderer.properties as object)).toEqual(
            ['supports']
        );
    });
});
