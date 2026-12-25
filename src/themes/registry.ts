import OFFICIAL_THEMES from './official';
import type { ShownTheme, ThemeMode, ThemeSummary } from './platform/contract';

/** The themes Tesserafin ships with, in the order people choose from: the first is the default. */
export { default as OFFICIAL_THEMES } from './official';

/** Light or dark, or whichever the device is in. */
export type ModeChoice = ThemeMode | 'auto';

/**
 * A choice of theme as it is kept: the id of an official theme, then after a colon how it is lit.
 * Without a mode, a theme is in the first of its own.
 */
export const themeChoice = (id: string, mode?: string): string =>
    mode ? `${id}:${mode}` : id;

/** The mode a choice asks for, whether or not its theme has it. */
export const modeOf = (choice: string): string | undefined =>
    choice.split(':')[1];

export function readChoice(
    choice: string
): { theme: ThemeSummary; mode: ModeChoice } | undefined {
    const [id] = choice.split(':');
    const mode = modeOf(choice);
    const theme = OFFICIAL_THEMES.find((official) => official.id === id);
    if (!theme) return undefined;
    const has = mode === 'auto' || theme.modes.includes(mode as ThemeMode);
    return { theme, mode: has ? (mode as ModeChoice) : theme.modes[0] };
}

export const DEFAULT_THEME_ID = OFFICIAL_THEMES[0].id;

/** Absent where there is no page: the themes of the Android client are built from this file. */
export const lightDevice = (): MediaQueryList | undefined =>
    globalThis.matchMedia?.('(prefers-color-scheme: light)');

const shown = new Map<string, ShownTheme>();

/**
 * An official theme as the page shows it, always the same object for the same look. A theme this
 * build does not have, for one stored by another version, stands for the default one.
 */
export function officialTheme(choice: string = DEFAULT_THEME_ID): ShownTheme {
    const { theme, mode } = (readChoice(choice) ??
        readChoice(DEFAULT_THEME_ID))!;
    const follows = mode === 'auto' && theme.modes.length > 1;
    let lit = mode === 'auto' ? theme.modes[0] : mode;
    if (follows) lit = lightDevice()?.matches ? 'light' : 'dark';
    const key = `${theme.id}:${lit}:${follows}`;
    let found = shown.get(key);
    if (!found) {
        found = {
            id: theme.id,
            mode: lit,
            background: theme.backgrounds[lit]!,
            presentation: theme.presentation,
            text: theme.text?.slots,
            ...(follows && { auto: theme.backgrounds })
        };
        shown.set(key, found);
    }
    return found;
}
