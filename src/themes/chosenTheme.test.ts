// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';

import { APPLIED_DRAFT, showChosenThemes } from './chosenTheme';
import { officialTheme } from './registry';
import { showThemes } from './shownTheme';

const own = vi.hoisted(() => ({
    accountTheme: vi.fn(),
    appliedTheme: vi.fn()
}));
vi.mock('apps/modern/features/themeStudio/ownThemes', () => own);
vi.mock('./shownTheme', () => ({ showThemes: vi.fn() }));

const cinema = officialTheme('official.cinema');
const mine = { id: 'own.mine', mode: 'dark' };
const lastShown = () => vi.mocked(showThemes).mock.lastCall?.[0];

beforeEach(() => {
    vi.resetAllMocks();
});

it("shows this device's choice before the account's", async () => {
    await showChosenThemes({ account: cinema.id });
    expect(lastShown()?.app).toBe(cinema);
    await showChosenThemes({ local: 'official.glass', account: cinema.id });
    expect(lastShown()?.app).toBe(officialTheme('official.glass'));
    // Nobody signed in, or a person who never chose.
    await showChosenThemes({});
    expect(lastShown()?.app).toBe(officialTheme());
});

it('shows the theme an account published, unless this device has a choice', async () => {
    own.accountTheme.mockResolvedValue(mine);
    await showChosenThemes({ account: cinema.id, studio: '{}' });
    expect(own.accountTheme).toHaveBeenCalledWith('{}');
    expect(lastShown()?.app).toBe(mine);
    await showChosenThemes({
        local: cinema.id,
        account: cinema.id,
        studio: '{}'
    });
    expect(lastShown()?.app).toBe(cinema);
});

it('shows the draft applied on this device, before the theme the account published', async () => {
    own.appliedTheme.mockResolvedValue(mine);
    await showChosenThemes({ local: APPLIED_DRAFT, studio: '{}' });
    expect(lastShown()?.app).toBe(mine);
    expect(own.accountTheme).not.toHaveBeenCalled();
});

it("shows the account's theme when someone's own cannot be", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    own.appliedTheme.mockResolvedValueOnce(undefined);
    await showChosenThemes({ local: APPLIED_DRAFT, account: cinema.id });
    expect(lastShown()?.app).toBe(cinema);
    own.accountTheme.mockRejectedValueOnce(new Error('offline'));
    await showChosenThemes({ account: cinema.id, studio: '{}' });
    expect(lastShown()?.app).toBe(cinema);
});

it('forgets a choice that another one overtook', async () => {
    let finish: (theme: unknown) => void = vi.fn();
    own.accountTheme.mockReturnValue(
        new Promise((resolve) => {
            finish = resolve;
        })
    );
    const slow = showChosenThemes({ studio: '{}' });
    await showChosenThemes({ account: cinema.id });
    finish(mine);
    await slow;
    expect(lastShown()?.app).toBe(cinema);
    expect(showThemes).toHaveBeenCalledOnce();
});

it('leaves the dashboard to the theme of the application, unless it has a choice', async () => {
    await showChosenThemes({ account: cinema.id });
    expect(lastShown()?.dashboard).toBeUndefined();
    await showChosenThemes({ dashboard: cinema.id });
    expect(lastShown()?.dashboard).toBe(cinema);
});

it('goes light or dark with the device, for a theme that follows it', async () => {
    let turn: () => void = vi.fn();
    const device = {
        matches: false,
        addEventListener: (_: string, listener: () => void) => {
            turn = listener;
        }
    };
    vi.stubGlobal('matchMedia', () => device);
    vi.resetModules();
    const { showChosenThemes: showChosen } = await import('./chosenTheme');
    const { showThemes: showOnPage } = await import('./shownTheme');
    const mode = () => vi.mocked(showOnPage).mock.lastCall?.[0].app.mode;
    await showChosen({ account: 'official.glass:auto' });
    expect(mode()).toBe('dark');
    device.matches = true;
    turn();
    await vi.waitFor(() => expect(mode()).toBe('light'));
    vi.unstubAllGlobals();
});
