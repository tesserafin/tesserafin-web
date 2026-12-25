import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

describe('loading', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        vi.resetModules();
    });

    it('shows one element, however often it is asked, and hides it', async () => {
        const { default: loading } = await import('./loading');

        loading.hide();
        expect(document.querySelector('.rf-page-loading')).toBeNull();

        loading.show();
        loading.show();
        const all = document.querySelectorAll<HTMLElement>('.rf-page-loading');
        expect(all).toHaveLength(1);
        expect(all[0].dataset.rfSlot).toBe('loading');
        expect(all[0].getAttribute('aria-label')).toBe('Loading');
        expect(all[0].hidden).toBe(false);

        loading.hide();
        expect(all[0].hidden).toBe(true);
    });
});
