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
        'boots the main shell for the removed %s layout',
        async (layout) => {
            const manager = await bootWith(layout);

            expect(manager.getSavedLayout()).toBeUndefined();
            expect(manager.modern).toBe(true);
            expect(manager.tv).toBe(false);
            expect(manager.desktop).toBe(true);
        }
    );

    it.each([
        ['desktop', 'desktop'],
        ['mobile', 'mobile']
    ] as const)(
        'boots the main shell for the %s layout',
        async (layout, flag) => {
            const manager = await bootWith(layout);

            expect(manager.modern).toBe(true);
            expect(manager[flag]).toBe(true);
            expect(document.documentElement.classList).toContain(
                `layout-${flag}`
            );
        }
    );

    it('boots the main shell for the TV layout', async () => {
        const manager = await bootWith('tv');

        expect(manager.modern).toBe(true);
        expect(manager.tv).toBe(true);
        expect(document.documentElement.classList).toContain('layout-tv');
    });
});
