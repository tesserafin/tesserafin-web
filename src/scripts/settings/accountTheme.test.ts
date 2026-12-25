// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { AccountTheme } from './accountTheme';

function fixture(prefs: Record<string, string> = {}) {
    return {
        serverId: () => 'server',
        serverAddress: () => window.location.origin,
        getDisplayPreferences: vi.fn(async () => ({
            CustomPrefs: { themeId: 'official.cinema', ...prefs }
        })),
        updateDisplayPreferences: vi.fn(
            async (..._args: unknown[]) => undefined
        )
    };
}
const written = (api: ReturnType<typeof fixture>) =>
    api.updateDisplayPreferences.mock.lastCall?.[1];

beforeEach(() => localStorage.clear());

it('keeps the theme and the mode of the account apart from those of this device', async () => {
    const api = fixture({ themeId: 'official.edition', mode: 'auto' });
    const settings = new AccountTheme(api, 'one');
    await settings.refresh();
    expect(settings.account).toBe('official.edition:auto');
    settings.local = 'official.edition:light';
    expect(api.updateDisplayPreferences).not.toHaveBeenCalled();
    await settings.choose('official.glass:light');
    expect(api.updateDisplayPreferences).toHaveBeenCalledWith(
        'theme',
        { CustomPrefs: { themeId: 'official.glass', mode: 'light' } },
        'one',
        'tesserafin'
    );
    const here = new AccountTheme(api, 'one');
    expect([here.local, here.account]).toEqual([
        'official.edition:light',
        'official.glass:light'
    ]);
    const other = new AccountTheme(api, 'two');
    expect([other.local, other.account]).toEqual(['', 'official.classic']);
});

it('puts the theme from the Studio aside for an official one, and takes it back', async () => {
    const api = fixture({ studio: '{"mine":1}' });
    const settings = new AccountTheme(api, 'one');
    await settings.refresh();
    expect(settings.studio).toBe('{"mine":1}');
    await settings.choose('official.edition');
    expect(written(api)).toEqual({
        CustomPrefs: { themeId: 'official.edition', aside: '{"mine":1}' }
    });
    // Another device learns it from the server, and this one from its own copy.
    const { studio, aside } = new AccountTheme(api, 'one');
    expect([studio, aside]).toEqual(['', '{"mine":1}']);
    await settings.takeBack();
    expect(written(api)).toEqual({
        CustomPrefs: { themeId: 'official.edition', studio: '{"mine":1}' }
    });
    await settings.publish('official.glass:dark', '{"mine":2}');
    expect([settings.studio, settings.aside]).toEqual(['{"mine":2}', '']);
});

it('writes one choice after the other, however fast they were made', async () => {
    const api = fixture({ studio: '{}' });
    const settings = new AccountTheme(api, 'one');
    await settings.refresh();
    let answer: () => void = vi.fn();
    api.updateDisplayPreferences.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                answer = () => resolve(undefined);
            })
    );
    const both = [
        settings.choose('official.edition'),
        settings.choose('official.glass')
    ];
    await vi.waitFor(() =>
        expect(api.updateDisplayPreferences).toHaveBeenCalledOnce()
    );
    answer();
    await Promise.all(both);
    expect(settings.account).toBe('official.glass');
    expect(settings.aside).toBe('{}');
});

it('takes the applied draft for a choice of this device, and nothing it does not know', () => {
    const settings = new AccountTheme(fixture(), 'one');
    settings.local = 'draft';
    expect(new AccountTheme(fixture(), 'one').local).toBe('draft');
    expect(() => {
        settings.local = 'unknown';
    }).toThrow();
    expect(settings.local).toBe('draft');
});

it('ignores a stale read, rejects unknown themes and keeps the last one when a write fails', async () => {
    const api = fixture();
    const settings = new AccountTheme(api, 'one');
    const pending = settings.refresh();
    await settings.choose('official.edition');
    await pending;
    expect(settings.account).toBe('official.edition');
    await expect(settings.choose('unknown')).rejects.toThrow('Unknown theme');
    api.updateDisplayPreferences.mockRejectedValueOnce(new Error('offline'));
    await expect(settings.choose('official.cinema')).rejects.toThrow('offline');
    expect(settings.account).toBe('official.edition');
    api.getDisplayPreferences.mockResolvedValueOnce({
        CustomPrefs: { themeId: 'unknown' }
    });
    await settings.refresh();
    expect(settings.account).toBe('official.classic');
});
