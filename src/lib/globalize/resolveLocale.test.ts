import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveDateTimeLocale, resolveLocale } from './resolveLocale';

const browse = (language: string) =>
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the language of the interface', () => {
    it.each(['en-US', 'en-GB', 'en', 'fr-FR', 'he', 'es-AR', 'xx'])(
        'is English in a browser in %s, for as long as only English is complete',
        (language) => {
            browse(language);
            expect(resolveLocale(undefined)).toBe('en-us');
        }
    );

    it.each(['fr', 'en-GB', 'es_419'])(
        'is English after the choice of %s, which is no longer offered',
        (choice) => {
            expect(resolveLocale(choice)).toBe('en-us');
        }
    );
});

describe('the format of dates', () => {
    it('is the one the user chose', () => {
        browse('en-US');
        expect(resolveDateTimeLocale('fr-CA', 'en-us')).toBe('fr-ca');
    });

    it.each([
        ['en-US', 'en-us'],
        ['en-GB', 'en-gb'],
        ['en-AU', 'en-au'],
        ['fr-FR', 'en-gb'],
        ['ja', 'en-gb'],
        ['es-US', 'en-us']
    ])('beside English, in a browser in %s, is %s', (language, format) => {
        browse(language);
        expect(resolveDateTimeLocale(undefined, 'en-us')).toBe(format);
    });

    it('follows an interface in another language', () => {
        browse('en-US');
        expect(resolveDateTimeLocale(undefined, 'fr')).toBe('fr');
    });
});
