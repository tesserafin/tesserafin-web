// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { EventType } from 'constants/eventType';
import Events, { type Event } from 'utils/events';
import themeManager from './themeManager';

vi.mock('./settings/webSettings', () => ({
    getThemes: async () => [{ id: 'official.cinema', color: '#141414' }],
    getDefaultTheme: () => ({ id: 'official.classic', color: '#050e22' })
}));

it('settles after switching, including a repeated selection and reset', async () => {
    document.head.innerHTML = '<meta id="themeColor">';
    const asked: string[] = [];
    Events.on(document, EventType.THEME_CHANGE, (_e: Event, id: string) =>
        asked.push(id)
    );
    await themeManager.setTheme('official.cinema');
    await themeManager.setTheme('official.cinema');
    await themeManager.setTheme('official.classic');
    expect(asked).toEqual(['official.cinema', 'official.classic']);
    expect(document.querySelector('meta')?.content).toBe('#050e22');
});
