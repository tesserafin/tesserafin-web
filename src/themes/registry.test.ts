import { describe, expect, it } from 'vitest';

import OFFICIAL_THEMES from './official';
import {
    THEME_REGISTRY,
    getDefaultThemeEntry,
    getSelectableThemeEntries,
    getThemeEntry,
    officialTheme
} from './registry';

describe('THEME_REGISTRY', () => {
    it('has a non-empty list of entries', () => {
        expect(THEME_REGISTRY.length).toBeGreaterThan(0);
    });

    it('includes the official.classic entry as the default builtin theme', () => {
        const classic = getThemeEntry('official.classic');
        expect(classic).toBeDefined();
        expect(classic?.builtin).toBe(true);
        expect(classic?.default).toBe(true);
    });

    it('includes the official.glass entry as a non-default builtin theme', () => {
        const glass = getThemeEntry('official.glass');
        expect(glass).toBeDefined();
        expect(glass?.builtin).toBe(true);
        expect(glass?.defaultMode).toBe('dark');
        expect(glass?.default).toBeUndefined();
    });

    it('includes official.glass.light as the light frosted Glass entry', () => {
        const glassLight = getThemeEntry('official.glass.light');
        expect(glassLight).toBeDefined();
        expect(glassLight?.builtin).toBe(true);
        expect(glassLight?.defaultMode).toBe('light');
        expect(glassLight?.default).toBeUndefined();
    });

    it('points official.glass.light at official.glass’s token stylesheet', () => {
        // Mode is a per-entry property and nothing toggles it independently of theme identity, so
        // Glass's two modes are two entries — which only renders correctly because the light entry
        // selects the dark entry's generated stylesheet and differs by `[data-rf-mode]` alone.
        expect(getThemeEntry('official.glass.light')?.tokenThemeId).toBe(
            'official.glass'
        );
        // The dark entry needs no indirection: its id already names its stylesheet.
        expect(getThemeEntry('official.glass')?.tokenThemeId).toBeUndefined();
    });

    it('marks both Glass entries as experimental (badged in pickers, issue #18 G18b-1)', () => {
        expect(getThemeEntry('official.glass')?.experimental).toBe(true);
        expect(getThemeEntry('official.glass.light')?.experimental).toBe(true);
    });

    it('does not make either Glass entry the default (Glass is opt-in, never auto-activated)', () => {
        expect(getThemeEntry('official.glass')?.default).toBeUndefined();
        expect(getThemeEntry('official.glass.light')?.default).toBeUndefined();
        expect(getDefaultThemeEntry().id).toBe('official.classic');
    });

    it('does not mark any non-Glass entry as experimental', () => {
        for (const theme of THEME_REGISTRY) {
            if (
                theme.id === 'official.glass' ||
                theme.id === 'official.glass.light'
            ) {
                continue;
            }
            expect(
                theme.experimental,
                `"${theme.id}" should not be experimental`
            ).toBeUndefined();
        }
    });

    it('has unique ids', () => {
        const ids = THEME_REGISTRY.map((theme) => theme.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('has exactly one default entry', () => {
        const defaults = THEME_REGISTRY.filter((theme) => theme.default);
        expect(defaults).toHaveLength(1);
    });

    it('has every entry populated with the required fields', () => {
        for (const theme of THEME_REGISTRY) {
            expect(theme.id).toEqual(expect.any(String));
            expect(theme.id.length).toBeGreaterThan(0);
            expect(theme.name).toEqual(expect.any(String));
            expect(theme.name.length).toBeGreaterThan(0);
            expect(theme.color).toMatch(/^#[0-9a-f]{6}$/i);
            expect(['dark', 'light']).toContain(theme.defaultMode);
            expect(theme.builtin).toBe(true);
        }
    });
});

describe('getThemeEntry()', () => {
    it('returns undefined for an unknown id', () => {
        expect(getThemeEntry('does-not-exist')).toBeUndefined();
    });

    it('returns the matching entry for a known id', () => {
        expect(getThemeEntry('official.cinema')?.name).toBe('Cinéma');
    });
});

describe('getDefaultThemeEntry()', () => {
    it('returns the official.classic entry', () => {
        expect(getDefaultThemeEntry().id).toBe('official.classic');
    });
});

describe('getSelectableThemeEntries()', () => {
    // Inverts the pre-G18b-1 invariant: Glass used to be filtered out of every picker. Issue #18's
    // G18b-1 slice makes it selectable (opt-in, badged) — so the assertion that BOTH modes are
    // *reachable* is now the one worth pinning, since regressing it would silently hide the theme.
    it('offers both Glass modes (experimental entries) rather than hiding them', () => {
        const selectable = getSelectableThemeEntries();
        expect(selectable.some((theme) => theme.id === 'official.glass')).toBe(
            true
        );
        expect(
            selectable.some((theme) => theme.id === 'official.glass.light')
        ).toBe(true);
    });

    it('offers every registry entry', () => {
        expect(getSelectableThemeEntries().map((theme) => theme.id)).toEqual(
            THEME_REGISTRY.map((theme) => theme.id)
        );
    });

    it('offers exactly one default, still official.classic', () => {
        const defaults = getSelectableThemeEntries().filter(
            (theme) => theme.default
        );
        expect(defaults.map((theme) => theme.id)).toEqual(['official.classic']);
    });
});

describe('officialTheme()', () => {
    it('gives one object per theme, so that showing it again changes nothing', () => {
        for (const { id } of THEME_REGISTRY)
            expect(officialTheme(id)).toBe(officialTheme(id));
    });

    it('gives the light entry of a theme its colours, in light, and its presentation', () => {
        const light = officialTheme('official.glass.light');
        expect(light).toMatchObject({ id: 'official.glass', mode: 'light' });
        expect(light.presentation?.surface?.variant).toBe('glass');
    });

    it('stands the default theme for an id this build does not have', () => {
        expect(officialTheme('not.a-theme')).toBe(officialTheme());
        expect(officialTheme().id).toBe('official.classic');
    });

    it('offers every theme that was built, and only those', () => {
        expect(
            new Set(THEME_REGISTRY.map(({ id }) => officialTheme(id).id))
        ).toEqual(new Set(OFFICIAL_THEMES.map(({ id }) => id)));
    });
});
