/**
 * A theme's tokens as CSS. The official themes go through here when the app is built, anyone else's
 * when it is shown.
 *
 * Two attributes select a theme: `data-rf-theme` and `data-rf-mode`. They are on `<html>`, and on any
 * element that shows a piece of a theme that is not the active one.
 */

// Full paths: the build of the official themes runs this module in Node.
import { toCustomProperties } from '../../ui/tokens/projectTokens.ts';
import type { TesserafinTokens } from '../../ui/tokens/types.ts';
import type { ThemeManifest } from './contract.ts';

export type ThemeMode = ThemeManifest['modes'][number];

export const cssBlock = (
    selector: string,
    properties: Readonly<Record<string, string>>
): string =>
    `${selector} {\n${Object.entries(properties)
        .map(([name, value]) => `    ${name}: ${value};\n`)
        .join('')}}\n`;

/** The mode a theme is drawn in unless `data-rf-mode` says otherwise. */
export const baseMode = (modes: readonly ThemeMode[]): ThemeMode =>
    modes.includes('dark') ? 'dark' : 'light';

/**
 * The first block holds everything that does not depend on a mode and the colours of the base mode,
 * the second one the colours of the other mode.
 */
export function tokenCss(
    { id, modes }: Pick<ThemeManifest, 'id' | 'modes'>,
    tokens: TesserafinTokens
): string {
    const base = baseMode(modes);
    const selector = `[data-rf-theme="${id}"]`;
    return [
        cssBlock(selector, toCustomProperties(tokens, base)),
        ...modes
            .filter((mode) => mode !== base)
            .map((mode) =>
                cssBlock(
                    `${selector}[data-rf-mode="${mode}"]`,
                    toCustomProperties({ color: tokens.color }, mode)
                )
            )
    ].join('\n');
}
