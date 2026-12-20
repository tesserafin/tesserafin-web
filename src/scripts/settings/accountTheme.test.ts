// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { AccountTheme } from './accountTheme';

function fixture() {
    return {
        serverId: () => 'server',
        serverAddress: () => window.location.origin,
        getDisplayPreferences: vi.fn(async () => ({
            CustomPrefs: { themeId: 'official.cinema' }
        })),
        updateDisplayPreferences: vi.fn(async () => undefined)
    };
}
beforeEach(() => localStorage.clear());

it('keeps an override on this device while fetching account changes', async () => {
    const api = fixture();
    const settings = new AccountTheme(api, 'one');
    await settings.refresh();
    await settings.save(settings.account, 'official.edition');
    expect(api.updateDisplayPreferences).not.toHaveBeenCalled();
    await settings.save('official.glass', 'official.edition');
    expect(api.updateDisplayPreferences).toHaveBeenCalledWith(
        'theme',
        { CustomPrefs: { themeId: 'official.glass' } },
        'one',
        'tesserafin'
    );
    expect(settings.effective).toBe('official.edition');
    expect(new AccountTheme(api, 'one').effective).toBe('official.edition');
    expect(new AccountTheme(api, 'two').effective).toBe('official.classic');
    await settings.save('official.glass', '');
    expect(settings.effective).toBe('official.glass');
    expect(api.updateDisplayPreferences).toHaveBeenCalledTimes(1);
});

it('ignores a stale read, rejects unknown IDs and keeps the previous theme on write failure', async () => {
    const api = fixture();
    const settings = new AccountTheme(api, 'one');
    const pending = settings.refresh();
    await settings.save('official.edition', '');
    await pending;
    expect(settings.account).toBe('official.edition');
    api.updateDisplayPreferences.mockRejectedValueOnce(new Error('offline'));
    await expect(settings.save('official.cinema', '')).rejects.toThrow(
        'offline'
    );
    expect(settings.account).toBe('official.edition');
    api.getDisplayPreferences.mockResolvedValueOnce({
        CustomPrefs: { themeId: 'unknown' }
    });
    await settings.refresh();
    expect(settings.account).toBe('official.classic');
});
