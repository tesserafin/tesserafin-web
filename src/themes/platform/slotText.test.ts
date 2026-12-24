import { describe, expect, it } from 'vitest';

import { fillTemplate, resolveOverride } from './slotText';

const LIBRARY = { libraryName: 'Films' };

describe('fillTemplate (THEME-A2 §4)', () => {
    it('fills a named variable', () => {
        expect(
            fillTemplate('Nouveautés · {libraryName}', LIBRARY, 'title')
        ).toBe('Nouveautés · Films');
    });

    it('refuses a template without a required variable', () => {
        expect(fillTemplate('Nouveautés', LIBRARY, 'title')).toBeNull();
    });

    it('refuses an unknown or repeated variable', () => {
        expect(fillTemplate('{library}', LIBRARY, 'title')).toBeNull();
        expect(
            fillTemplate('{libraryName} / {libraryName}', LIBRARY, 'title')
        ).toBeNull();
        expect(fillTemplate('À venir {count}', {}, 'title')).toBeNull();
    });

    it('reads doubled braces as literal ones and refuses a lone brace', () => {
        expect(fillTemplate('{{bientôt}}', {}, 'title')).toBe('{bientôt}');
        expect(fillTemplate('à venir }', {}, 'title')).toBeNull();
        expect(fillTemplate('{ à venir', {}, 'title')).toBeNull();
    });

    it('refuses empty, blank and control-character text', () => {
        expect(fillTemplate('', {}, 'title')).toBeNull();
        expect(fillTemplate('   ', {}, 'title')).toBeNull();
        expect(fillTemplate('À\nvenir', {}, 'title')).toBeNull();
        expect(fillTemplate(42, {}, 'title')).toBeNull();
    });

    it('counts the ceiling in code points, on the template, before interpolation', () => {
        const emoji = '🎬'.repeat(120); // 240 UTF-16 units, 120 code points
        expect(fillTemplate(emoji, {}, 'title')).toBe(emoji);
        expect(fillTemplate(`${emoji}x`, {}, 'title')).toBeNull();
        expect(fillTemplate('x'.repeat(81), {}, 'action')).toBeNull();
        // A long library name never invalidates a valid template.
        expect(
            fillTemplate(
                'Nouveautés · {libraryName}',
                { libraryName: 'L'.repeat(200) },
                'title'
            )
        ).toHaveLength('Nouveautés · '.length + 200);
    });

    it('inserts values as text, markup included', () => {
        expect(
            fillTemplate('{libraryName}', { libraryName: '<b>x</b>' }, 'title')
        ).toBe('<b>x</b>');
    });
});

describe('resolveOverride (THEME-A2 §5)', () => {
    const slot = 'library.suggestions.upcomingEpisodes.title';
    const resolve = (words: Record<string, unknown>, culture: string) =>
        resolveOverride(
            { [slot]: words as Record<string, string> },
            slot,
            culture,
            {},
            'title'
        );

    it('never shows an override in another language', () => {
        const words = { fr: 'Prochains épisodes' };
        expect(resolve(words, 'nl')).toBeUndefined();
        expect(resolve(words, 'en-us')).toBeUndefined();
    });

    it('applies a language override under its regions, not the reverse', () => {
        expect(resolve({ fr: 'À venir' }, 'fr-ca')).toEqual({
            text: 'À venir',
            lang: 'fr'
        });
        expect(resolve({ 'fr-ca': 'À venir (CA)' }, 'fr')).toBeUndefined();
    });

    it('prefers the region over the language', () => {
        expect(resolve({ 'fr-ca': 'Thème CA', fr: 'Thème' }, 'fr-ca')).toEqual({
            text: 'Thème CA',
            lang: 'fr-ca'
        });
    });

    it('skips an invalid value to the next language', () => {
        expect(resolve({ 'fr-ca': '', fr: 'Thème' }, 'fr-ca')?.text).toBe(
            'Thème'
        );
        expect(resolve({ 'fr-ca': '', fr: 7 }, 'fr-ca')).toBeUndefined();
    });

    it('has nothing to say for a theme without words, or with words that are no object', () => {
        expect(
            resolveOverride(undefined, slot, 'fr', {}, 'title')
        ).toBeUndefined();
        const broken = {
            [slot]: 'Prochains' as unknown as Record<string, string>
        };
        expect(
            resolveOverride(broken, slot, 'fr', {}, 'title')
        ).toBeUndefined();
    });
});
