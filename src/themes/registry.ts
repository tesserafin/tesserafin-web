import OFFICIAL_THEMES from './official';
import type { ShownTheme } from './platform/contract';

/**
 * Single source of truth for the themes Tesserafin Web ships with (RFC-0005 §7.4).
 *
 * `src/hooks/useThemes.ts` offers the themes of `getSelectableThemeEntries()` (below), and
 * `officialTheme()` resolves a stored id. `experimental` entries are offered too, carrying a badge:
 * see that field's doc.
 */
export interface ThemeRegistryEntry {
    /**
     * Stable identifier: what a person's choice of theme is stored as.
     */
    id: string;
    /** Display name shown in theme pickers. */
    name: string;
    /** The colour of its pages. */
    color: string;
    /** The palette mode ('dark' | 'light') this entry renders in. */
    defaultMode: 'dark' | 'light';
    /**
     * The `--rf-*` design-token stylesheet this entry renders with, i.e. the value written to
     * `data-rf-theme` — defaulting to {@link id} when omitted.
     *
     * It exists because a theme's *modes* and its *registry entries* are not one-to-one here. Mode
     * is a per-entry property (`defaultMode`), and nothing in the app toggles light/dark
     * independently of theme identity. So a theme offering both modes offers them as two entries,
     * and the second one needs to select the same generated stylesheet as the first: `official.glass.light` renders
     * `[data-rf-theme="official.glass"][data-rf-mode="light"]`, a tier
     * `tesserafin-design/scripts/generate-web-tokens.mjs` already emits for every mode in
     * `theme.json#modes`.
     *
     * Declared explicitly rather than derived by stripping a `.light` suffix: a naming convention
     * that load-bearing would be an unpublished resolution rule, and this field is readable at the
     * one place it is decided. `officialTheme()` is the only consumer.
     */
    tokenThemeId?: string;
    /** True for themes shipped and maintained by the Tesserafin project. */
    builtin: boolean;
    /** True for the theme selected when the user has no saved preference. */
    default?: boolean;
    /**
     * True for a theme that is offered to users but is still stabilising: it is fully functional
     * and freely selectable, and the picker marks it as experimental so the choice is informed
     * (`hooks/useThemes.ts` → `DisplayPreferences.tsx`'s menu). A presentation marker only: it
     * never affects reachability.
     */
    experimental?: boolean;
}

export const THEME_REGISTRY: readonly ThemeRegistryEntry[] = [
    {
        id: 'official.classic',
        name: 'Tesserafin Classic',
        color: '#050e22',
        defaultMode: 'dark',
        builtin: true,
        default: true
    },
    {
        id: 'official.edition',
        name: 'Tesserafin Édition',
        color: '#171613',
        defaultMode: 'dark',
        builtin: true
    },
    {
        id: 'official.edition.light',
        name: 'Tesserafin Édition Light',
        color: '#f4efe4',
        defaultMode: 'light',
        // The light tier of the entry above, like `official.glass.light` below.
        tokenThemeId: 'official.edition',
        builtin: true
    },
    {
        id: 'official.cinema',
        name: 'Cinéma',
        color: '#0d0a0b',
        defaultMode: 'dark',
        builtin: true
    },
    {
        id: 'official.vibrant',
        name: 'Vibrant',
        color: '#ffc52e',
        defaultMode: 'light',
        builtin: true
    },
    {
        id: 'official.glass',
        name: 'Tesserafin Glass',
        color: '#0b0e14',
        defaultMode: 'dark',
        builtin: true,
        // Opt-in and badged (RFC-0005 §8.2, issue #18 G18b-1): selectable from every picker, but
        // never the default and never auto-activated — Classic below keeps `default: true`. See
        // the `experimental` field doc.
        experimental: true
    },
    {
        id: 'official.glass.light',
        name: 'Tesserafin Glass Light',
        color: '#eef2f8',
        defaultMode: 'light',
        // Renders the same generated token stylesheet as the dark entry above; only the
        // `[data-rf-mode="light"]` color tier differs. See `tokenThemeId`'s field doc.
        tokenThemeId: 'official.glass',
        builtin: true,
        experimental: true
    }
] as const;

/** Looks up a registry entry by id, or `undefined` if it is not a known theme. */
export const getThemeEntry = (id: string): ThemeRegistryEntry | undefined =>
    THEME_REGISTRY.find((theme) => theme.id === id);

/**
 * The set of entries a theme picker should offer (RFC-0005 §7.4). `useThemes()` reads it; keep any
 * future selector UI reading from here rather than `THEME_REGISTRY` directly, so "what a picker may
 * offer" stays one decision in one place. It excludes nothing today.
 */
export const getSelectableThemeEntries = (): readonly ThemeRegistryEntry[] =>
    THEME_REGISTRY;

/** The theme applied when the user has no saved preference. */
export const getDefaultThemeEntry = (): ThemeRegistryEntry =>
    THEME_REGISTRY.find((theme) => theme.default) ?? THEME_REGISTRY[0];

/** Its id: what an unset or unknown preference stands for. */
export const DEFAULT_THEME_ID = getDefaultThemeEntry().id;

const SHOWN: ReadonlyMap<string, ShownTheme> = new Map(
    THEME_REGISTRY.map((entry) => {
        const id = entry.tokenThemeId ?? entry.id;
        const theme = OFFICIAL_THEMES.find((official) => official.id === id);
        return [
            entry.id,
            {
                id,
                mode: entry.defaultMode,
                background: entry.color,
                presentation: theme?.presentation,
                text: theme?.text?.slots
            }
        ];
    })
);

/**
 * An official theme as the page shows it, always the same object for the same id. An id this build
 * does not have, for one stored by another version, stands for the default theme.
 */
export const officialTheme = (id: string = DEFAULT_THEME_ID): ShownTheme =>
    (SHOWN.get(id) ?? SHOWN.get(DEFAULT_THEME_ID))!;

/** The official theme with this name and mode on the page, if this build has it. */
export const findOfficialTheme = ({
    id,
    mode
}: Pick<ShownTheme, 'id' | 'mode'>): ShownTheme | undefined =>
    [...SHOWN.values()].find((theme) => theme.id === id && theme.mode === mode);
