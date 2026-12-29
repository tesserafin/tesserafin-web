import locales from './locales';

export const FALLBACK_CULTURE = 'en-us';

export const normalizeLocaleName = (culture: string) =>
    culture.replaceAll('_', '-').toLowerCase();

export const languageOf = (locale: string) => locale.split('-')[0];

const browserLocale = () =>
    normalizeLocaleName(navigator.language || FALLBACK_CULTURE);

/** Traditional Chinese is written with other characters: its readers get English, not simplified Chinese. */
const TRADITIONAL_CHINESE = /^zh-(hant|tw|hk|mo)\b/;

/**
 * The language of the interface for a choice of the user, or for the browser without one: the same
 * language of another country, such as the one of Brazil in Portugal, or else English.
 */
export function resolveLocale(choice?: string | null): string {
    const wanted = choice ? normalizeLocaleName(choice) : browserLocale();
    const offered = locales.map(({ lang }) => normalizeLocaleName(lang));
    if (offered.includes(wanted)) return wanted;
    if (TRADITIONAL_CHINESE.test(wanted)) return FALLBACK_CULTURE;
    return (
        offered.find((name) => languageOf(name) === languageOf(wanted)) ??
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
