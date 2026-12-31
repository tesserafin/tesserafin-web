import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { normalizeLocaleName } from './resolveLocale';
import locales from './locales';

const STRINGS = resolve(__dirname, '../../strings');
const read = (file: string): Record<string, string> =>
    JSON.parse(readFileSync(`${STRINGS}/${file}`, 'utf8'));

const english = Object.keys(read('en-us.json'));

/** The share of the texts from which a language is offered. */
const COMPLETE = 0.9;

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

/** The texts whose key is put together in the code, by the start of that key. */
const BUILT =
    /^(Health|JellyfinImport|LogLevel\.|MediaSegment(Action|Origin|Type)\.|PlaybackError|StorageType\.)/;

const SOURCE = resolve(__dirname, '../..');
const code = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
    .filter(
        (file) =>
            /\.(js|tsx?|html)$/.test(file) && !/\.test\.|^strings/.test(file)
    )
    .map((file) => ({ file, text: readFileSync(`${SOURCE}/${file}`, 'utf8') }));

describe('the texts of the interface', () => {
    it('are all used: each one costs a translation in every language', () => {
        const words = new Set(
            code.flatMap(({ text }) => text.match(/[\w.-]+/g) ?? [])
        );
        expect(
            english.filter((key) => !words.has(key) && !BUILT.test(key))
        ).toEqual([]);
    });

    it('all exist: a missing one shows its key', () => {
        const asked = code.flatMap(({ file, text }) =>
            [
                ...text.matchAll(
                    file.endsWith('.html')
                        ? /\$\{([\w.]+)\}/g
                        : /globalize\s*\.translate\(\s*'([\w.]+)'\s*[,)]/g
                )
            ].map(([, key]) => key)
        );
        expect(asked.length).toBeGreaterThan(1000);
        expect(asked.filter((key) => !english.includes(key))).toEqual([]);
    });
});

describe('the languages of the interface', () => {
    it.each(locales)('has 90 % of the texts in $name', ({ lang }) => {
        expect(shares[normalizeLocaleName(lang)]).toBeGreaterThanOrEqual(
            COMPLETE
        );
    });

    it('offers every language that is complete', () => {
        const complete = Object.keys(shares).filter(
            (lang) => shares[lang] >= COMPLETE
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
