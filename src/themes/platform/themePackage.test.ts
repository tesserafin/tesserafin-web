import { describe, expect, it, vi } from 'vitest';

import type { ThemeManifest } from './contract';
import { mountPackage } from './packageRuntime';
import {
    PACKAGE_LIMITS,
    assetProperty,
    decodeBase64,
    encodeBase64,
    registeredFamily,
    rewriteFontStack,
    sniffMime,
    toPackageFile,
    validatePackage,
    type ThemePackageFile
} from './themePackage';
import { compileWebSource } from './webSource';

const bytes = (...parts: Array<string | number[]>) =>
    new Uint8Array(
        parts.flatMap((part) =>
            typeof part === 'string'
                ? [...part].map((c) => c.charCodeAt(0))
                : part
        )
    );

export const PNG = bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'rest'
);
export const WOFF2 = bytes('wOF2', 'rest');
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0]);
const WEBP = bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 ');
const AVIF = bytes([0, 0, 0, 0x1c], 'ftypavif');
const SVG = bytes(
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
);

const file = (path: string, data: Uint8Array): ThemePackageFile => {
    const checked = toPackageFile(path, data);
    if ('message' in checked) throw new Error(checked.message);
    return checked;
};

const manifest = (extra: Partial<ThemeManifest> = {}) =>
    ({ id: 'local.test', ...extra }) as unknown as ThemeManifest;

describe('theme package files', () => {
    it('identifies files by their bytes only', () => {
        expect(sniffMime(PNG)).toBe('image/png');
        expect(sniffMime(JPEG)).toBe('image/jpeg');
        expect(sniffMime(WEBP)).toBe('image/webp');
        expect(sniffMime(AVIF)).toBe('image/avif');
        expect(sniffMime(WOFF2)).toBe('font/woff2');
        expect(sniffMime(SVG)).toBeNull();
        expect(sniffMime(bytes('GIF89a'))).toBeNull();
        expect(sniffMime(bytes('wOFF'))).toBeNull();
    });

    it('refuses SVG whatever it is called', () => {
        const result = toPackageFile('assets/logo.png', SVG);
        expect('message' in result && result.message).toContain(
            'SVG is not accepted'
        );
    });

    it('refuses paths that could leave the package', () => {
        for (const path of [
            '../x.png',
            '/x.png',
            'a//b.png',
            'https://x/y.png',
            'a/../b.png'
        ]) {
            expect('message' in toPackageFile(path, PNG)).toBe(true);
        }
    });

    it('refuses oversized files', () => {
        const big = new Uint8Array(PACKAGE_LIMITS.fontBytes + 1);
        big.set(WOFF2);
        expect('message' in toPackageFile('fonts/a.woff2', big)).toBe(true);
    });

    it('round-trips through base64 and refuses non-base64', () => {
        const data = new Uint8Array(70_000).map((_, i) => i % 256);
        expect(decodeBase64(encodeBase64(data))).toEqual(data);
        expect(decodeBase64('not base64!')).toBeNull();
    });
});

describe('validatePackage', () => {
    it('accepts a package holding exactly what its manifest names', () => {
        const m = manifest({
            assets: { backdrop: 'assets/backdrop.png' },
            fonts: [{ family: 'Newsreader', file: 'fonts/newsreader.woff2' }]
        });
        expect(
            validatePackage(m, {
                'assets/backdrop.png': file('assets/backdrop.png', PNG),
                'fonts/newsreader.woff2': file('fonts/newsreader.woff2', WOFF2)
            })
        ).toEqual([]);
    });

    it('reports missing, unused and mistyped files', () => {
        const m = manifest({
            assets: {
                logo: 'assets/logo.png',
                backdrop: 'assets/backdrop.png'
            },
            fonts: [{ family: 'Newsreader', file: 'fonts/newsreader.woff2' }]
        });
        const messages = validatePackage(m, {
            'assets/logo.png': file('assets/logo.png', WOFF2),
            'fonts/newsreader.woff2': file('fonts/newsreader.woff2', PNG),
            'extra.png': file('extra.png', PNG)
        }).map((issue) => issue.message);
        expect(messages).toEqual(
            expect.arrayContaining([
                expect.stringContaining('used as an image but is a font'),
                expect.stringContaining('used as a font but is not a WOFF2'),
                expect.stringContaining('"extra.png" is not used'),
                expect.stringContaining(
                    '"assets/backdrop.png", which is not in the package'
                )
            ])
        );
    });

    it('re-sniffs stored files instead of trusting their recorded type', () => {
        const m = manifest({ assets: { logo: 'assets/logo.png' } });
        const forged = {
            path: 'assets/logo.png',
            mime: 'image/png' as const,
            bytes: SVG
        };
        expect(
            validatePackage(m, { 'assets/logo.png': forged })[0].message
        ).toContain('SVG');
    });

    it('keeps images off the protected sign-in page and out of browser chrome', () => {
        const m = manifest({
            assets: { loginBackdrop: 'assets/a.png', favicon: 'assets/b.png' }
        });
        const messages = validatePackage(m, {
            'assets/a.png': file('assets/a.png', PNG),
            'assets/b.png': file('assets/b.png', PNG)
        }).map((issue) => issue.message);
        expect(messages.join('\n')).toContain('protected surface');
        expect(messages.join('\n')).toContain('favicon role is not used');
    });

    it('caps the number of fonts and refuses duplicate faces', () => {
        const fonts = Array.from(
            { length: PACKAGE_LIMITS.fonts + 1 },
            (_, i) => ({
                family: 'Same',
                file: `fonts/f${i}.woff2`
            })
        );
        const messages = validatePackage(manifest({ fonts })).map(
            (issue) => issue.message
        );
        expect(messages.join('\n')).toContain(
            `${PACKAGE_LIMITS.fonts} fonts at most`
        );
        expect(messages.join('\n')).toContain('declared twice');
    });
});

