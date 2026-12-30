import type { CultureDto } from 'lib/tesserafin-sdk';

/** Titles and images are asked for by the two-letter code of a language, which many languages do not have. */
export const hasTitles = (culture: CultureDto) =>
    !!culture.TwoLetterISOLanguageName;
