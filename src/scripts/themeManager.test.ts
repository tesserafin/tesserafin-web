// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import themeManager from './themeManager';

vi.mock('./settings/webSettings', () => ({
    getThemes: async () => [{ id: 'official.cinema', color: '#141414' }],
    getDefaultTheme: () => ({ id: 'official.classic', color: '#050e22' }),
    getSelectableThemes: async () => []
}));

it('settles after switching, including a repeated selection and reset', async () => {
    document.head.innerHTML = '<meta id="themeColor">';
    await themeManager.setTheme('official.cinema');
    expect(document.documentElement.dataset.theme).toBe('official.cinema');
    await themeManager.setTheme('official.cinema');
    await themeManager.setTheme('official.classic');
    expect(document.documentElement.dataset.theme).toBe('official.classic');
});