describe('fonts and asset names', () => {
    it('names asset properties after their role', () => {
        expect(assetProperty('placeholderPoster')).toBe(
            '--rf-asset-placeholder-poster'
        );
        expect(assetProperty('backdrop')).toBe('--rf-asset-backdrop');
    });

    it('registers fonts under a name of the theme, and rewrites only whole stack entries', () => {
        const families = new Map([
            ['Newsreader', registeredFamily('local.my-theme', 'Newsreader')]
        ]);
        expect(families.get('Newsreader')).toBe(
            'rft-local-my-theme-newsreader'
        );
        expect(rewriteFontStack('"Newsreader", Georgia, serif', families)).toBe(
            '"rft-local-my-theme-newsreader", Georgia, serif'
        );
        expect(rewriteFontStack('Newsreader Display, serif', families)).toBe(
            'Newsreader Display, serif'
        );
    });

    it('points theme CSS at the registered family', () => {
        const families = new Map([['Newsreader', 'rft-local-t-newsreader']]);
        const result = compileWebSource(
            '[data-rf-slot="media-card"] { font-family: "Newsreader", serif; }',
            ':root',
            { families }
        );
        expect(result.ok && result.css).toContain(
            '"rft-local-t-newsreader", serif'
        );
    });
});

describe('mountPackage', () => {
    it('exposes images as renderer-made URLs under the scope, and releases them', () => {
        const created: string[] = [];
        const revoked: string[] = [];
        vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
            created.push(`blob:test/${created.length}`);
            return created[created.length - 1];
        });
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) =>
            revoked.push(url)
        );

        const m = manifest({
            assets: {
                backdrop: 'assets/backdrop.png',
                loginBackdrop: 'assets/backdrop.png'
            }
        });
        const mounted = mountPackage(
            'local.test',
            m,
            { 'assets/backdrop.png': file('assets/backdrop.png', PNG) },
            ':root[x]:not([data-rf-protected])'
        );
        expect(mounted.css).toBe(
            ':root[x]:not([data-rf-protected]) {\n    --rf-asset-backdrop: url("blob:test/0");\n}\n'
        );
        // `loginBackdrop` is never bound, even when its file is present.
        expect(created).toHaveLength(1);
        mounted.dispose();
        expect(revoked).toEqual(created);
        vi.restoreAllMocks();
    });

    it('registers fonts and redeclares font tokens that name them, under the scope only', () => {
        const added: unknown[] = [];
        const deleted: unknown[] = [];
        class FakeFontFace {
            loaded = Promise.resolve();
            constructor(
                readonly family: string,
                readonly source: ArrayBuffer,
                readonly descriptors: FontFaceDescriptors
            ) {}
        }
        vi.stubGlobal('FontFace', FakeFontFace);
        const doc = {
            fonts: {
                add: (f: unknown) => added.push(f),
                delete: (f: unknown) => deleted.push(f)
            }
        } as unknown as Document;

        const m = manifest({
            fonts: [
                {
                    family: 'Newsreader',
                    weight: 600,
                    style: 'italic',
                    file: 'fonts/n.woff2'
                }
            ]
        });
        const mounted = mountPackage(
            'local.test',
            m,
            { 'fonts/n.woff2': file('fonts/n.woff2', WOFF2) },
            ':root[x]',
            {
                '--rf-typography-font-family-base': '"Newsreader", serif',
                '--rf-typography-font-family-mono': 'monospace'
            },
            doc
        );
        expect(added).toHaveLength(1);
        const face = added[0] as FakeFontFace;
        expect(face.family).toBe('rft-local-test-newsreader');
        expect(face.descriptors).toMatchObject({
            weight: '600',
            style: 'italic'
        });
        expect(mounted.css).toContain(
            '--rf-typography-font-family-base: "rft-local-test-newsreader", serif;'
        );
        expect(mounted.css).not.toContain('font-family-mono');
        mounted.dispose();
        expect(deleted).toEqual(added);
        vi.unstubAllGlobals();
    });
});
