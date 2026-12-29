import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveDateTimeLocale, resolveLocale } from './resolveLocale';

const browse = (language: string) =>
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the language of the interface', () => {
    it.each([
        ['en-US', 'en-us'],
        ['en-GB', 'en-us'],
        ['en', 'en-us'],
        ['fr', 'fr'],
        ['fr-FR', 'fr'],
        ['fr-CA', 'fr'],
        ['es-419', 'es'],
        ['pt-BR', 'pt-br'],
        ['pt-PT', 'pt-br'],
        ['zh-CN', 'zh-cn'],
        ['zh-Hans-SG', 'zh-cn'],
        ['ja', 'ja']
    ])('in a browser in %s is %s', (language, locale) => {
        browse(language);
        expect(resolveLocale(undefined)).toBe(locale);
    });

    it.each(['he', 'xx', 'zh-TW', 'zh_Hant_TW'])(
        'is English in a browser in %s, which is not offered',
        (language) => {
            browse(language);
            expect(resolveLocale(undefined)).toBe('en-us');
        }
    );

    it('is the one the user chose, whatever the browser', () => {
        browse('fr-FR');
        expect(resolveLocale('en-US')).toBe('en-us');
        browse('en-US');
        expect(resolveLocale('fr')).toBe('fr');
    });

    it.each(['he', 'en-GB', 'xx'])(
        'is English after the choice of %s, which is not offered',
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
