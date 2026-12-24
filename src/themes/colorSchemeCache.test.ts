import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    __resetColorSchemeCacheForTests,
    ensureColorSchemeLoaded,
    getColorSchemes
} from './colorSchemeCache';
import cinema from '../../tesserafin-design/themes/cinema/tokens.json';
import classic from '../../tesserafin-design/themes/classic/tokens.json';
import edition from '../../tesserafin-design/themes/edition/tokens.json';
import glassTokens from '../../tesserafin-design/themes/glass/tokens.json';
import vibrant from '../../tesserafin-design/themes/vibrant/tokens.json';
import { getThemeEntry } from './registry';

afterEach(() => {
    __resetColorSchemeCacheForTests();
    vi.restoreAllMocks();
});

describe('getColorSchemes()', () => {
    it('starts with the synchronously bundled schemes only', () => {
        const schemes = getColorSchemes();

        expect(Object.keys(schemes).sort()).toEqual(['official.classic']);
    });

    it.each([
        ['official.classic', classic.color.dark],
        ['official.cinema', cinema.color.dark],
        ['official.edition', edition.color.dark],
        ['official.vibrant', vibrant.color.light!],
        ['official.glass', glassTokens.color.dark],
        ['official.glass.light', glassTokens.color.light!]
    ] as const)(
        'uses the shared palette for %s controls',
        async (id, colors) => {
            const entry = getThemeEntry(id);
            expect(entry?.color).toBe(colors.background);
            const scheme = await entry?.loadColorScheme();
            expect(scheme?.palette).toMatchObject({
                background: { default: colors.background },
                primary: {
                    main: colors.primary,
                    contrastText: colors.onPrimary
                },
                secondary: { main: colors.accent },
                text: { primary: colors.text, secondary: colors.textMuted },
                error: { main: colors.error }
            });
        }
    );
});

describe('ensureColorSchemeLoaded()', () => {
    it('reports an already-loaded id as available without touching the cache', async () => {
        await expect(ensureColorSchemeLoaded('official.classic')).resolves.toBe(
            true
        );
        expect(Object.keys(getColorSchemes()).sort()).toEqual([
            'official.classic'
        ]);
    });

    // An id absent from the registry is unrenderable, so it must be reported as unavailable rather
    // than as a silent no-op — that boolean is what drives `useAppTheme`'s fallback to Classic.
    it('reports an unknown id as unavailable', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        await expect(ensureColorSchemeLoaded('does-not-exist')).resolves.toBe(
            false
        );
        expect(Object.keys(getColorSchemes()).sort()).toEqual([
            'official.classic'
        ]);
    });

    it('treats an undefined id as "nothing requested, nothing missing"', async () => {
        await expect(ensureColorSchemeLoaded(undefined)).resolves.toBe(true);
    });

    // The failure this models is the real one G18b-1 introduces: Glass is now user-selectable, and
    // it is a lazily-imported chunk, so a pruned/corrupt chunk is a reachable state for a restored
    // preference. `loadColorScheme` is stubbed on the frozen registry entry because the rejection
    // has to come from the dynamic import itself.
    it('reports a theme whose lazy chunk fails to load as unavailable', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const glass = getThemeEntry('official.glass');
        expect(glass).toBeDefined();
        vi.spyOn(glass!, 'loadColorScheme').mockRejectedValue(
            new Error('ChunkLoadError: Loading chunk failed')
        );

        await expect(ensureColorSchemeLoaded('official.glass')).resolves.toBe(
            false
        );
        expect(getColorSchemes()['official.glass']).toBeUndefined();
    });

    it('does not strand the failed id as permanently pending, so a later retry can succeed', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const glass = getThemeEntry('official.glass');
        const spy = vi
            .spyOn(glass!, 'loadColorScheme')
            .mockRejectedValueOnce(new Error('ChunkLoadError'));

        expect(await ensureColorSchemeLoaded('official.glass')).toBe(false);

        spy.mockRestore();
        expect(await ensureColorSchemeLoaded('official.glass')).toBe(true);
        expect(getColorSchemes()['official.glass']).toBeDefined();
    });

    it('lazily loads and caches a color scheme', async () => {
        expect(getColorSchemes()['official.vibrant']).toBeUndefined();

        await ensureColorSchemeLoaded('official.vibrant');

        const schemes = getColorSchemes();
        expect(schemes['official.vibrant']).toBeDefined();
        expect(schemes['official.vibrant']?.palette?.mode).toBe('light');
    });

    it('dedupes concurrent requests for the same id', async () => {
        const [a, b] = await Promise.all([
            ensureColorSchemeLoaded('official.edition'),
            ensureColorSchemeLoaded('official.edition')
        ]);

        expect(a).toBe(true);
        expect(b).toBe(true);
        expect(getColorSchemes()['official.edition']).toBeDefined();
    });

    it('does not clobber a scheme already loaded by a concurrent request', async () => {
        await Promise.all([
            ensureColorSchemeLoaded('official.cinema'),
            ensureColorSchemeLoaded('official.cinema')
        ]);

        const schemes = getColorSchemes();
        expect(schemes['official.cinema']).toBeDefined();
        expect(schemes['official.cinema']?.palette?.mode).toBe('dark');
    });
});
