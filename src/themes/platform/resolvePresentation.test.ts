import { describe, expect, it } from 'vitest';

import type { ThemeManifest } from './contract';
import {
    PLATFORM_DEFAULT_PRESENTATION,
    resolvePresentation
} from './resolvePresentation';

type PresentationInput = Pick<ThemeManifest, 'presentation'>;

describe('resolvePresentation — defaults', () => {
    it('merges only the keys a theme actually declares', () => {
        const theme: PresentationInput = {
            presentation: { surface: { variant: 'glass' } }
        };
        const presentation = resolvePresentation(theme);
        expect(presentation.surface.variant).toBe('glass');
        // Untouched keys keep the platform default rather than becoming undefined.
        expect(presentation.surface.border).toBe(
            PLATFORM_DEFAULT_PRESENTATION.surface.border
        );
    });
});

describe('resolvePresentation — page recipes', () => {
    it('honours a Home recipe', () => {
        const presentation = resolvePresentation({
            presentation: {
                page: {
                    home: {
                        sections: ['hero', 'continueWatching'],
                        shelfDensity: 'spacious'
                    }
                }
            }
        });
        expect(presentation.page.home.sections).toEqual([
            'hero',
            'continueWatching'
        ]);
        expect(presentation.page.home.shelfDensity).toBe('spacious');
    });
});

describe('resolvePresentation — card and surface recipes (lot 2)', () => {
    it('keeps every published card and surface value', () => {
        const presentation = resolvePresentation({
            presentation: {
                surface: { scrollbar: 'hidden', buttons: 'pill' },
                mediaCard: {
                    corners: 'large',
                    shadow: 'level2',
                    border: 'hairline',
                    progressPosition: 'top',
                    badges: 'hidden'
                }
            }
        });
        expect(presentation.surface).toMatchObject({
            scrollbar: 'hidden',
            buttons: 'pill'
        });
        expect(presentation.mediaCard).toMatchObject({
            corners: 'large',
            shadow: 'level2',
            border: 'hairline',
            progressPosition: 'top',
            badges: 'hidden'
        });
    });

    it('drops an unknown value and keeps the default, key by key', () => {
        const presentation = resolvePresentation({
            presentation: {
                surface: { buttons: 'blob', variant: 'glass' },
                mediaCard: {
                    corners: 'wavy',
                    hoverEffect: 'spin',
                    shadow: 'level1'
                }
            } as unknown as ThemeManifest['presentation']
        });
        const defaults = PLATFORM_DEFAULT_PRESENTATION;
        expect(presentation.surface.buttons).toBe(defaults.surface.buttons);
        expect(presentation.surface.variant).toBe('glass');
        expect(presentation.mediaCard.corners).toBe(defaults.mediaCard.corners);
        expect(presentation.mediaCard.hoverEffect).toBe(
            defaults.mediaCard.hoverEffect
        );
        expect(presentation.mediaCard.shadow).toBe('level1');
    });
});

describe('resolvePresentation — sign-in page recipe (lot 3)', () => {
    it('defaults to the page as it was drawn', () => {
        expect(resolvePresentation({}).page.login).toEqual({
            layout: 'centered',
            users: 'cards'
        });
    });

    it('keeps published values and drops unknown ones', () => {
        const presentation = resolvePresentation({
            presentation: {
                page: { login: { layout: 'split', users: 'grid' } }
            } as unknown as ThemeManifest['presentation']
        });
        expect(presentation.page.login).toEqual({
            layout: 'split',
            users: 'cards'
        });
    });
});

describe('resolvePresentation — shelf layouts and card shapes', () => {
    const resolve = (presentation: object) =>
        resolvePresentation({ presentation });

    it('defaults to rectangles in rows', () => {
        const { mediaCard, page } = resolve({});
        expect(mediaCard.shape).toBe('rectangle');
        expect(page.home.shelves).toEqual({});
    });

    it('keeps each published value and drops the others independently', () => {
        const { mediaCard, page } = resolve({
            mediaCard: { shape: 'ogee' },
            page: {
                home: {
                    shelves: {
                        libraries: { layout: 'grid', shape: 'blob' },
                        nextUp: { layout: 'spiral' },
                        latestMedia: 'mosaic',
                        hero: { layout: 'list' }
                    }
                }
            }
        });
        expect(mediaCard.shape).toBe('ogee');
        expect(page.home.shelves).toEqual({ libraries: { layout: 'grid' } });
    });
});
