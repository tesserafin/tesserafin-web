/**
 * Fonts from Google Fonts, for the Theme Studio.
 *
 * ## One request, by the author, while authoring
 *
 * A theme may not make requests (RFC-0007 §6.1). The Studio may, once, when its author asks: the
 * files are downloaded into the draft's package and from then on the theme is as self-contained as
 * if they had been picked from disk. Applying, previewing, exporting or importing a theme never
 * contacts Google. The Studio says so next to the button, because the request itself shows Google
 * the author's IP address. No cookie and no referrer go with it.
 *
 * ## The whole catalogue, shipped with the app
 *
 * Google's catalogue cannot be read from a browser, so `googleFonts.catalogue.json` is a copy of
 * it, in a chunk of its own that only the picker loads (`npm run update:google-fonts` refreshes
 * it). Every family is under the OFL, Apache 2.0 or the Ubuntu Font Licence: all three allow a
 * theme to carry the files.
 */

import { toPackageFile } from 'themes/platform/themePackage';

import type { FontUpload } from './draftState';

export interface GoogleFont {
    family: string;
    licence: string;
    /** `400`, or `400 italic`. Never empty. */
    faces: readonly string[];
    /** Scripts a theme can carry besides Latin. */
    scripts: readonly string[];
    hasLatin: boolean;
    /** Also draws Chinese, Japanese or Korean, which Google splits into about a hundred files. */
    hasCjk: boolean;
}

const LICENCES: Readonly<Record<string, string>> = {
    ofl: 'SIL Open Font License',
    apache: 'Apache License 2.0',
    ufl: 'Ubuntu Font Licence'
};

const LATIN: readonly string[] = ['latin', 'latin-ext'];

const isCjk = (subset: string) => /^(chinese-.+|japanese|korean)$/.test(subset);

/** Every Google Fonts family, most used first. */
export async function loadGoogleFonts(): Promise<readonly GoogleFont[]> {
    const { default: rows } = await import(
        /* webpackChunkName: "google-fonts-catalogue" */ './googleFonts.catalogue.json'
    );
    return rows.map(([family, licence, faces, subsets]) => {
        // No subset at all: served as one file, whatever it covers.
        const all = (subsets || 'latin').split(' ');
        return {
            family,
            licence: LICENCES[licence],
            faces: faces.split(' ').map((face) => face.replace('i', ' italic')),
            scripts: all.filter(
                (subset) => !LATIN.includes(subset) && !isCjk(subset)
            ),
            hasLatin: all.includes('latin'),
            hasCjk: all.some(isCjk)
        };
    });
}

const CSS_ORIGIN = 'https://fonts.googleapis.com';
const FILE_ORIGIN = 'https://fonts.gstatic.com';

/** Most files one face may bring, of the sixteen a package holds. */
const MAX_FILES = 8;

const REQUEST: RequestInit = {
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
};

export interface GoogleFontChoice {
    family: string;
    weight: number;
    style: 'normal' | 'italic';
    /** One script to cover besides Latin. */
    script?: string;
}

export function googleFontCssUrl({
    family,
    weight,
    style
}: GoogleFontChoice): string {
    const axis =
        style === 'italic' ? `ital,wght@1,${weight}` : `wght@${weight}`;
    return `${CSS_ORIGIN}/css2?family=${encodeURIComponent(family)}:${axis}&display=swap`;
}

/**
 * The files of a Google Fonts stylesheet that cover Latin or `script`. A family served as one
 * unnamed file is kept whole. Files anywhere but on Google's font host are ignored.
 */
export function parseGoogleFontCss(
    css: string,
    script?: string
): { url: string; unicodeRange?: string }[] {
    return [
        ...css.matchAll(/(?:\/\* (\S+) \*\/\s*)?@font-face\s*\{([^}]*)\}/g)
    ].flatMap(([, subset, body]) => {
        const url = /url\(([^)]+)\)\s*format\(['"]woff2['"]\)/.exec(body)?.[1];
        if (!url?.startsWith(`${FILE_ORIGIN}/`)) return [];
        if (subset && subset !== script && !LATIN.includes(subset)) return [];
        const unicodeRange = /unicode-range:\s*([^;]+);/.exec(body)?.[1].trim();
        return [{ url, ...(unicodeRange && { unicodeRange }) }];
    });
}

async function get(url: string): Promise<Response> {
    const response = await fetch(url, REQUEST);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
}

/** Downloads one face. The files are checked like any upload; a message when it cannot be done. */
export async function downloadGoogleFont(
    choice: GoogleFontChoice
): Promise<readonly FontUpload[] | string> {
    try {
        const sheet = await get(googleFontCssUrl(choice));
        const subsets = parseGoogleFontCss(await sheet.text(), choice.script);
        if (subsets.length === 0) {
            return `Google Fonts has no usable file for ${choice.family}.`;
        }
        if (subsets.length > MAX_FILES) {
            return `${choice.family} is split into ${subsets.length} files, too many for a theme.`;
        }
        const { family, weight, style } = choice;
        const uploads: FontUpload[] = [];
        for (const { url, unicodeRange } of subsets) {
            const response = await get(url);
            const file = toPackageFile(
                'fonts/font',
                new Uint8Array(await response.arrayBuffer())
            );
            if ('message' in file) return file.message;
            if (file.mime !== 'font/woff2') {
                return 'Google Fonts did not return a WOFF2 file.';
            }
            uploads.push({
                font: {
                    family,
                    weight,
                    style,
                    ...(unicodeRange && { unicodeRange })
                },
                file
            });
        }
        return uploads;
    } catch {
        return 'Google Fonts could not be reached. Check the connection, or add a WOFF2 file instead.';
    }
}
