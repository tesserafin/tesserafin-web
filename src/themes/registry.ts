import type { ColorSystemOptions } from '@mui/material/styles';

import darkColorScheme from './dark';
import lightColorScheme from './light';
import officialClassicColorScheme from './official.classic';

/**
 * Single source of truth for the themes Tesserafin Web ships with (RFC-0005 §7.4).
 *
 * `src/hooks/useThemes.ts` offers the themes of `getSelectableThemeEntries()` (below), and
 * `src/scripts/settings/webSettings.js` resolves a stored id against `THEME_REGISTRY`.
 * `experimental` entries are offered too, carrying a badge — see that field's doc.
 */
export interface ThemeRegistryEntry {
    /**
     * Stable identifier. Used as the persisted `userSettings.theme()` value, the MUI color scheme
     * key (`data-theme` attribute, `[data-theme="%s"]` selector), and the legacy CSS folder name
     * consumed by `components/ThemeCss.tsx` (`themes/<id>/theme.css`).
     */
    id: string;
    /** Display name shown in theme pickers. */
    name: string;
    /** Swatch color used as a gallery/selector preview. */
    color: string;
    /** The palette mode ('dark' | 'light') this entry renders in. */
    defaultMode: 'dark' | 'light';
    /**
     * The `--rf-*` design-token stylesheet this entry renders with, i.e. the value written to
     * `data-rf-theme` — defaulting to {@link id} when omitted.
     *
     * It exists because a theme's *modes* and its *registry entries* are not one-to-one here. Mode
     * is a per-entry property (`defaultMode`), and nothing in the app toggles light/dark
     * independently of theme identity — `dark` and `light` are themselves two separate entries. So
     * a theme offering both modes offers them as two entries, and the second one needs to select
     * the same generated stylesheet as the first: `official.glass.light` renders
     * `[data-rf-theme="official.glass"][data-rf-mode="light"]`, a tier
     * `tesserafin-design/scripts/generate-web-tokens.mjs` already emits for every mode in
     * `theme.json#modes`.
     *
     * Declared explicitly rather than derived by stripping a `.light` suffix: a naming convention
     * that load-bearing would be an unpublished resolution rule, and this field is readable at the
     * one place it is decided. `themes/useAppTheme.ts` is the only consumer.
     */
    tokenThemeId?: string;
    /** True for themes shipped and maintained by the Tesserafin project. */
    builtin: boolean;
    /**
     * True for the six themes inherited from Jellyfin: per RFC-0005 §8.1 these are no longer
     * maintained as independent structural themes, only as color presets compatible with Classic.
     */
    legacyPreset?: boolean;
    /** True for the theme selected when the user has no saved preference. */
    default?: boolean;
    /**
     * True for a theme that is offered to users but is still stabilising: it is fully functional
     * and freely selectable, and the picker marks it as experimental so the choice is informed
     * (`hooks/useThemes.ts` → `DisplayPreferences.tsx`'s menu). A presentation marker only: it
     * never affects reachability.
     */
    experimental?: boolean;
    /**
     * Resolves this theme's MUI color scheme. Non-default themes use a dynamic `import()` (one
     * webpack chunk per theme) so they are not part of the main bundle (RFC-0005 §9.1) — only
     * Tesserafin Classic and the two legacy presets it absorbs (`dark`, `light`) are bundled
     * synchronously, since they back the default, no-loading-flash experience.
     */
    loadColorScheme: () => Promise<ColorSystemOptions>;
}

export const THEME_REGISTRY: readonly ThemeRegistryEntry[] = [
    {
        id: 'official.classic',
        name: 'Tesserafin Classic',
        color: '#050e22',
        defaultMode: 'dark',
        builtin: true,
        default: true,
        loadColorScheme: () => Promise.resolve(officialClassicColorScheme)
    },
    {
        id: 'official.edition',
        name: 'Tesserafin Édition',
        color: '#171613',
        defaultMode: 'dark',
        builtin: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-edition" */ './official.edition'
                )
            ).default
    },
    {
        id: 'official.edition.light',
        name: 'Tesserafin Édition Light',
        color: '#f4efe4',
        defaultMode: 'light',
        // The light tier of the entry above, like `official.glass.light` below.
        tokenThemeId: 'official.edition',
        builtin: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-edition" */ './official.edition'
                )
            ).light
    },
    {
        id: 'official.cinema',
        name: 'Cinéma',
        color: '#0d0a0b',
        defaultMode: 'dark',
        builtin: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-cinema" */ './official.cinema'
                )
            ).default
    },
    {
        id: 'official.vibrant',
        name: 'Vibrant',
        color: '#ffc52e',
        defaultMode: 'light',
        builtin: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-vibrant" */ './official.vibrant'
                )
            ).default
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
        experimental: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-glass" */ './official.glass'
                )
            ).default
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
        experimental: true,
        // The *same* dynamic import as the dark entry, so both modes share one webpack chunk and
        // neither palette reaches the main bundle (RFC-0005 §9.1).
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-official-glass" */ './official.glass'
                )
            ).light
    },
    {
        id: 'dark',
        name: 'Dark',
        color: '#202020',
        defaultMode: 'dark',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: () => Promise.resolve(darkColorScheme)
    },
    {
        id: 'light',
        name: 'Light',
        color: '#303030',
        defaultMode: 'light',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: () => Promise.resolve(lightColorScheme)
    },
    {
        id: 'appletv',
        name: 'Apple TV',
        color: '#bcbcbc',
        defaultMode: 'light',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-appletv" */ './appletv'
                )
            ).default
    },
    {
        id: 'blueradiance',
        name: 'Blue Radiance',
        color: '#011432',
        defaultMode: 'dark',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-blueradiance" */ './blueradiance'
                )
            ).default
    },
    {
        id: 'purplehaze',
        name: 'Purple Haze',
        color: '#000420',
        defaultMode: 'dark',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-purplehaze" */ './purplehaze'
                )
            ).default
    },
    {
        id: 'wmc',
        name: 'WMC',
        color: '#0c2450',
        defaultMode: 'dark',
        builtin: true,
        legacyPreset: true,
        loadColorScheme: async () =>
            (
                await import(
                    /* webpackChunkName: "theme-colorscheme-wmc" */ './wmc'
                )
            ).default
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
