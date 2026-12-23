import { afterEach, describe, expect, it, vi } from 'vitest';

const saved = vi.hoisted(() => ({ layout: undefined as string | undefined }));

vi.mock('./apphost', () => ({ appHost: { getDefaultLayout: () => 'modern' } }));
vi.mock('../scripts/browser', () => ({
    default: { tv: false, mobile: false }
}));
vi.mock('../scripts/settings/appSettings', () => ({
    default: {
        get: () => saved.layout,
        set: vi.fn()
    }
}));

async function bootWith(layout: string | undefined) {
    saved.layout = layout;
    vi.resetModules();
    document.documentElement.className = '';
    return (await import('./layoutManager')).default;
}

describe('layoutManager boot', () => {
    afterEach(() => {
        saved.layout = undefined;
    });

    it.each(['desktop-legacy', 'mobile-legacy'])(
        'falls back to the automatic layout for the removed %s layout',
        async (layout) => {
            const manager = await bootWith(layout);

            expect(manager.getSavedLayout()).toBeUndefined();
            expect(manager.tv).toBe(false);
            expect(manager.desktop).toBe(true);
        }
    );

    it.each([
        ['desktop', 'desktop'],
        ['mobile', 'mobile']
    ] as const)('keeps the saved %s layout', async (layout, flag) => {
        const manager = await bootWith(layout);

        expect(manager[flag]).toBe(true);
        expect(document.documentElement.classList).toContain(`layout-${flag}`);
    });

    it('keeps the saved TV layout', async () => {
        const manager = await bootWith('tv');

        expect(manager.tv).toBe(true);
        expect(document.documentElement.classList).toContain('layout-tv');
    });
});
