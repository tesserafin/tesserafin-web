import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { normalizeLocaleName } from './resolveLocale';
import locales from './locales';

const STRINGS = resolve(__dirname, '../../strings');
const read = (file: string): Record<string, string> =>
    JSON.parse(readFileSync(`${STRINGS}/${file}`, 'utf8'));

const english = Object.keys(read('en-us.json'));

/** The share of the English texts that each dictionary has, by the name of its language. */
const shares = Object.fromEntries(
    readdirSync(STRINGS).map((file) => {
        const own = read(file);
        return [
            normalizeLocaleName(file.replace('.json', '')),
            english.filter((key) => own[key]).length / english.length
        ];
    })
);

describe('the languages of the interface', () => {
    it.each(locales)('has 95 % of the texts in $name', ({ lang }) => {
        expect(shares[normalizeLocaleName(lang)]).toBeGreaterThanOrEqual(0.95);
    });

    it('offers every language that is complete', () => {
        const complete = Object.keys(shares).filter(
            (lang) => shares[lang] >= 0.95
        );
        expect(
            locales.map(({ lang }) => normalizeLocaleName(lang)).sort()
        ).toEqual(complete.sort());
    });

    it.each(locales)(
        'loads the dictionary of $name',
        async ({ lang, load }) => {
            const loaded = (await load()).default;
            expect(loaded).toEqual(read(`${normalizeLocaleName(lang)}.json`));
        }
    );
});
