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
 * ## A list, not a search box
 *
 * Every family here is under the SIL Open Font License, which allows a theme to carry the files.
 * Google Fonts also serves families under other licences, and its catalogue cannot be read from a
 * browser. The list was checked against `ofl/<family>/METADATA.pb` in github.com/google/fonts
 * (licence, weights, italics) on 2026-12-21.
 */

import { toPackageFile } from 'themes/platform/themePackage';

import type { FontUpload } from './draftState';

export interface GoogleFont {
    family: string;
    weights: readonly number[];
    /** Weights that also exist in italic. */
    italics: readonly number[];
}

export const GOOGLE_FONTS: readonly GoogleFont[] = [
    {
        family: 'Alegreya',
        weights: [400, 500, 600, 700, 800, 900],
        italics: [400, 500, 600, 700, 800, 900]
    },
    { family: 'Anton', weights: [400], italics: [] },
    {
        family: 'Archivo',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Archivo Narrow',
        weights: [400, 500, 600, 700],
        italics: [400, 500, 600, 700]
    },
    {
        family: 'Atkinson Hyperlegible',
        weights: [400, 700],
        italics: [400, 700]
    },
    {
        family: 'Barlow',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Barlow Condensed',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'Bebas Neue', weights: [400], italics: [] },
    {
        family: 'Big Shoulders Display',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: []
    },
    {
        family: 'Bitter',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Bricolage Grotesque',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: []
    },
    {
        family: 'Cormorant Garamond',
        weights: [300, 400, 500, 600, 700],
        italics: [300, 400, 500, 600, 700]
    },
    {
        family: 'Crimson Pro',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: [200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'DM Sans',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'DM Serif Display', weights: [400], italics: [400] },
    {
        family: 'EB Garamond',
        weights: [400, 500, 600, 700, 800],
        italics: [400, 500, 600, 700, 800]
    },
    {
        family: 'Epilogue',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Figtree',
        weights: [300, 400, 500, 600, 700, 800, 900],
        italics: [300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Fira Sans',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Fraunces',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'IBM Plex Mono',
        weights: [100, 200, 300, 400, 500, 600, 700],
        italics: [100, 200, 300, 400, 500, 600, 700]
    },
    {
        family: 'IBM Plex Sans',
        weights: [100, 200, 300, 400, 500, 600, 700],
        italics: [100, 200, 300, 400, 500, 600, 700]
    },
    {
        family: 'IBM Plex Serif',
        weights: [100, 200, 300, 400, 500, 600, 700],
        italics: [100, 200, 300, 400, 500, 600, 700]
    },
    {
        family: 'Instrument Sans',
        weights: [400, 500, 600, 700],
        italics: [400, 500, 600, 700]
    },
    { family: 'Instrument Serif', weights: [400], italics: [400] },
    {
        family: 'JetBrains Mono',
        weights: [100, 200, 300, 400, 500, 600, 700, 800],
        italics: [100, 200, 300, 400, 500, 600, 700, 800]
    },
    {
        family: 'Josefin Sans',
        weights: [100, 200, 300, 400, 500, 600, 700],
        italics: [100, 200, 300, 400, 500, 600, 700]
    },
    {
        family: 'Karla',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: [200, 300, 400, 500, 600, 700, 800]
    },
    {
        family: 'Lexend',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: []
    },
    {
        family: 'Libre Baskerville',
        weights: [400, 500, 600, 700],
        italics: [400, 500, 600, 700]
    },
    {
        family: 'Libre Franklin',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Literata',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: [200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Lora',
        weights: [400, 500, 600, 700],
        italics: [400, 500, 600, 700]
    },
    {
        family: 'Manrope',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: []
    },
    {
        family: 'Newsreader',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: [200, 300, 400, 500, 600, 700, 800]
    },
    {
        family: 'Nunito',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: [200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'Oswald', weights: [200, 300, 400, 500, 600, 700], italics: [] },
    {
        family: 'Outfit',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: []
    },
    {
        family: 'Playfair Display',
        weights: [400, 500, 600, 700, 800, 900],
        italics: [400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Plus Jakarta Sans',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: [200, 300, 400, 500, 600, 700, 800]
    },
    {
        family: 'Public Sans',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'Quicksand', weights: [300, 400, 500, 600, 700], italics: [] },
    {
        family: 'Rubik',
        weights: [300, 400, 500, 600, 700, 800, 900],
        italics: [300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Schibsted Grotesk',
        weights: [400, 500, 600, 700, 800, 900],
        italics: [400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Sora',
        weights: [100, 200, 300, 400, 500, 600, 700, 800],
        italics: []
    },
    {
        family: 'Source Sans 3',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: [200, 300, 400, 500, 600, 700, 800, 900]
    },
    {
        family: 'Source Serif 4',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: [200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'Space Mono', weights: [400, 700], italics: [400, 700] },
    {
        family: 'Spectral',
        weights: [200, 300, 400, 500, 600, 700, 800],
        italics: [200, 300, 400, 500, 600, 700, 800]
    },
    { family: 'Syne', weights: [400, 500, 600, 700, 800], italics: [] },
    {
        family: 'Unbounded',
        weights: [200, 300, 400, 500, 600, 700, 800, 900],
        italics: []
    },
    {
        family: 'Work Sans',
        weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
        italics: [100, 200, 300, 400, 500, 600, 700, 800, 900]
    },
    { family: 'Young Serif', weights: [400], italics: [] },
    {
        family: 'Zilla Slab',
        weights: [300, 400, 500, 600, 700],
        italics: [300, 400, 500, 600, 700]
    }
];

const CSS_ORIGIN = 'https://fonts.googleapis.com';
const FILE_ORIGIN = 'https://fonts.gstatic.com';

/** What the app's own theme fonts cover too. Other scripts fall through to Noto Sans. */
const SUBSETS: readonly string[] = ['latin', 'latin-ext'];

const REQUEST: RequestInit = {
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
};

export interface GoogleFontChoice {
    family: string;
    weight: number;
    style: 'normal' | 'italic';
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

/** The subset files a Google Fonts stylesheet lists. Files anywhere but on Google's font host are ignored. */
export function parseGoogleFontCss(
    css: string
): { url: string; unicodeRange: string }[] {
    return [
        ...css.matchAll(/\/\* ([a-z-]+) \*\/\s*@font-face\s*\{([^}]*)\}/g)
    ].flatMap(([, subset, body]) => {
        const url = /url\(([^)]+)\)\s*format\(['"]woff2['"]\)/.exec(body)?.[1];
        const unicodeRange = /unicode-range:\s*([^;]+);/.exec(body)?.[1];
        if (!SUBSETS.includes(subset) || !url || !unicodeRange) return [];
        if (!url.startsWith(`${FILE_ORIGIN}/`)) return [];
        return [{ url, unicodeRange: unicodeRange.trim() }];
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
        const subsets = parseGoogleFontCss(await sheet.text());
        if (subsets.length === 0) {
            return `Google Fonts has no usable file for ${choice.family}.`;
        }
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
            uploads.push({ font: { ...choice, unicodeRange }, file });
        }
        return uploads;
    } catch {
        return 'Google Fonts could not be reached. Check the connection, or add a WOFF2 file instead.';
    }
}
