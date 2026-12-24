import { describe, expect, it } from 'vitest';

import type { ThemePresentation } from './contract';
import { getManifestForThemeId } from './manifests';
import {
    PLATFORM_DEFAULT_PRESENTATION,
    resolvePresentation
} from './resolvePresentation';

const resolve = (presentation: unknown) =>
    resolvePresentation({ presentation: presentation as ThemePresentation });

/**
 * THEME-A1: section titles, card title lines, tab style and grid sizes. The defaults must reproduce
 * the product as it was drawn before the keys existed, and a hand-edited applied-presentation
 * record must degrade key by key rather than reach a component.
 */
describe('THEME-A1 defaults reproduce the product as it was', () => {
    it('keeps one-line card titles and underlined tabs', () => {
        expect(resolve({}).mediaCard.titleLines).toBe(1);
        expect(resolve({}).navigation.tabs).toBe('underline');
    });

    it('leaves every section heading to its page', () => {
        expect(resolve({}).sectionTitle).toEqual({
            family: 'inherit',
            size: 'auto',
            weight: 'auto',
            align: 'start',
            case: 'none',
            spacing: 'normal'
        });
    });

    it('draws every grid at its own size', () => {
        expect(resolve({}).grid).toEqual({
            library: 'medium',
            people: 'medium',
            episodes: 'medium',
            chapters: 'medium'
        });
    });

    it('resolves Classic, which declares none of them, to exactly those defaults', () => {
        const classic = getManifestForThemeId('official.classic');
        if (!classic) throw new Error('Classic must have a manifest');
        const presentation = resolvePresentation(classic);
        expect(presentation.sectionTitle).toEqual(
            PLATFORM_DEFAULT_PRESENTATION.sectionTitle
        );
        expect(presentation.grid).toEqual(PLATFORM_DEFAULT_PRESENTATION.grid);
        expect(presentation.navigation.tabs).toBe('underline');
        expect(presentation.mediaCard.titleLines).toBe(1);
    });

    it('gives Glass its pill tabs and bold, larger section titles', () => {
        const glass = getManifestForThemeId('official.glass');
        if (!glass) throw new Error('Glass must have a manifest');
        const resolution = resolvePresentation(glass);
        expect(resolution.navigation.tabs).toBe('pills');
        expect(resolution.sectionTitle.size).toBe('large');
        expect(resolution.sectionTitle.weight).toBe('bold');
        // Stated keys only: the rest of the recipe is still the default.
        expect(resolution.sectionTitle.align).toBe('start');
    });
});

describe('THEME-A1 values are checked key by key', () => {
    it('keeps a valid title-line count and drops one outside 1-3', () => {
        expect(
            resolve({ mediaCard: { titleLines: 3 } }).mediaCard.titleLines
        ).toBe(3);
        expect(
            resolve({ mediaCard: { titleLines: 4 } }).mediaCard.titleLines
        ).toBe(1);
        expect(
            resolve({ mediaCard: { titleLines: 0 } }).mediaCard.titleLines
        ).toBe(1);
    });

    it('drops a title-line count written as a string — the schema says a number', () => {
        expect(
            resolve({ mediaCard: { titleLines: '2' } }).mediaCard.titleLines
        ).toBe(1);
    });

    it('keeps the other media-card keys when titleLines is dropped', () => {
        const mediaCard = resolve({
            mediaCard: { titlePlacement: 'overlay', titleLines: 'many' }
        }).mediaCard;
        expect(mediaCard.titlePlacement).toBe('overlay');
        expect(mediaCard.titleLines).toBe(1);
        expect(Object.keys(mediaCard)).not.toContain('many');
    });

    it('drops an unknown section-title value without costing the others', () => {
        expect(
            resolve({
                sectionTitle: {
                    size: 'huge',
                    align: 'center',
                    case: 'shouting'
                }
            }).sectionTitle
        ).toEqual({
            ...PLATFORM_DEFAULT_PRESENTATION.sectionTitle,
            align: 'center'
        });
    });

    it('drops an unknown grid context and an unknown size independently', () => {
        expect(
            resolve({
                grid: { people: 'large', posters: 'large', chapters: 'giant' }
            }).grid
        ).toEqual({ ...PLATFORM_DEFAULT_PRESENTATION.grid, people: 'large' });
    });

    it('drops an unknown tab style and keeps the shell', () => {
        const navigation = resolve({
            navigation: { shell: 'sidebar', tabs: 'ribbon' }
        }).navigation;
        expect(navigation.shell).toBe('sidebar');
        expect(navigation.tabs).toBe('underline');
    });

    it('ignores groups that are not objects', () => {
        expect(resolve({ sectionTitle: 'large', grid: ['large'] })).toEqual(
            PLATFORM_DEFAULT_PRESENTATION
        );
    });
});
