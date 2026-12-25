// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    DEFAULT_THEME_ID,
    OFFICIAL_THEMES,
    officialTheme,
    readChoice,
    themeChoice
} from './registry';

const device = (scheme: 'light' | 'dark') =>
    vi.stubGlobal('matchMedia', () => ({ matches: scheme === 'light' }));

afterEach(() => vi.unstubAllGlobals());

describe('readChoice()', () => {
    it('reads the theme and its mode, or the first mode of the theme', () => {
        const read = (choice: string) => {
            const { theme, mode } = readChoice(choice) ?? {};
            return [theme?.id, mode];
        };
        expect(read('official.glass:light')).toEqual([
            'official.glass',
            'light'
        ]);
        expect(read('official.glass:auto')).toEqual(['official.glass', 'auto']);
        expect(read('official.glass')).toEqual(['official.glass', 'dark']);
        expect(read('official.vibrant:dark')).toEqual([
            'official.vibrant',
            'light'
        ]);
        expect(readChoice('not.a-theme:dark')).toBeUndefined();
    });
});

describe('officialTheme()', () => {
    it('gives one object per look, so that showing it again changes nothing', () => {
        for (const { id, modes } of OFFICIAL_THEMES)
            for (const mode of modes)
                expect(officialTheme(themeChoice(id, mode))).toBe(
                    officialTheme(themeChoice(id, mode))
                );
    });

    it('gives a theme its colours in this mode, and its presentation', () => {
        const light = officialTheme('official.glass:light');
        expect(light).toMatchObject({
            id: 'official.glass',
            mode: 'light',
            background: '#eef2f8'
        });
        expect(light.auto).toBeUndefined();
        expect(light.presentation?.surface?.variant).toBe('glass');
    });

    it('follows the device, where the theme has both modes', () => {
        device('light');
        expect(officialTheme('official.edition:auto')).toMatchObject({
            mode: 'light',
            background: '#f4efe4',
            auto: { light: '#f4efe4', dark: '#171613' }
        });
        expect(officialTheme('official.cinema:auto')).toBe(
            officialTheme('official.cinema')
        );
        device('dark');
        expect(officialTheme('official.edition:auto').mode).toBe('dark');
    });

    it('stands the default theme for an id this build does not have', () => {
        expect(officialTheme('not.a-theme')).toBe(officialTheme());
        expect(officialTheme().id).toBe(DEFAULT_THEME_ID);
        expect(DEFAULT_THEME_ID).toBe('official.classic');
    });
});
