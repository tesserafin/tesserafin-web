/**
 * The words of the Studio. Its English is written where it is shown; a language of its own is a
 * dictionary from that English, loaded with the Studio: the application does not carry it.
 */

type Words = Readonly<Record<string, string>>;

const DICTIONARIES: Record<string, () => Promise<{ default: Words }>> = {
    fr: () => import('./words/fr.json')
};
let current: { language: string; load: Promise<void> } | undefined;
let words: Words = {};

/** The same promise for as long as the language is the same, so that a component can `use` it. */
export function loadWords(locale = ''): Promise<void> {
    const language = locale.split('-')[0];
    if (current?.language !== language) {
        const load = (async () => {
            const dictionary = await DICTIONARIES[language]?.().catch(
                () => undefined
            );
            if (current?.language === language)
                words = dictionary?.default ?? {};
        })();
        current = { language, load };
    }
    return current.load;
}

/** `{name}` in the English takes the value of that name. */
export const t = (
    english: string,
    values?: Record<string, string | number>
): string => {
    const text = words[english] ?? english;
    return values
        ? text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all))
        : text;
};
