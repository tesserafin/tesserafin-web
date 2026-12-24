import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { ThemeManifest } from '../../src/themes/platform/contract';
import type { TesserafinTokens } from '../../src/ui/tokens/types';
import { buildThemes } from '../scripts/generate-web-tokens.mjs';

const THEMES = resolve(__dirname, '../themes');
const OUTPUT = resolve(__dirname, '../../src/themes/official');

const files = buildThemes();

const read = <T>(slug: string, file: string) =>
    JSON.parse(readFileSync(join(THEMES, slug, file), 'utf8')) as T;

/** The declarations of the block that starts with this selector. */
const block = (css: string, selector: string) =>
    css.split(`\n${selector} {\n`)[1]?.split('\n}')[0];

describe('the official themes, built for the web client', () => {
    it('are the ones in the repository', () => {
        expect(Object.keys(files).sort()).toEqual(readdirSync(OUTPUT).sort());
        for (const [file, text] of Object.entries(files)) {
            expect(readFileSync(join(OUTPUT, file), 'utf8'), file).toBe(text);
        }
    });

    it.each(readdirSync(THEMES))(
        'has the tokens, fonts and CSS of %s in one stylesheet',
        (slug) => {
            const manifest = read<ThemeManifest>(slug, 'theme.json');
            const tokens = read<TesserafinTokens>(slug, 'tokens.json');
            const css = files[`${manifest.id}.css`];
            const theme = `[data-rf-theme="${manifest.id}"]`;
            const [first, other] = manifest.modes;

            const base = block(css, theme);
            expect(base).toContain(
                `--rf-color-background: ${tokens.color[first]?.background};`
            );
            expect(base).toContain(
                `--rf-typography-font-size-md: ${tokens.typography.fontSize.md};`
            );
            // `blur(0)` still costs a layer of its own, `none` does not.
            expect(base).toContain(
                `--rf-backdrop-filter-md: ${tokens.blur.md === '0' ? 'none' : `blur(${tokens.blur.md})`};`
            );
            if (other) {
                const second = block(css, `${theme}[data-rf-mode="${other}"]`);
                expect(second).toContain(
                    `--rf-color-background: ${tokens.color[other]?.background};`
                );
                expect(second).not.toContain('--rf-spacing');
            }

            expect(css.match(/@font-face/g) ?? []).toHaveLength(
                manifest.fonts?.length ?? 0
            );
        }
    );

    it('are all the folders of `themes/`', () => {
        const stylesheets = Object.keys(files).filter((file) =>
            file.endsWith('.css')
        );
        expect(stylesheets.sort()).toEqual(
            readdirSync(THEMES)
                .map(
                    (slug) =>
                        `${read<ThemeManifest>(slug, 'theme.json').id}.css`
                )
                .sort()
        );
    });

    it('compiles the CSS of a theme under a scope that yields to copies and protected surfaces', () => {
        expect(files['official.cinema.css']).toContain(
            ':root[data-rf-theme="official.cinema"]:not([data-rf-local-theme]):not([data-rf-account-theme]):not([data-rf-protected])'
        );
    });
});
