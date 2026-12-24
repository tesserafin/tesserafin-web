import { describe, expect, it } from 'vitest';

import glass from '../../../tesserafin-design/themes/glass/tokens.json';
import type { TesserafinTokens } from '../../ui/tokens/types';
import { opaqueSurfaces, tokenCss } from './themeCss';

const tokens = glass as TesserafinTokens;
const THEME = '[data-rf-theme="local.mine"]';

const css = (
    profiles: Parameters<typeof tokenCss>[0]['profiles'],
    modes: ('dark' | 'light')[] = ['dark', 'light']
) => tokenCss({ id: 'local.mine', modes, profiles }, tokens);

/** The blocks of a media query, in order, on one line each. */
const inMedia = (text: string, media: string) =>
    text
        .split(`@media (${media}) {\n`)
        .slice(1)
        .map((rest) => rest.split('\n}')[0].replace(/\s+/g, ' ').trim());

describe('tokenCss', () => {
    it('gives the colours of the second mode alone in a block of their own', () => {
        const [first, second] = css({}).split(`${THEME}[data-rf-mode="light"]`);
        expect(first).toContain(
            `--rf-color-background: ${tokens.color.dark?.background};`
        );
        expect(first).toContain('--rf-spacing-md');
        expect(second).toContain(
            `--rf-color-background: ${tokens.color.light?.background};`
        );
        expect(second.split('}')[0]).not.toContain('--rf-spacing');
    });

    it('draws a theme that is only light without waiting for the mode', () => {
        const text = css({}, ['light']);
        expect(text).toContain(
            `--rf-color-background: ${tokens.color.light?.background};`
        );
        expect(text).not.toContain('data-rf-mode');
    });

    it('applies a profile where it is meant, for the modes it speaks of', () => {
        const text = css({
            compact: { spacing: { md: '8px' } },
            remote: { spacing: { md: '20px' } },
            touch: { color: { light: { primary: '#123456' } } }
        });
        expect(inMedia(text, 'width < 600px')).toEqual([
            `${THEME} { --rf-spacing-md: 8px; }`
        ]);
        expect(text).toContain(
            `:where(.layout-tv)${THEME} {\n    --rf-spacing-md: 20px;\n}`
        );
        expect(inMedia(text, 'pointer: coarse')).toEqual([
            `${THEME}[data-rf-mode="light"] { --rf-color-primary: #123456; }`
        ]);
    });

    it('puts what a person asked for after what suits their screen', () => {
        const text = css({
            reducedMotion: { density: 'spacious' },
            lowPower: { density: 'compact' },
            pointer: { density: 'comfortable' }
        });
        const order = [
            'pointer: fine',
            'update: slow',
            'prefers-reduced-transparency',
            'prefers-reduced-motion'
        ].map((media) => text.indexOf(media));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(order).not.toContain(-1);
    });

    it('makes the surfaces opaque under reduced transparency, unless the theme says otherwise', () => {
        const media = 'prefers-reduced-transparency: reduce';
        const [dark, light] = inMedia(css({}), media);
        expect(dark).toContain('--rf-color-surface: rgb(');
        expect(light).toContain('--rf-color-surface: rgb(247, 249, 252);');

        const own = inMedia(
            css({
                reducedTransparency: { color: { light: { surface: '#fff' } } }
            }),
            media
        );
        expect(own.at(-1)).toBe(
            `${THEME}[data-rf-mode="light"] { --rf-color-surface: #fff; }`
        );
    });
});

describe('opaqueSurfaces', () => {
    it('leaves a surface that is already opaque alone', () => {
        const dark = tokens.color.dark!;
        const opaque = {
            ...dark,
            background: '#000000',
            surface: '#111111',
            surfaceRaised: 'rgb(1, 2, 3)',
            surfaceVariant: 'rgba(255, 255, 255, 0.5)'
        };
        expect(opaqueSurfaces({ dark: opaque })).toEqual({
            dark: { surfaceVariant: 'rgb(128, 128, 128)' }
        });
    });
});
