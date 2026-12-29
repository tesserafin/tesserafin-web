import locales from './locales';

export const FALLBACK_CULTURE = 'en-us';

export const normalizeLocaleName = (culture: string) =>
    culture.replace('_', '-').toLowerCase();

export const languageOf = (locale: string) => locale.split('-')[0];

const browserLocale = () =>
    normalizeLocaleName(navigator.language || FALLBACK_CULTURE);

/**
 * The language of the interface for a choice of the user, or for the browser without one: English
 * when the interface does not have it.
 */
export function resolveLocale(choice?: string | null): string {
    const wanted = choice ? normalizeLocaleName(choice) : browserLocale();
    const offered = locales.map(({ lang }) => normalizeLocaleName(lang));
    return (
        [wanted, languageOf(wanted)].find((name) => offered.includes(name)) ??
        FALLBACK_CULTURE
    );
}

/**
 * The locale of dates and numbers: the choice of the user, or else the one of the browser when it is
 * in the language of the interface. Beside a browser in another language, English dates start with
 * the day, except in the United States.
 */
export function resolveDateTimeLocale(
    choice: string | null | undefined,
    locale: string
): string {
    if (choice) return normalizeLocaleName(choice);

    const browser = browserLocale();
    if (languageOf(browser) === languageOf(locale)) return browser;
    return locale === FALLBACK_CULTURE && !browser.endsWith('-us')
        ? 'en-gb'
        : locale;
}
