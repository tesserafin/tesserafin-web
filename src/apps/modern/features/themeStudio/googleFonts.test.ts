import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    downloadGoogleFont,
    GOOGLE_FONTS,
    googleFontCssUrl,
    parseGoogleFontCss
} from './googleFonts';
import { createDraft, draftReducer, initHistory } from './draftState';
import { getOfficialSource } from './officialSources';

const face = (subset: string, url: string, range: string) =>
    `/* ${subset} */\n@font-face {\n  font-family: 'Lora';\n  src: url(${url}) format('woff2');\n  unicode-range: ${range};\n}\n`;

const SHEET =
    face('cyrillic', 'https://fonts.gstatic.com/s/c.woff2', 'U+0301') +
    face('latin-ext', 'https://fonts.gstatic.com/s/e.woff2', 'U+0100-02BA') +
    face('latin', 'https://fonts.gstatic.com/s/l.woff2', 'U+0000-00FF, U+0131');

const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1]);

afterEach(() => vi.unstubAllGlobals());

describe('Google Fonts in the Theme Studio', () => {
    it('lists families once, with names the package format accepts', () => {
        const names = GOOGLE_FONTS.map(({ family }) => family);
        expect(new Set(names).size).toBe(names.length);
        for (const { family, weights } of GOOGLE_FONTS) {
            expect(family).toMatch(/^[A-Za-z][A-Za-z0-9 -]{0,39}$/);
            expect(weights.length).toBeGreaterThan(0);
        }
    });

    it('asks for one face', () => {
        expect(
            googleFontCssUrl({
                family: 'DM Sans',
                weight: 500,
                style: 'italic'
            })
        ).toBe(
            'https://fonts.googleapis.com/css2?family=DM%20Sans:ital,wght@1,500&display=swap'
        );
    });

    it('keeps the Latin subsets, and only files on the font host', () => {
        expect(parseGoogleFontCss(SHEET).map(({ url }) => url)).toEqual([
            'https://fonts.gstatic.com/s/e.woff2',
            'https://fonts.gstatic.com/s/l.woff2'
        ]);
        expect(
            parseGoogleFontCss(
                face('latin', 'https://evil.example/l.woff2', 'U+0000-00FF')
            )
        ).toEqual([]);
    });

    it('downloads without cookies or referrer, as one undoable edit', async () => {
        const fetchMock = vi.fn(async (url: string, _init: RequestInit) =>
            url.includes('css2') ? new Response(SHEET) : new Response(WOFF2)
        );
        vi.stubGlobal('fetch', fetchMock);
        const fonts = await downloadGoogleFont({
            family: 'Lora',
            weight: 400,
            style: 'normal'
        });
        if (typeof fonts === 'string') throw new Error(fonts);
        expect(fetchMock).toHaveBeenCalledTimes(3);
        for (const [, init] of fetchMock.mock.calls) {
            expect(init).toMatchObject({
                credentials: 'omit',
                referrerPolicy: 'no-referrer'
            });
        }

        const source = getOfficialSource('official.glass');
        if (!source) throw new Error('official.glass missing');
        const start = initHistory(createDraft(source, 'T', 'A'));
        const added = draftReducer(start, { type: 'add-fonts', fonts });
        expect(added?.past).toHaveLength(1);
        expect(added?.present.manifest.fonts?.map(({ file }) => file)).toEqual([
            'fonts/lora-400.woff2',
            'fonts/lora-400-2.woff2'
        ]);
        // Adding the same face again replaces it; removing it takes both subset files.
        const again = draftReducer(added, { type: 'add-fonts', fonts });
        expect(again?.present.manifest.fonts).toHaveLength(2);
        const removed = draftReducer(again, { type: 'remove-font', index: 1 });
        expect(removed?.present.manifest.fonts).toBeUndefined();
        expect(removed?.present.files).toEqual({});
    });

    it('explains a failure and never lets a non-font in', async () => {
        const choice = {
            family: 'Lora',
            weight: 400,
            style: 'normal'
        } as const;
        vi.stubGlobal('fetch', async () => {
            throw new TypeError('offline');
        });
        expect(await downloadGoogleFont(choice)).toContain(
            'could not be reached'
        );
        vi.stubGlobal(
            'fetch',
            async (url: string) =>
                new Response(url.includes('css2') ? SHEET : '<html>')
        );
        expect(typeof (await downloadGoogleFont(choice))).toBe('string');
    });
});
