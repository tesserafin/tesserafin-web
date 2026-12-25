/* Generated from tesserafin-design/themes by `npm run generate:tokens`: do not edit. */

import type { TesserafinTokens } from 'ui/tokens/types';

import type { ThemeManifest } from '../platform/contract';
import classicManifest from '../../../tesserafin-design/themes/classic/theme.json';
import classicTokens from '../../../tesserafin-design/themes/classic/tokens.json';
import editionManifest from '../../../tesserafin-design/themes/edition/theme.json';
import editionTokens from '../../../tesserafin-design/themes/edition/tokens.json';
import editionCss from '../../../tesserafin-design/themes/edition/theme.css?raw';
import cinemaManifest from '../../../tesserafin-design/themes/cinema/theme.json';
import cinemaTokens from '../../../tesserafin-design/themes/cinema/tokens.json';
import cinemaCss from '../../../tesserafin-design/themes/cinema/theme.css?raw';
import vibrantManifest from '../../../tesserafin-design/themes/vibrant/theme.json';
import vibrantTokens from '../../../tesserafin-design/themes/vibrant/tokens.json';
import vibrantCss from '../../../tesserafin-design/themes/vibrant/theme.css?raw';
import glassManifest from '../../../tesserafin-design/themes/glass/theme.json';
import glassTokens from '../../../tesserafin-design/themes/glass/tokens.json';
import glassCss from '../../../tesserafin-design/themes/glass/theme.css?raw';
import classicFile0 from '../../../tesserafin-design/themes/classic/fonts/figtree-400-latin.woff2';
import classicFile1 from '../../../tesserafin-design/themes/classic/fonts/figtree-400-latin-ext.woff2';
import classicFile2 from '../../../tesserafin-design/themes/classic/fonts/figtree-500-latin.woff2';
import classicFile3 from '../../../tesserafin-design/themes/classic/fonts/figtree-500-latin-ext.woff2';
import classicFile4 from '../../../tesserafin-design/themes/classic/fonts/figtree-700-latin.woff2';
import classicFile5 from '../../../tesserafin-design/themes/classic/fonts/figtree-700-latin-ext.woff2';
import editionFile0 from '../../../tesserafin-design/themes/edition/fonts/newsreader-400-latin.woff2';
import editionFile1 from '../../../tesserafin-design/themes/edition/fonts/newsreader-400-latin-ext.woff2';
import editionFile2 from '../../../tesserafin-design/themes/edition/fonts/newsreader-500-latin.woff2';
import editionFile3 from '../../../tesserafin-design/themes/edition/fonts/newsreader-500-latin-ext.woff2';
import editionFile4 from '../../../tesserafin-design/themes/edition/fonts/newsreader-400-italic-latin.woff2';
import editionFile5 from '../../../tesserafin-design/themes/edition/fonts/newsreader-400-italic-latin-ext.woff2';
import cinemaFile0 from '../../../tesserafin-design/themes/cinema/fonts/big-shoulders-display-800-latin.woff2';
import cinemaFile1 from '../../../tesserafin-design/themes/cinema/fonts/big-shoulders-display-800-latin-ext.woff2';
import vibrantFile0 from '../../../tesserafin-design/themes/vibrant/fonts/yatra-one-400-devanagari.woff2';
import vibrantFile1 from '../../../tesserafin-design/themes/vibrant/fonts/yatra-one-400-latin-ext.woff2';
import vibrantFile2 from '../../../tesserafin-design/themes/vibrant/fonts/yatra-one-400-latin.woff2';
import vibrantFile3 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-400-devanagari.woff2';
import vibrantFile4 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-400-latin-ext.woff2';
import vibrantFile5 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-400-latin.woff2';
import vibrantFile6 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-600-devanagari.woff2';
import vibrantFile7 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-600-latin-ext.woff2';
import vibrantFile8 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-600-latin.woff2';
import vibrantFile9 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-800-devanagari.woff2';
import vibrantFile10 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-800-latin-ext.woff2';
import vibrantFile11 from '../../../tesserafin-design/themes/vibrant/fonts/mukta-800-latin.woff2';

export interface OfficialSource {
    manifest: ThemeManifest;
    tokens: TesserafinTokens;
    /** The theme's own CSS, as its author wrote it. */
    css: string;
    /** Path in the theme's package to the address the app serves the file at. */
    files: Readonly<Record<string, string>>;
}

const SOURCES: readonly OfficialSource[] = [
    {
        manifest: classicManifest as ThemeManifest,
        tokens: classicTokens as TesserafinTokens,
        css: '',
        files: {
            'fonts/figtree-400-latin.woff2': classicFile0,
            'fonts/figtree-400-latin-ext.woff2': classicFile1,
            'fonts/figtree-500-latin.woff2': classicFile2,
            'fonts/figtree-500-latin-ext.woff2': classicFile3,
            'fonts/figtree-700-latin.woff2': classicFile4,
            'fonts/figtree-700-latin-ext.woff2': classicFile5
        }
    },
    {
        manifest: editionManifest as ThemeManifest,
        tokens: editionTokens as TesserafinTokens,
        css: editionCss,
        files: {
            'fonts/newsreader-400-latin.woff2': editionFile0,
            'fonts/newsreader-400-latin-ext.woff2': editionFile1,
            'fonts/newsreader-500-latin.woff2': editionFile2,
            'fonts/newsreader-500-latin-ext.woff2': editionFile3,
            'fonts/newsreader-400-italic-latin.woff2': editionFile4,
            'fonts/newsreader-400-italic-latin-ext.woff2': editionFile5
        }
    },
    {
        manifest: cinemaManifest as ThemeManifest,
        tokens: cinemaTokens as TesserafinTokens,
        css: cinemaCss,
        files: {
            'fonts/big-shoulders-display-800-latin.woff2': cinemaFile0,
            'fonts/big-shoulders-display-800-latin-ext.woff2': cinemaFile1
        }
    },
    {
        manifest: vibrantManifest as ThemeManifest,
        tokens: vibrantTokens as TesserafinTokens,
        css: vibrantCss,
        files: {
            'fonts/yatra-one-400-devanagari.woff2': vibrantFile0,
            'fonts/yatra-one-400-latin-ext.woff2': vibrantFile1,
            'fonts/yatra-one-400-latin.woff2': vibrantFile2,
            'fonts/mukta-400-devanagari.woff2': vibrantFile3,
            'fonts/mukta-400-latin-ext.woff2': vibrantFile4,
            'fonts/mukta-400-latin.woff2': vibrantFile5,
            'fonts/mukta-600-devanagari.woff2': vibrantFile6,
            'fonts/mukta-600-latin-ext.woff2': vibrantFile7,
            'fonts/mukta-600-latin.woff2': vibrantFile8,
            'fonts/mukta-800-devanagari.woff2': vibrantFile9,
            'fonts/mukta-800-latin-ext.woff2': vibrantFile10,
            'fonts/mukta-800-latin.woff2': vibrantFile11
        }
    },
    {
        manifest: glassManifest as ThemeManifest,
        tokens: glassTokens as TesserafinTokens,
        css: glassCss,
        files: {}
    }
];

export default SOURCES;
