import { describe, expect, it } from 'vitest';

import type { ThemePresentation } from './contract';
import {
    DEFAULT_PRESENTATION,
    resolvePresentation
} from './resolvePresentation';

/** A browser record can hold anything: it is a file the viewer can edit. */
const resolve = (presentation: unknown) =>
    resolvePresentation({ presentation: presentation as ThemePresentation });

describe('resolvePresentation', () => {
    it('draws the defaults for a theme that says nothing', () => {
        expect(resolvePresentation({})).toEqual(DEFAULT_PRESENTATION);
    });

    it('takes what the theme states, however deep, and keeps the rest', () => {
        const { header, page } = resolve({
            header: { material: { rest: 'glass' } },
            page: { home: { shelves: { nextUp: { layout: 'mosaic' } } } }
        });
        expect(header).toEqual({
            ...DEFAULT_PRESENTATION.header,
            material: { rest: 'glass', scrolled: 'surface' }
        });
        expect(page.home.shelves.nextUp).toEqual({
            layout: 'mosaic',
            shape: 'theme'
        });
        expect(page.library).toEqual(DEFAULT_PRESENTATION.page.library);
    });

    it('takes the sections in their order, each of them once', () => {
        const sections = ['cast', 'overview', 'cast'];
        expect(
            resolve({ page: { itemDetails: { sections } } }).page.itemDetails
                .sections
        ).toEqual(['cast', 'overview']);
    });

    it.each([
        ['nothing', null],
        ['text', 'glass'],
        ['groups that are not groups', { surface: 'glass', grid: ['large'] }],
        [
            'values of another type',
            { mediaCard: { titleLines: '2', badges: 1 } }
        ],
        [
            'groups and keys that do not exist',
            { player: {}, grid: { songs: 1 } }
        ],
        ['a page without sections', { page: { home: { sections: [] } } }],
        ['sections that are not a list', { page: { home: { sections: 'x' } } }]
    ])('draws the defaults for a record holding %s', (_, record) => {
        expect(resolve(record)).toEqual(DEFAULT_PRESENTATION);
    });
});
