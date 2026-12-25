import { describe, expect, it } from 'vitest';

import { validate } from '../../../tesserafin-design/scripts/validate-schema.mjs';
import { DEFAULT_PRESENTATION } from './resolvePresentation';
import { toSchema, VOCABULARY } from './vocabulary';

const errorsOf = (presentation: unknown): string[] =>
    validate(toSchema(VOCABULARY), presentation);

describe('the vocabulary as a schema', () => {
    it('accepts the defaults, and a theme that says nothing', () => {
        expect(errorsOf(DEFAULT_PRESENTATION)).toEqual([]);
        expect(errorsOf({})).toEqual([]);
    });

    it.each([
        ['an unknown group', { projector: {} }],
        ['an unknown key', { surface: { texture: 'paper' } }],
        ['an unknown value', { surface: { variant: 'paper' } }],
        ['a number written as text', { mediaCard: { titleLines: '2' } }],
        ['a page without sections', { page: { home: { sections: [] } } }],
        [
            'a section shown twice',
            { page: { home: { sections: ['nextUp', 'nextUp'] } } }
        ],
        [
            'a shelf Home does not have',
            { page: { home: { shelves: { music: { layout: 'row' } } } } }
        ]
    ])('refuses %s', (_, presentation) => {
        expect(errorsOf(presentation)).not.toEqual([]);
    });

    it('keeps a number a number', () => {
        expect(errorsOf({ mediaCard: { titleLines: 2 } })).toEqual([]);
    });
});
