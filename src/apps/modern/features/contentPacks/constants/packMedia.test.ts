import { describe, expect, it, vi } from 'vitest';

import { isInByItself, packMediaOf } from './packMedia';

vi.mock('lib/globalize', () => ({ default: { translate: String } }));

describe('packMediaOf()', () => {
    it('is what the pack is for, and anything when the server says nothing', () => {
        expect(packMediaOf({ Media: 'Music' }).imageAspect).toBe('square');
        expect(packMediaOf({}).value).toBe('Any');
        expect(packMediaOf(null).imageAspect).toBeUndefined();
    });
});

describe('isInByItself()', () => {
    const films = { Media: 'Movies', FillsItself: true } as const;

    it('is about the items the pack fills itself with', () => {
        expect(isInByItself(films, 'Movie')).toBe(true);
        expect(isInByItself(films, 'MusicVideo')).toBe(false);
        expect(isInByItself({ ...films, FillsItself: false }, 'Movie')).toBe(
            false
        );
        expect(isInByItself({ Media: 'Any' }, undefined)).toBe(false);
    });
});
