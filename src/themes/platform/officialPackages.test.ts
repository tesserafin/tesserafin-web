import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { ThemeManifest } from './contract';
import {
    type ThemePackageFile,
    toPackageFile,
    validatePackage
} from './themePackage';
import { validateManifest } from './validateManifest';
import { compileWebSource, officialThemeScope } from './webSource';

const THEMES = resolve(process.cwd(), 'tesserafin-design/themes');
const TOKENS = resolve(process.cwd(), 'src/ui/tokens');

const read = (slug: string) =>
    JSON.parse(
        readFileSync(join(THEMES, slug, 'theme.json'), 'utf8')
    ) as ThemeManifest;

function packageOf(slug: string): Record<string, ThemePackageFile> {
    const dir = join(THEMES, slug, 'fonts');
    let names: string[] = [];
    try {
        names = readdirSync(dir).filter((name) => name !== 'OFL.txt');
    } catch {
        // A theme without fonts has no such folder.
    }
    return Object.fromEntries(
        names.map((name) => {
            const path = `fonts/${name}`;
            const file = toPackageFile(
                path,
                new Uint8Array(readFileSync(join(dir, name)))
            );
            if ('message' in file) throw new Error(`${slug}: ${file.message}`);
            return [path, file];
        })
    );
}

describe.each(readdirSync(THEMES))('official theme package: %s', (slug) => {
    const manifest = read(slug);

    it('is valid, and holds exactly the files its manifest names', () => {
        expect(validateManifest(manifest).issues).toEqual([]);
        expect(validatePackage(manifest, packageOf(slug))).toEqual([]);
    });

    it('ships the licence of its fonts, and generated files that match', () => {
        if (!manifest.fonts) return;
        expect(
            readFileSync(join(THEMES, slug, 'fonts/OFL.txt'), 'utf8')
        ).toContain('SIL OPEN FONT LICENSE');
        const css = readFileSync(
            join(TOKENS, `${manifest.id}.fonts.css`),
            'utf8'
        );
        const isDefault = manifest.id === 'official.classic';
        const files = isDefault
            ? ''
            : readFileSync(join(TOKENS, `${manifest.id}.files.ts`), 'utf8');
        for (const { file } of manifest.fonts) {
            expect(css).toContain(`/${slug}/${file}"`);
            if (!isDefault) expect(files).toContain(`'${file}': file`);
        }
    });

    it('compiles its own CSS under a scope that yields to copies and protected surfaces', () => {
        const source = manifest.renderers?.web?.source;
        if (source?.kind !== 'css') return;
        const result = compileWebSource(
            source.css,
            officialThemeScope(manifest.id)
        );
        expect(result.ok).toBe(true);
        expect(result.ok && result.css).toContain(
            `:root[data-rf-theme="${manifest.id}"]:not([data-rf-local-theme]):not([data-rf-account-theme]):not([data-rf-protected])`
        );
    });
});
