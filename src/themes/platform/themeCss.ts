/**
 * A theme's tokens as CSS. The official themes go through here when the app is built, anyone else's
 * when it is shown.
 *
 * Two attributes select a theme: `data-rf-theme` and `data-rf-mode`. They are on `<html>`, and on any
 * element that shows a piece of a theme that is not the active one.
 */

// Full paths: the build of the official themes runs this module in Node.
import {
    compositeOver,
    parseColor
} from '../../../tesserafin-design/scripts/contrast.mjs';
import { toCustomProperties } from '../../ui/tokens/projectTokens.ts';
import type {
    TesserafinColorGroup,
    TesserafinTokens,
    TokensOverride
} from '../../ui/tokens/types.ts';
import type { ThemeManifest, ThemeMode, ThemeProfileName } from './contract.ts';

/**
 * Where each profile applies. The order counts: the last one wins, so that what a person asked of
 * their system is above what suits their screen. The widths are Android's window size classes.
 */
const PROFILES: Readonly<
    Record<ThemeProfileName, { media?: string; root?: string }>
> = {
    pointer: { media: '(hover: hover) and (pointer: fine)' },
    touch: { media: '(pointer: coarse)' },
    compact: { media: '(width < 600px)' },
    medium: { media: '(600px <= width < 840px)' },
    expanded: { media: '(width >= 840px)' },
    // The layout for a television, whatever chose it. `:where()`: no stronger than the others.
    remote: { root: ':where(.layout-tv)' },
    lowPower: { media: '(update: slow)' },
    reducedTransparency: { media: '(prefers-reduced-transparency: reduce)' },
    // Their system says it, or they did: `themes/motionChoice.ts`.
    reducedMotion: { root: ':where([data-rf-reduced-motion])' }
};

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

type Identity = Pick<ThemeManifest, 'id' | 'modes'>;

/**
 * The first block holds everything that does not depend on a mode and the colours of the base mode,
 * the second one the colours of the other mode. A block with nothing to say is left out.
 */
function modeBlocks(
    { id, modes }: Identity,
    tokens: TokensOverride,
    root = ''
): string[] {
    const base = baseMode(modes);
    const selector = `${root}[data-rf-theme="${id}"]`;
    return [base, ...modes.filter((mode) => mode !== base)].flatMap((mode) => {
        const properties = toCustomProperties(
            mode === base ? tokens : { color: tokens.color },
            mode
        );
        return Object.keys(properties).length === 0
            ? []
            : cssBlock(
                  mode === base
                      ? selector
                      : `${selector}[data-rf-mode="${mode}"]`,
                  properties
              );
    });
}

const SURFACES = ['surface', 'surfaceRaised', 'surfaceVariant'] as const;

/**
 * The translucent surfaces of a theme with the page mixed in: what they look like, without what is
 * behind them.
 */
export function opaqueSurfaces(
    color: TesserafinTokens['color']
): TokensOverride['color'] {
    const opaque = (colors: TesserafinColorGroup) =>
        Object.fromEntries(
            SURFACES.flatMap((name) => {
                const surface = parseColor(colors[name]);
                const page = parseColor(colors.background);
                return !surface || !page || surface[3] === 1
                    ? []
                    : [
                          [
                              name,
                              `rgb(${compositeOver(surface, page).slice(0, 3).map(Math.round).join(', ')})`
                          ]
                      ];
            })
        );
    return Object.fromEntries(
        Object.entries(color).map(([mode, colors]) => [mode, opaque(colors)])
    );
}

/** The least a text may be on a television: 23px and 26px of 1080, where the smallest texts are 19px. */
const FAR_TEXT = { xs: '0.85rem', sm: '0.95rem', md: '1rem' } as const;

/**
 * A length drawn for a desk, on a screen across the room. Text there follows the height of the screen
 * (`styles/fonts.scss`), and pixels do not: in `rem` a card stays in proportion with its title, one and
 * a half times its size on 1080 lines. `999px` is not a length, it is a way to say round.
 */
const fromAfar = (value: string) =>
    value.replace(/^(\d*\.?\d+)px$/, (length, pixels) =>
        Number(pixels) < 999 ? `${Number((pixels / 18).toFixed(3))}rem` : length
    );

const lengthsFromAfar = <T extends object>(group: T): Partial<T> =>
    Object.fromEntries(
        Object.entries(group).flatMap(([name, value]) =>
            typeof value === 'string' && fromAfar(value) !== value
                ? [[name, fromAfar(value)]]
                : []
        )
    ) as Partial<T>;

/** What a television changes in any theme, before the theme has its own say. */
function seenFromAfar(tokens: TesserafinTokens): TokensOverride {
    const { fontSize } = tokens.typography;
    return {
        typography: {
            fontSize: Object.fromEntries(
                Object.entries(FAR_TEXT).map(([step, least]) => [
                    step,
                    `max(${fontSize[step as keyof typeof FAR_TEXT]}, ${least})`
                ])
            )
        },
        shape: { radius: lengthsFromAfar(tokens.shape.radius) },
        spacing: lengthsFromAfar(tokens.spacing),
        focus: lengthsFromAfar(tokens.focus),
        size: lengthsFromAfar(tokens.size)
    };
}

/** What is worked out for a profile. What the theme says of it comes after. */
const WORKED_OUT: Partial<
    Record<ThemeProfileName, (tokens: TesserafinTokens) => TokensOverride>
> = {
    remote: seenFromAfar,
    reducedTransparency: ({ color }) => ({ color: opaqueSurfaces(color) })
};

/** The tokens of a theme, and what its profiles change in them. */
export function tokenCss(
    theme: Identity & Pick<ThemeManifest, 'profiles'>,
    tokens: TesserafinTokens
): string {
    const profiles = Object.entries(PROFILES).flatMap(
        ([name, { media, root }]) =>
            [
                WORKED_OUT[name as ThemeProfileName]?.(tokens) ?? {},
                theme.profiles?.[name as ThemeProfileName] ?? {}
            ]
                .flatMap((override) => modeBlocks(theme, override, root))
                .map((block) =>
                    media
                        ? `@media ${media} {\n${block.replace(/^(?=.)/gm, '    ')}}\n`
                        : block
                )
    );
    return [...modeBlocks(theme, tokens), ...profiles].join('\n');
}
