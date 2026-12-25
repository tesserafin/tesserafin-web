import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { TEXT_SLOTS } from 'themes/platform/textSlots';
import { type Field, VOCABULARY } from 'themes/platform/vocabulary';

import { ESSENTIAL_CHOICES } from './components/Essentials';
import { PARTS } from './components/StudioLayout';
import { GROUP_LABEL } from './tokenModel';
import { loadWords, t } from './words';
import french from './words/fr.json';

const inVocabulary = (field: Field): string[] => [
    field.label,
    ...(field.help ? [field.help] : []),
    ...(field.type === 'group'
        ? Object.values(field.fields).flatMap(inVocabulary)
        : Object.values(field.options).map(String))
];

/** What the sources give to `t`, written there. */
const inSources = globSync('**/*.tsx', { cwd: __dirname })
    .filter((path) => !path.includes('.test.'))
    .flatMap((path) => [
        ...readFileSync(join(__dirname, path), 'utf8').matchAll(
            /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g
        )
    ])
    .map(([, single, double]) => single ?? double);

const SHOWN = new Set([
    ...Object.values(VOCABULARY.fields).flatMap(inVocabulary),
    ...Object.values(TEXT_SLOTS).map(({ context }) => context),
    ...ESSENTIAL_CHOICES.map(([label]) => label),
    ...Object.values(PARTS),
    ...Object.values(GROUP_LABEL),
    ...inSources
]);

afterEach(() => loadWords('en-us'));

it('has French for everything it says', () => {
    expect(inSources.length).toBeGreaterThan(80);
    expect([...SHOWN].filter((english) => !(english in french))).toEqual([]);
});

it('keeps the values of a sentence in French', () => {
    const names = (text: string) => text.match(/\{\w+\}/g) ?? [];
    for (const [english, words] of Object.entries(french))
        expect(new Set(names(words)), english).toEqual(new Set(names(english)));
});

it('speaks the language of the interface, and English for the others', async () => {
    await loadWords('fr-ca');
    expect(t('Copy {name}', { name: 'Cinéma' })).toBe('Copier Cinéma');
    await loadWords('de');
    expect(t('Copy {name}', { name: 'Cinéma' })).toBe('Copy Cinéma');
});
